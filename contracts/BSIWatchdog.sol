// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

contract BSIWatchdog is Ownable {
    using MerkleProof for bytes32[];
    
    struct SBOMEntry {
        bytes32 merkleRoot;
        uint256 timestamp;
        string bundesanzeigerRef;
    }
    
    mapping(uint256 => SBOMEntry) public sbomEntries;
    uint256 public entryCount;
    
    event SBOMRegistered(
        uint256 indexed entryId,
        bytes32 merkleRoot,
        string bundesanzeigerRef
    );
    
    event SBOMVerified(
        uint256 indexed entryId,
        address indexed verifier
    );
    
    constructor() Ownable(msg.sender) {}
    
    function registerSBOM(
        bytes32 merkleRoot,
        string calldata bundesanzeigerRef
    ) external onlyOwner {
        uint256 entryId = entryCount++;
        sbomEntries[entryId] = SBOMEntry({
            merkleRoot: merkleRoot,
            timestamp: block.timestamp,
            bundesanzeigerRef: bundesanzeigerRef
        });
        
        emit SBOMRegistered(entryId, merkleRoot, bundesanzeigerRef);
    }
    
    function verifySBOM(
        uint256 entryId,
        bytes32 leaf,
        bytes32[] calldata proof
    ) external {
        require(entryId < entryCount, "Invalid entry ID");
        SBOMEntry storage entry = sbomEntries[entryId];
        
        require(
            proof.verify(entry.merkleRoot, leaf),
            "Invalid Merkle proof"
        );
        
        emit SBOMVerified(entryId, msg.sender);
    }
    
    function getSBOMEntry(
        uint256 entryId
    ) external view returns (
        bytes32 merkleRoot,
        uint256 timestamp,
        string memory bundesanzeigerRef
    ) {
        require(entryId < entryCount, "Invalid entry ID");
        SBOMEntry storage entry = sbomEntries[entryId];
        return (
            entry.merkleRoot,
            entry.timestamp,
            entry.bundesanzeigerRef
        );
    }
} 