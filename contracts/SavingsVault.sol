// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Vault {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

interface ICircleFactory {
    function isCircle(address candidate) external view returns (bool);
}

/// @title SavingsVault
/// @notice A personal prepaid token balance that can automatically cover circle contributions.
/// @dev A member can withdraw at any time. Only circles deployed by the configured factory can pull.
contract SavingsVault {
    error InsufficientBalance();
    error InvalidAmount();
    error InvalidFactory();
    error InvalidToken();
    error NotAuthorizedCircle();
    error ReentrantCall();
    error TokenTransferFailed();

    event Deposited(address indexed member, uint256 amount, uint256 newBalance);
    event Withdrawn(address indexed member, uint256 amount, uint256 newBalance);
    event PulledForCircle(address indexed member, address indexed circle, uint256 amount);

    IERC20Vault public immutable token;
    ICircleFactory public immutable factory;

    mapping(address => uint256) public balanceOf;

    uint256 private _lock = 1;

    modifier nonReentrant() {
        if (_lock != 1) revert ReentrantCall();
        _lock = 2;
        _;
        _lock = 1;
    }

    modifier onlyAuthorizedCircle() {
        if (!factory.isCircle(msg.sender)) revert NotAuthorizedCircle();
        _;
    }

    constructor(IERC20Vault token_, ICircleFactory factory_) {
        if (address(token_) == address(0)) revert InvalidToken();
        if (address(factory_) == address(0)) revert InvalidFactory();
        token = token_;
        factory = factory_;
    }

    /// @notice Adds tokens to the caller's available savings balance.
    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();

        _safeTransferFrom(msg.sender, address(this), amount);
        uint256 newBalance = balanceOf[msg.sender] + amount;
        balanceOf[msg.sender] = newBalance;

        emit Deposited(msg.sender, amount, newBalance);
    }

    /// @notice Returns any amount that has not already been pulled by a circle.
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();

        uint256 current = balanceOf[msg.sender];
        if (current < amount) revert InsufficientBalance();

        uint256 newBalance = current - amount;
        balanceOf[msg.sender] = newBalance;
        _safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, amount, newBalance);
    }

    /// @notice Pulls up to `amount` from a member for an authorized circle.
    /// @dev Returns a partial fill or zero so the circle can use its wallet/deposit fallback.
    function pullFrom(
        address member,
        uint256 amount
    ) external onlyAuthorizedCircle nonReentrant returns (uint256 pulled) {
        uint256 available = balanceOf[member];
        pulled = available < amount ? available : amount;
        if (pulled == 0) return 0;

        balanceOf[member] = available - pulled;
        _safeTransfer(msg.sender, pulled);

        emit PulledForCircle(member, msg.sender, pulled);
    }

    function _safeTransferFrom(address from, address to, uint256 amount) private {
        (bool success, bytes memory data) = address(token).call(
            abi.encodeCall(IERC20Vault.transferFrom, (from, to, amount))
        );
        if (!success || (data.length != 0 && (data.length != 32 || !abi.decode(data, (bool))))) {
            revert TokenTransferFailed();
        }
    }

    function _safeTransfer(address to, uint256 amount) private {
        (bool success, bytes memory data) = address(token).call(
            abi.encodeCall(IERC20Vault.transfer, (to, amount))
        );
        if (!success || (data.length != 0 && (data.length != 32 || !abi.decode(data, (bool))))) {
            revert TokenTransferFailed();
        }
    }
}
