// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title RevocationRegistry
 * @notice Stores hash(revokedKey) on-chain without exposing key
 * @dev Implements key revocation with ZKP support
 */
contract RevocationRegistry {
    event Revoked(bytes32 indexed hashedKey, uint256 timestamp);
    event StatusUpdated(bytes32 indexed hashedKey, bool status, uint256 timestamp);

    mapping(bytes32 => bool) public revoked;
    mapping(bytes32 => uint256) public revocationTimestamps;

    /**
     * @notice Revoke a key by its hash
     * @param _hashedKey The hash of the key to revoke
     */
    function revoke(bytes32 _hashedKey) external {
        require(!revoked[_hashedKey], "Key already revoked");
        revoked[_hashedKey] = true;
        revocationTimestamps[_hashedKey] = block.timestamp;
        emit Revoked(_hashedKey, block.timestamp);
    }

    /**
     * @notice Check if a key is revoked
     * @param _hashedKey The hash of the key to check
     * @return bool True if key is revoked
     */
    function isRevoked(bytes32 _hashedKey) external view returns (bool) {
        return revoked[_hashedKey];
    }

    /**
     * @notice Get revocation timestamp
     * @param _hashedKey The hash of the key to check
     * @return uint256 Timestamp of revocation
     */
    function getRevocationTimestamp(bytes32 _hashedKey) external view returns (uint256) {
        return revocationTimestamps[_hashedKey];
    }
} 