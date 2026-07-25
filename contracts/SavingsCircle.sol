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
    error FeeExceedsCap(uint16 maxFeeBps, uint16 cap);
    error FundingStillOpen(uint256 fundingDeadline);
    error InsufficientPaymentCoverage(address member);
    error InvalidAmount();
    error InvalidDuration();
    error InvalidMember();
    error InvalidMemberCount();
    error InvalidTreasury();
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
    event ProtocolFeeCollected(uint256 indexed round, address indexed treasury, uint256 amount);
    event RoundProcessed(
        uint256 indexed round,
        address indexed recipient,
        uint256 pot,
        uint256 netPayout,
        uint256 processedAt
    );

    /// @dev A protocol-wide ceiling on the *first* slot's fee, not a per-circle
    /// setting. No circle creator can ever configure a higher rate — it's fixed
    /// at compile time and inherited from the factory.
    uint16 public constant MAX_FEE_BPS = 500; // 5.00%, at the very first payout slot

    IERC20 public immutable token;
    ISavingsVault public immutable vault;
    address public immutable coordinator;
    address public immutable treasury;
    /// @dev Fee rate charged to the *first* recipient. It declines linearly, slot
    /// by slot, to zero for the last recipient — see `_feeForRound`. Early slots
    /// are effectively an interest-free advance from everyone paid later, so they
    /// carry the fee; the last slot is pure saving, and carries none.
    uint16 public immutable maxFeeBps;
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
    mapping(address => uint256) private _memberPosition;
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
        address treasury_,
        uint16 maxFeeBps_,
        address[] memory orderedMembers_,
        uint256 contributionAmount_,
        uint256 roundDuration_,
        uint256 fundingPeriod_
    ) {
        if (address(token_) == address(0) || coordinator_ == address(0)) revert InvalidMember();
        if (orderedMembers_.length < 2 || orderedMembers_.length > 50) revert InvalidMemberCount();
        if (contributionAmount_ == 0) revert InvalidAmount();
        if (roundDuration_ == 0 || fundingPeriod_ == 0) revert InvalidDuration();
        if (maxFeeBps_ > MAX_FEE_BPS) revert FeeExceedsCap(maxFeeBps_, MAX_FEE_BPS);
        if (maxFeeBps_ > 0 && treasury_ == address(0)) revert InvalidTreasury();

        token = token_;
        vault = ISavingsVault(vault_);
        coordinator = coordinator_;
        treasury = treasury_;
        maxFeeBps = maxFeeBps_;
        contributionAmount = contributionAmount_;
        roundDuration = roundDuration_;
        fundingDeadline = block.timestamp + fundingPeriod_;

        for (uint256 i = 0; i < orderedMembers_.length; ++i) {
            address member = orderedMembers_[i];
            if (member == address(0)) revert InvalidMember();
            if (isMember[member]) revert DuplicateMember(member);

            isMember[member] = true;
            _memberPosition[member] = i + 1;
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

    /// @notice Returns the refundable deposit for a one-based payout position.
    /// @dev The earliest 20% fund three contributions, the middle positions two,
    /// and the final 20% one. Integer division rounds each edge up.
    function requiredDepositForPosition(uint256 position) public view returns (uint256) {
        uint256 count = _members.length;
        if (position == 0 || position > count) revert InvalidMember();
        uint256 edgeSize = (count + 4) / 5;
        if (position <= edgeSize) return contributionAmount * 3;
        if (position > count - edgeSize) return contributionAmount;
        return contributionAmount * 2;
    }

    function requiredDepositFor(address member) public view returns (uint256) {
        uint256 position = _memberPosition[member];
        if (position == 0) revert InvalidMember();
        return requiredDepositForPosition(position);
    }

    /// @notice Locks the member's position-sensitive refundable security deposit.
    function fundDeposit() external onlyMember nonReentrant {
        if (status != Status.Funding) revert CircleNotFunding();
        if (securityDeposit[msg.sender] != 0) revert AlreadyDeposited();

        uint256 requiredDeposit = requiredDepositFor(msg.sender);
        uint256 remaining = requiredDeposit;
        if (address(vault) != address(0)) {
            remaining -= vault.pullFrom(msg.sender, remaining);
        }
        if (remaining > 0) {
            _safeTransferFrom(msg.sender, address(this), remaining);
        }

        securityDeposit[msg.sender] = requiredDeposit;
        ++fundedMemberCount;

        emit DepositFunded(msg.sender, requiredDeposit);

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
        uint256 fee = _feeForRound(round, count, pot);
        uint256 netPayout = pot - fee;

        _safeTransfer(recipient, netPayout);
        if (fee > 0) {
            _safeTransfer(treasury, fee);
            emit ProtocolFeeCollected(round, treasury, fee);
        }

        currentRound = round + 1;
        emit RoundProcessed(round, recipient, pot, netPayout, block.timestamp);

        if (currentRound == count) {
            status = Status.Completed;
            nextRoundAt = 0;
            emit CircleCompleted(block.timestamp);
        } else {
            nextRoundAt += roundDuration;
        }
    }

    /// @notice Preview the gross pot, protocol fee, and net payout for the round
    /// that's currently due, so the UI can disclose it before a round runs.
    function currentPotPreview() external view returns (uint256 pot, uint256 fee, uint256 netPayout) {
        uint256 count = _members.length;
        pot = contributionAmount * count;
        fee = _feeForRound(currentRound, count, pot);
        netPayout = pot - fee;
    }

    /// @notice Preview the fee for any round in this circle, so a prospective
    /// member can see the whole fee schedule — not just their own slot — before
    /// joining.
    function previewFeeForRound(uint256 round) external view returns (uint256 fee, uint256 netPayout) {
        uint256 count = _members.length;
        uint256 pot = contributionAmount * count;
        fee = _feeForRound(round, count, pot);
        netPayout = pot - fee;
    }

    /// @dev Fee declines linearly from `maxFeeBps` at round 0 (first payout — an
    /// effective interest-free advance from every member paid later) to zero at
    /// round `count - 1` (last payout — pure saving, nothing advanced). Every
    /// circle size is supported without any per-circle configuration: the curve
    /// is a function of position and member count alone.
    function _feeForRound(uint256 round, uint256 count, uint256 pot) private view returns (uint256) {
        if (maxFeeBps == 0 || round >= count - 1) return 0;
        return (pot * maxFeeBps * (count - 1 - round)) / (10_000 * (count - 1));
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
/// @dev The protocol fee is a factory-wide policy — a treasury address and a max
/// fee rate for the first payout slot — set once at deployment and inherited by
/// every circle this factory creates. No circle creator can configure their own
/// fee or curve; there is no parameter for it in `createCircle` at all.
contract SavingsCircleFactory {
    error FeeExceedsCap(uint16 maxFeeBps, uint16 cap);
    error InvalidTreasury();
    error InvalidVault();

    event CircleCreated(
        address indexed circle,
        address indexed coordinator,
        address indexed token,
        uint256 memberCount,
        uint256 contributionAmount
    );

    uint16 public constant MAX_FEE_BPS = 500; // 5.00%, matches SavingsCircle's cap

    address public immutable treasury;
    uint16 public immutable maxFeeBps;

    address[] private _circles;
    mapping(address => bool) public isCircle;

    constructor(address treasury_, uint16 maxFeeBps_) {
        if (maxFeeBps_ > MAX_FEE_BPS) revert FeeExceedsCap(maxFeeBps_, MAX_FEE_BPS);
        if (maxFeeBps_ > 0 && treasury_ == address(0)) revert InvalidTreasury();
        treasury = treasury_;
        maxFeeBps = maxFeeBps_;
    }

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
            treasury,
            maxFeeBps,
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
