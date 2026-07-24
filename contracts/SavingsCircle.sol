// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function allowance(address owner, address spender) external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

interface ISavingsVault {
    function pullFrom(address member, uint256 amount) external returns (uint256 pulled);
    function token() external view returns (address);
    function factory() external view returns (address);
}

/// @title SavingsCircle
/// @notice A fixed-member rotating savings circle with deposit-backed missed payments.
/// @dev The contract is intentionally limited to one cycle and one ERC-20 token.
contract SavingsCircle {
    enum Status {
        Funding,
        Active,
        Completed,
        Cancelled
    }

    error AlreadyDeposited();
    error CircleNotActive();
    error CircleNotCancelledOrCompleted();
    error CircleNotFunding();
    error ContributionNotDue(uint256 nextRoundAt);
    error DuplicateMember(address member);
    error FundingStillOpen(uint256 fundingDeadline);
    error InsufficientPaymentCoverage(address member);
    error InvalidAmount();
    error InvalidDuration();
    error InvalidMember();
    error InvalidMemberCount();
    error NotCoordinator();
    error NotMember();
    error NothingToWithdraw();
    error ReentrantCall();
    error TokenTransferFailed();

    event CircleActivated(uint256 activatedAt, uint256 firstRoundAt);
    event CircleCancelled(uint256 cancelledAt);
    event CircleCompleted(uint256 completedAt);
    event DepositFunded(address indexed member, uint256 amount);
    event DepositWithdrawn(address indexed member, uint256 amount);
    event MissedPaymentCovered(address indexed member, uint256 indexed round, uint256 amount);
    event RoundProcessed(
        uint256 indexed round,
        address indexed recipient,
        uint256 pot,
        uint256 processedAt
    );

    IERC20 public immutable token;
    ISavingsVault public immutable vault;
    address public immutable coordinator;
    uint256 public immutable contributionAmount;
    uint256 public immutable roundDuration;
    uint256 public immutable fundingDeadline;

    Status public status;
    uint256 public fundedMemberCount;
    uint256 public currentRound;
    uint256 public activatedAt;
    uint256 public nextRoundAt;

    address[] private _members;
    mapping(address => bool) public isMember;
    mapping(address => uint256) public securityDeposit;
    mapping(address => uint256) public missedPayments;

    uint256 private _lock = 1;

    modifier nonReentrant() {
        if (_lock != 1) revert ReentrantCall();
        _lock = 2;
        _;
        _lock = 1;
    }

    modifier onlyMember() {
        if (!isMember[msg.sender]) revert NotMember();
        _;
    }

    constructor(
        IERC20 token_,
        address vault_,
        address coordinator_,
        address[] memory orderedMembers_,
        uint256 contributionAmount_,
        uint256 roundDuration_,
        uint256 fundingPeriod_
    ) {
        if (address(token_) == address(0) || coordinator_ == address(0)) revert InvalidMember();
        if (orderedMembers_.length < 2 || orderedMembers_.length > 50) revert InvalidMemberCount();
        if (contributionAmount_ == 0) revert InvalidAmount();
        if (roundDuration_ == 0 || fundingPeriod_ == 0) revert InvalidDuration();

        token = token_;
        vault = ISavingsVault(vault_);
        coordinator = coordinator_;
        contributionAmount = contributionAmount_;
        roundDuration = roundDuration_;
        fundingDeadline = block.timestamp + fundingPeriod_;

        for (uint256 i = 0; i < orderedMembers_.length; ++i) {
            address member = orderedMembers_[i];
            if (member == address(0)) revert InvalidMember();
            if (isMember[member]) revert DuplicateMember(member);

            isMember[member] = true;
            _members.push(member);
        }
    }

    function members() external view returns (address[] memory) {
        return _members;
    }

    function memberCount() external view returns (uint256) {
        return _members.length;
    }

    function currentRecipient() external view returns (address) {
        if (currentRound >= _members.length) return address(0);
        return _members[currentRound];
    }

    /// @notice Locks one contribution as security. The circle activates when every member funds.
    function fundDeposit() external onlyMember nonReentrant {
        if (status != Status.Funding) revert CircleNotFunding();
        if (securityDeposit[msg.sender] != 0) revert AlreadyDeposited();

        uint256 remaining = contributionAmount;
        if (address(vault) != address(0)) {
            remaining -= vault.pullFrom(msg.sender, remaining);
        }
        if (remaining > 0) {
            _safeTransferFrom(msg.sender, address(this), remaining);
        }

        securityDeposit[msg.sender] = contributionAmount;
        ++fundedMemberCount;

        emit DepositFunded(msg.sender, contributionAmount);

        if (fundedMemberCount == _members.length) {
            status = Status.Active;
            activatedAt = block.timestamp;
            nextRoundAt = block.timestamp + roundDuration;
            emit CircleActivated(activatedAt, nextRoundAt);
        }
    }

    /// @notice Pulls one contribution from every member and pays the current recipient.
    /// @dev Anyone can trigger processing; no caller can change the recipient or amount.
    function processRound() external nonReentrant {
        if (status != Status.Active) revert CircleNotActive();
        if (block.timestamp < nextRoundAt) revert ContributionNotDue(nextRoundAt);

        uint256 round = currentRound;
        uint256 count = _members.length;

        for (uint256 i = 0; i < count; ++i) {
            address member = _members[i];
            uint256 remaining = contributionAmount;

            if (address(vault) != address(0)) {
                remaining -= vault.pullFrom(member, remaining);
            }
            if (remaining > 0 && _tryTransferFrom(member, address(this), remaining)) {
                remaining = 0;
            }
            if (remaining > 0) {
                if (securityDeposit[member] < remaining) {
                    revert InsufficientPaymentCoverage(member);
                }

                securityDeposit[member] -= remaining;
                ++missedPayments[member];
                emit MissedPaymentCovered(member, round, remaining);
            }
        }

        address recipient = _members[round];
        uint256 pot = contributionAmount * count;
        _safeTransfer(recipient, pot);

        currentRound = round + 1;
        emit RoundProcessed(round, recipient, pot, block.timestamp);

        if (currentRound == count) {
            status = Status.Completed;
            nextRoundAt = 0;
            emit CircleCompleted(block.timestamp);
        } else {
            nextRoundAt += roundDuration;
        }
    }

    /// @notice Cancels a circle before activation. It never grants access to member funds.
    function cancelBeforeActivation() external {
        if (status != Status.Funding) revert CircleNotFunding();
        if (msg.sender != coordinator && block.timestamp < fundingDeadline) {
            revert FundingStillOpen(fundingDeadline);
        }

        status = Status.Cancelled;
        emit CircleCancelled(block.timestamp);
    }

    /// @notice Returns an unused deposit after completion or pre-activation cancellation.
    function withdrawDeposit() external onlyMember nonReentrant {
        if (status != Status.Completed && status != Status.Cancelled) {
            revert CircleNotCancelledOrCompleted();
        }

        uint256 amount = securityDeposit[msg.sender];
        if (amount == 0) revert NothingToWithdraw();

        securityDeposit[msg.sender] = 0;
        _safeTransfer(msg.sender, amount);
        emit DepositWithdrawn(msg.sender, amount);
    }

    function _tryTransferFrom(address from, address to, uint256 amount) private returns (bool) {
        if (token.allowance(from, address(this)) < amount || token.balanceOf(from) < amount) {
            return false;
        }

        (bool success, bytes memory data) = address(token).call(
            abi.encodeCall(IERC20.transferFrom, (from, to, amount))
        );
        return success && (data.length == 0 || (data.length == 32 && abi.decode(data, (bool))));
    }

    function _safeTransferFrom(address from, address to, uint256 amount) private {
        if (!_tryTransferFrom(from, to, amount)) revert TokenTransferFailed();
    }

    function _safeTransfer(address to, uint256 amount) private {
        (bool success, bytes memory data) = address(token).call(
            abi.encodeCall(IERC20.transfer, (to, amount))
        );
        if (!success || (data.length != 0 && (data.length != 32 || !abi.decode(data, (bool))))) {
            revert TokenTransferFailed();
        }
    }
}

