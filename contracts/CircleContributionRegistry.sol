// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CircleContributionRegistry
/// @notice Records testnet proofs of settled circle contributions without holding funds or personal data.
/// @dev Circle, member, and provider identifiers must be hashed before submission.
contract CircleContributionRegistry {
    error DuplicateSettlement(bytes32 settlementRef);
    error InvalidRecord();
    error NotOwner();
    error NotWriter();
    error ZeroAddress();

    event ContributionRecorded(
        bytes32 indexed circleKey,
        bytes32 indexed memberKey,
        bytes32 indexed settlementRef,
        uint256 round,
        uint256 amountMinor,
        bytes32 currencyKey,
        address writer,
        uint256 recordedAt
    );
    event WriterUpdated(address indexed writer, bool allowed);

    address public immutable owner;
    mapping(address => bool) public isWriter;
    mapping(bytes32 => bool) public recordedSettlement;

    constructor(address initialWriter) {
        if (initialWriter == address(0)) revert ZeroAddress();
        owner = msg.sender;
        isWriter[initialWriter] = true;
        emit WriterUpdated(initialWriter, true);
    }

    function setWriter(address writer, bool allowed) external {
        if (msg.sender != owner) revert NotOwner();
        if (writer == address(0)) revert ZeroAddress();
        isWriter[writer] = allowed;
        emit WriterUpdated(writer, allowed);
    }

    function recordContribution(
        bytes32 circleKey,
        bytes32 memberKey,
        uint256 round,
        uint256 amountMinor,
        bytes32 currencyKey,
        bytes32 settlementRef
    ) external {
        if (!isWriter[msg.sender]) revert NotWriter();
        if (circleKey == bytes32(0) || memberKey == bytes32(0) || currencyKey == bytes32(0) || settlementRef == bytes32(0) || round == 0 || amountMinor == 0) {
            revert InvalidRecord();
        }
        if (recordedSettlement[settlementRef]) revert DuplicateSettlement(settlementRef);

        recordedSettlement[settlementRef] = true;
        emit ContributionRecorded(circleKey, memberKey, settlementRef, round, amountMinor, currencyKey, msg.sender, block.timestamp);
    }
}
