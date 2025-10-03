// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title CertificateTransparency
 * @dev Smart contract for anchoring certificate transparency logs on the blockchain
 */
contract CertificateTransparency {
    struct LogEntry {
        bytes32 merkleRoot;
        uint256 timestamp;
        uint256 sequenceNumber;
        address operator;
    }

    // Mapping from log ID to log entries
    mapping(bytes32 => LogEntry) public logs;
    
    // Array of all log IDs for enumeration
    bytes32[] public logIds;
    
    // Mapping from operator address to their log IDs
    mapping(address => bytes32[]) public operatorLogs;

    // Events
    event LogEntryAdded(
        bytes32 indexed logId,
        bytes32 merkleRoot,
        uint256 sequenceNumber,
        address indexed operator
    );

    event LogOperatorAdded(address indexed operator);
    event LogOperatorRemoved(address indexed operator);

    // Access control
    mapping(address => bool) public operators;
    address public owner;

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    modifier onlyOperator() {
        require(operators[msg.sender], "Only operators can call this function");
        _;
    }

    constructor() {
        owner = msg.sender;
        operators[msg.sender] = true;
        emit LogOperatorAdded(msg.sender);
    }

    /**
     * @dev Add a new log entry
     * @param logId Unique identifier for the log
     * @param merkleRoot Root hash of the Merkle Mountain Range
     * @param sequenceNumber Sequence number of the log entry
     */
    function addLogEntry(
        bytes32 logId,
        bytes32 merkleRoot,
        uint256 sequenceNumber
    ) external onlyOperator {
        require(logs[logId].timestamp == 0, "Log entry already exists");

        logs[logId] = LogEntry({
            merkleRoot: merkleRoot,
            timestamp: block.timestamp,
            sequenceNumber: sequenceNumber,
            operator: msg.sender
        });

        logIds.push(logId);
        operatorLogs[msg.sender].push(logId);

        emit LogEntryAdded(logId, merkleRoot, sequenceNumber, msg.sender);
    }

    /**
     * @dev Add a new operator
     * @param operator Address of the operator to add
     */
    function addOperator(address operator) external onlyOwner {
        require(!operators[operator], "Operator already exists");
        operators[operator] = true;
        emit LogOperatorAdded(operator);
    }

    /**
     * @dev Remove an operator
     * @param operator Address of the operator to remove
     */
    function removeOperator(address operator) external onlyOwner {
        require(operators[operator], "Operator does not exist");
        require(operator != owner, "Cannot remove owner as operator");
        operators[operator] = false;
        emit LogOperatorRemoved(operator);
    }

    /**
     * @dev Get the total number of logs
     * @return Total number of logs
     */
    function getLogCount() external view returns (uint256) {
        return logIds.length;
    }

    /**
     * @dev Get the number of logs for a specific operator
     * @param operator Address of the operator
     * @return Number of logs for the operator
     */
    function getOperatorLogCount(address operator) external view returns (uint256) {
        return operatorLogs[operator].length;
    }

    /**
     * @dev Get log entry details
     * @param logId Unique identifier for the log
     * @return merkleRoot Root hash of the Merkle Mountain Range
     * @return timestamp Timestamp when the log was added
     * @return sequenceNumber Sequence number of the log entry
     * @return operator Address of the operator who added the log
     */
    function getLogEntry(bytes32 logId) external view returns (
        bytes32 merkleRoot,
        uint256 timestamp,
        uint256 sequenceNumber,
        address operator
    ) {
        LogEntry memory entry = logs[logId];
        require(entry.timestamp != 0, "Log entry does not exist");
        return (
            entry.merkleRoot,
            entry.timestamp,
            entry.sequenceNumber,
            entry.operator
        );
    }
} 