/// @title SavingsCircleFactory
/// @notice Deploys discoverable SavingsCircle instances without controlling their funds.
contract SavingsCircleFactory {
    error InvalidVault();

    event CircleCreated(
        address indexed circle,
        address indexed coordinator,
        address indexed token,
        uint256 memberCount,
        uint256 contributionAmount
    );

    address[] private _circles;
    mapping(address => bool) public isCircle;

    function createCircle(
        IERC20 token,
        address vault,
        address[] calldata orderedMembers,
        uint256 contributionAmount,
        uint256 roundDuration,
        uint256 fundingPeriod
    ) external returns (SavingsCircle circle) {
        if (vault != address(0) && !_isCompatibleVault(vault, address(token))) {
            revert InvalidVault();
        }

        circle = new SavingsCircle(
            token,
            vault,
            msg.sender,
            orderedMembers,
            contributionAmount,
            roundDuration,
            fundingPeriod
        );
        _circles.push(address(circle));
        isCircle[address(circle)] = true;

        emit CircleCreated(
            address(circle),
            msg.sender,
            address(token),
            orderedMembers.length,
            contributionAmount
        );
    }

    function circles() external view returns (address[] memory) {
        return _circles;
    }

    function circleCount() external view returns (uint256) {
        return _circles.length;
    }

    function _isCompatibleVault(address vault, address expectedToken) private view returns (bool) {
        (bool tokenRead, bytes memory tokenData) = vault.staticcall(
            abi.encodeCall(ISavingsVault.token, ())
        );
        (bool factoryRead, bytes memory factoryData) = vault.staticcall(
            abi.encodeCall(ISavingsVault.factory, ())
        );

        return tokenRead
            && factoryRead
            && tokenData.length == 32
            && factoryData.length == 32
            && abi.decode(tokenData, (address)) == expectedToken
            && abi.decode(factoryData, (address)) == address(this);
    }
}
