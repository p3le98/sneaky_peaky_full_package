// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./HybridGateway.sol";

/**
 * @title CryptographicCensus
 * @dev Tracks key type distribution and algorithm lifespan predictions
 * @notice Compliant with FIPS 203/205 risk metrics
 */
contract CryptographicCensus is Ownable {
    using HybridGateway for HybridGateway.KeyType;

    // Risk assessment parameters
    struct RiskMetrics {
        uint256 quantumResistance;  // Bits of quantum resistance
        uint256 classicalSecurity;  // Bits of classical security
        uint256 migrationUrgency;   // 0-100 scale
        uint256 lastAssessment;     // Timestamp of last assessment
    }

    // Key type statistics
    struct KeyStats {
        uint256 totalKeys;
        uint256 activeKeys;
        uint256 migratedKeys;
        RiskMetrics metrics;
    }

    // Protocol bridge statistics
    struct BridgeStats {
        uint256 totalConversions;
        uint256 successfulConversions;
        uint256 failedConversions;
        uint256 averageProcessingTime;
    }

    // Mapping of key types to their statistics
    mapping(HybridGateway.KeyType => KeyStats) public keyStatistics;

    // Mapping of protocol pairs to bridge statistics
    mapping(bytes32 => BridgeStats) public bridgeStatistics;

    // Events
    event KeyStatsUpdated(HybridGateway.KeyType keyType, KeyStats stats);
    event RiskAssessmentUpdated(HybridGateway.KeyType keyType, RiskMetrics metrics);
    event BridgeStatsUpdated(bytes32 bridgeId, BridgeStats stats);

    constructor() Ownable(msg.sender) {
        _initializeKeyStats();
    }

    /**
     * @dev Initialize key statistics
     */
    function _initializeKeyStats() internal {
        // Initialize statistics for all key types
        for (uint256 i = 0; i < 6; i++) {
            HybridGateway.KeyType keyType = HybridGateway.KeyType(i);
            keyStatistics[keyType] = KeyStats({
                totalKeys: 0,
                activeKeys: 0,
                migratedKeys: 0,
                metrics: RiskMetrics({
                    quantumResistance: _getQuantumResistance(keyType),
                    classicalSecurity: _getClassicalSecurity(keyType),
                    migrationUrgency: _calculateMigrationUrgency(keyType),
                    lastAssessment: block.timestamp
                })
            });
        }
    }

    /**
     * @dev Update key statistics
     */
    function updateKeyStats(
        HybridGateway.KeyType keyType,
        uint256 totalKeys,
        uint256 activeKeys,
        uint256 migratedKeys
    ) external onlyOwner {
        KeyStats storage stats = keyStatistics[keyType];
        stats.totalKeys = totalKeys;
        stats.activeKeys = activeKeys;
        stats.migratedKeys = migratedKeys;

        // Update risk metrics
        stats.metrics = RiskMetrics({
            quantumResistance: _getQuantumResistance(keyType),
            classicalSecurity: _getClassicalSecurity(keyType),
            migrationUrgency: _calculateMigrationUrgency(keyType),
            lastAssessment: block.timestamp
        });

        emit KeyStatsUpdated(keyType, stats);
        emit RiskAssessmentUpdated(keyType, stats.metrics);
    }

    /**
     * @dev Update bridge statistics
     */
    function updateBridgeStats(
        bytes32 bridgeId,
        bool success,
        uint256 processingTime
    ) external onlyOwner {
        BridgeStats storage stats = bridgeStatistics[bridgeId];
        stats.totalConversions++;

        if (success) {
            stats.successfulConversions++;
        } else {
            stats.failedConversions++;
        }

        // Update average processing time
        stats.averageProcessingTime = (
            (stats.averageProcessingTime * (stats.totalConversions - 1) + processingTime) /
            stats.totalConversions
        );

        emit BridgeStatsUpdated(bridgeId, stats);
    }

    /**
     * @dev Get quantum resistance for a key type
     */
    function _getQuantumResistance(
        HybridGateway.KeyType keyType
    ) internal pure returns (uint256) {
        if (uint256(keyType) >= 3) { // ML-KEM types
            return 128 + (uint256(keyType) - 3) * 64;
        }
        return 0; // Classical algorithms have no quantum resistance
    }

    /**
     * @dev Get classical security for a key type
     */
    function _getClassicalSecurity(
        HybridGateway.KeyType keyType
    ) internal pure returns (uint256) {
        if (keyType == HybridGateway.KeyType.RSA2048) return 112;
        if (keyType == HybridGateway.KeyType.RSA3072) return 128;
        if (keyType == HybridGateway.KeyType.RSA4096) return 192;
        if (keyType == HybridGateway.KeyType.ML_KEM512) return 128;
        if (keyType == HybridGateway.KeyType.ML_KEM768) return 192;
        if (keyType == HybridGateway.KeyType.ML_KEM1024) return 256;
        return 0;
    }

    /**
     * @dev Calculate migration urgency for a key type
     */
    function _calculateMigrationUrgency(
        HybridGateway.KeyType keyType
    ) internal view returns (uint256) {
        KeyStats storage stats = keyStatistics[keyType];
        
        // Base urgency on quantum resistance
        uint256 baseUrgency = 100 - (_getQuantumResistance(keyType) * 100 / 256);
        
        // Adjust based on active keys
        if (stats.totalKeys > 0) {
            uint256 activeRatio = (stats.activeKeys * 100) / stats.totalKeys;
            baseUrgency = (baseUrgency * activeRatio) / 100;
        }
        
        // Adjust based on migration progress
        if (stats.totalKeys > 0) {
            uint256 migratedRatio = (stats.migratedKeys * 100) / stats.totalKeys;
            baseUrgency = (baseUrgency * (100 - migratedRatio)) / 100;
        }
        
        return baseUrgency;
    }

    /**
     * @dev Get risk metrics for a key type
     */
    function getRiskMetrics(
        HybridGateway.KeyType keyType
    ) external view returns (RiskMetrics memory) {
        return keyStatistics[keyType].metrics;
    }

    /**
     * @dev Get bridge statistics for a protocol pair
     */
    function getBridgeStats(
        bytes32 bridgeId
    ) external view returns (BridgeStats memory) {
        return bridgeStatistics[bridgeId];
    }

    /**
     * @dev Get migration recommendations
     */
    function getMigrationRecommendations() external view returns (
        HybridGateway.KeyType[] memory sourceTypes,
        HybridGateway.KeyType[] memory targetTypes,
        uint256[] memory urgencies
    ) {
        uint256 count = 0;
        for (uint256 i = 0; i < 6; i++) {
            if (keyStatistics[HybridGateway.KeyType(i)].metrics.migrationUrgency > 50) {
                count++;
            }
        }

        sourceTypes = new HybridGateway.KeyType[](count);
        targetTypes = new HybridGateway.KeyType[](count);
        urgencies = new uint256[](count);

        uint256 index = 0;
        for (uint256 i = 0; i < 6; i++) {
            HybridGateway.KeyType keyType = HybridGateway.KeyType(i);
            if (keyStatistics[keyType].metrics.migrationUrgency > 50) {
                sourceTypes[index] = keyType;
                targetTypes[index] = _getRecommendedTarget(keyType);
                urgencies[index] = keyStatistics[keyType].metrics.migrationUrgency;
                index++;
            }
        }
    }

    /**
     * @dev Get recommended target key type for migration
     */
    function _getRecommendedTarget(
        HybridGateway.KeyType sourceType
    ) internal pure returns (HybridGateway.KeyType) {
        if (uint256(sourceType) < 3) { // RSA types
            return HybridGateway.KeyType.ML_KEM768; // Default to ML-KEM-768
        }
        return HybridGateway.KeyType.ML_KEM1024; // Upgrade to ML-KEM-1024
    }
} 