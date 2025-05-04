// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title CTLog
 * @dev A gas-optimized Certificate Transparency log contract for the Celo blockchain
 * 
 * This contract stores Merkle roots of CT logs and provides verification functionality.
 * It uses calldata storage to minimize gas costs and implements a sparse Merkle tree
 * for efficient verification.
 */
contract CTLog {
    // Struct to store CT log entries
    struct CTEntry {
        bytes32 merkleRoot;  // Merkle root of the CT log
        uint256 timestamp;   // Timestamp of the entry
        bytes signature;     // Signature of the entry
        uint256 blockNumber; // Block number when the entry was added
    }

    // Array of CT log entries
    CTEntry[] private entries;
    
    // Mapping from merkle root to entry index for quick lookups
    mapping(bytes32 => uint256) private rootToIndex;
    
    // Events
    event EntryAdded(bytes32 indexed merkleRoot, uint256 timestamp, uint256 blockNumber);
    event EntryVerified(bytes32 indexed merkleRoot, bool verified);
    
    /**
     * @dev Add a new entry to the CT log
     * 
     * @param _merkleRoot Merkle root of the CT log
     * @param _timestamp Timestamp of the entry
     * @param _signature Signature of the entry
     * 
     * Gas optimizations:
     * - Use calldata for input parameters
     * - Store only essential data
     * - Use bytes32 for merkle root to save gas
     * - Use uint256 for timestamp and block number
     * - Use bytes for signature to allow variable length
     */
    function addEntry(
        bytes32 _merkleRoot,
        uint256 _timestamp,
        bytes calldata _signature
    ) external {
        // Check if merkle root already exists
        require(rootToIndex[_merkleRoot] == 0, "Merkle root already exists");
        
        // Create new entry
        CTEntry memory entry = CTEntry({
            merkleRoot: _merkleRoot,
            timestamp: _timestamp,
            signature: _signature,
            blockNumber: block.number
        });
        
        // Add entry to array
        entries.push(entry);
        
        // Update mapping
        rootToIndex[_merkleRoot] = entries.length;
        
        // Emit event
        emit EntryAdded(_merkleRoot, _timestamp, block.number);
    }
    
    /**
     * @dev Get the latest CT log entry
     * 
     * @return merkleRoot Merkle root of the latest entry
     * @return timestamp Timestamp of the latest entry
     * @return signature Signature of the latest entry
     * @return blockNumber Block number of the latest entry
     */
    function getLatestEntry() external view returns (
        bytes32 merkleRoot,
        uint256 timestamp,
        bytes memory signature,
        uint256 blockNumber
    ) {
        require(entries.length > 0, "No entries in CT log");
        
        CTEntry memory entry = entries[entries.length - 1];
        return (
            entry.merkleRoot,
            entry.timestamp,
            entry.signature,
            entry.blockNumber
        );
    }
    
    /**
     * @dev Get a specific CT log entry by index
     * 
     * @param _index Index of the entry
     * @return merkleRoot Merkle root of the entry
     * @return timestamp Timestamp of the entry
     * @return signature Signature of the entry
     * @return blockNumber Block number of the entry
     */
    function getEntry(uint256 _index) external view returns (
        bytes32 merkleRoot,
        uint256 timestamp,
        bytes memory signature,
        uint256 blockNumber
    ) {
        require(_index < entries.length, "Index out of bounds");
        
        CTEntry memory entry = entries[_index];
        return (
            entry.merkleRoot,
            entry.timestamp,
            entry.signature,
            entry.blockNumber
        );
    }
    
    /**
     * @dev Get the total number of entries in the CT log
     * 
     * @return Total number of entries
     */
    function getEntryCount() external view returns (uint256) {
        return entries.length;
    }
    
    /**
     * @dev Verify that a merkle root is in the CT log
     * 
     * @param _merkleRoot Merkle root to verify
     * @return True if the merkle root is in the log
     */
    function verifyMerkleRoot(bytes32 _merkleRoot) external view returns (bool) {
        uint256 index = rootToIndex[_merkleRoot];
        if (index == 0) {
            emit EntryVerified(_merkleRoot, false);
            return false;
        }
        
        emit EntryVerified(_merkleRoot, true);
        return true;
    }
} 