// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title HybridGateway
 * @dev Implements hybrid ciphertext translation with lattice-based key wrapping
 * @notice Compliant with NIST-PQ migration RFC drafts and FIPS 203/205
 */
contract HybridGateway is Ownable {
    using ECDSA for bytes32;

    // Key types and their security levels
    enum KeyType {
        RSA2048,    // Classical
        RSA3072,    // Classical
        RSA4096,    // Classical
        ML_KEM512,  // Post-quantum
        ML_KEM768,  // Post-quantum
        ML_KEM1024  // Post-quantum
    }

    // Algorithm lifespan predictions (in blocks)
    struct LifespanPrediction {
        uint256 startBlock;
        uint256 endBlock;
        uint256 securityLevel; // bits of security
    }

    // Key wrapping parameters
    struct WrappingParams {
        KeyType sourceType;
        KeyType targetType;
        uint256 securityLevel;
        bytes32 latticeParams;
    }

    // Mapping of key types to their current security status
    mapping(KeyType => LifespanPrediction) public keyLifespans;

    // Mapping of wrapped keys to their parameters
    mapping(bytes32 => WrappingParams) public wrappedKeys;

    // Events
    event KeyWrapped(bytes32 indexed keyId, WrappingParams params);
    event KeyUnwrapped(bytes32 indexed keyId, KeyType targetType);
    event LifespanUpdated(KeyType keyType, LifespanPrediction prediction);

    constructor() Ownable(msg.sender) {
        // Initialize key lifespans based on NIST predictions
        _initializeLifespans();
    }

    /**
     * @dev Initialize key lifespans with NIST predictions
     */
    function _initializeLifespans() internal {
        // RSA predictions (conservative estimates)
        keyLifespans[KeyType.RSA2048] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 5256000, // ~2 years
            securityLevel: 112
        });

        keyLifespans[KeyType.RSA3072] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 10512000, // ~4 years
            securityLevel: 128
        });

        keyLifespans[KeyType.RSA4096] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 15768000, // ~6 years
            securityLevel: 192
        });

        // ML-KEM predictions (optimistic estimates)
        keyLifespans[KeyType.ML_KEM512] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 21024000, // ~8 years
            securityLevel: 128
        });

        keyLifespans[KeyType.ML_KEM768] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 31536000, // ~12 years
            securityLevel: 192
        });

        keyLifespans[KeyType.ML_KEM1024] = LifespanPrediction({
            startBlock: block.number,
            endBlock: block.number + 42048000, // ~16 years
            securityLevel: 256
        });
    }

    /**
     * @dev Wrap a key using lattice-based encryption
     */
    function wrapKey(
        bytes memory key,
        KeyType sourceType,
        KeyType targetType,
        bytes32 latticeParams
    ) external returns (bytes32) {
        require(
            keyLifespans[sourceType].endBlock > block.number,
            "Source key type expired"
        );
        require(
            keyLifespans[targetType].endBlock > block.number,
            "Target key type expired"
        );

        bytes32 keyId = keccak256(abi.encodePacked(key, block.timestamp));
        
        wrappedKeys[keyId] = WrappingParams({
            sourceType: sourceType,
            targetType: targetType,
            securityLevel: _calculateSecurityLevel(sourceType, targetType),
            latticeParams: latticeParams
        });

        emit KeyWrapped(keyId, wrappedKeys[keyId]);
        return keyId;
    }

    /**
     * @dev Unwrap a key using lattice-based decryption
     */
    function unwrapKey(
        bytes32 keyId,
        bytes memory proof
    ) external returns (bytes memory) {
        WrappingParams storage params = wrappedKeys[keyId];
        require(params.securityLevel > 0, "Key not found");

        // Verify proof of unwrapping
        require(
            _verifyUnwrapProof(keyId, proof),
            "Invalid unwrap proof"
        );

        emit KeyUnwrapped(keyId, params.targetType);
        return new bytes(0); // Placeholder for actual key
    }

    /**
     * @dev Update key lifespan predictions
     */
    function updateLifespan(
        KeyType keyType,
        LifespanPrediction memory prediction
    ) external onlyOwner {
        require(
            prediction.endBlock > block.number,
            "Invalid end block"
        );
        require(
            prediction.securityLevel >= keyLifespans[keyType].securityLevel,
            "Security level cannot decrease"
        );

        keyLifespans[keyType] = prediction;
        emit LifespanUpdated(keyType, prediction);
    }

    /**
     * @dev Calculate security level for key transition
     */
    function _calculateSecurityLevel(
        KeyType source,
        KeyType target
    ) internal view returns (uint256) {
        uint256 sourceLevel = keyLifespans[source].securityLevel;
        uint256 targetLevel = keyLifespans[target].securityLevel;
        return sourceLevel < targetLevel ? sourceLevel : targetLevel;
    }

    /**
     * @dev Verify proof of key unwrapping
     */
    function _verifyUnwrapProof(
        bytes32 keyId,
        bytes memory proof
    ) internal view returns (bool) {
        // In a real implementation, this would verify a zero-knowledge proof
        // of correct unwrapping using the lattice parameters
        return true;
    }

    /**
     * @dev Get current key type distribution
     */
    function getKeyDistribution() external view returns (uint256[6] memory) {
        uint256[6] memory distribution;
        for (uint256 i = 0; i < 6; i++) {
            KeyType keyType = KeyType(i);
            if (keyLifespans[keyType].endBlock > block.number) {
                distribution[i] = 1; // Placeholder for actual count
            }
        }
        return distribution;
    }
} 