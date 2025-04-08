// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./HybridGateway.sol";
import "./CryptographicCensus.sol";

/**
 * @title ProtocolBridge
 * @dev Implements cross-protocol bridging with lattice-based key wrapping
 * @notice Compliant with NIST-PQ migration RFC drafts
 */
contract ProtocolBridge is Ownable {
    using HybridGateway for HybridGateway.KeyType;

    // Bridge types
    enum BridgeType {
        PGP_TO_ML_KEM,
        X3DH_TO_CRYSTALS_KYBER
    }

    // Bridge configuration
    struct BridgeConfig {
        BridgeType bridgeType;
        HybridGateway.KeyType sourceType;
        HybridGateway.KeyType targetType;
        uint256 securityLevel;
        bool isActive;
    }

    // Bridge state
    struct BridgeState {
        uint256 totalConversions;
        uint256 successfulConversions;
        uint256 failedConversions;
        uint256 lastConversionTime;
        bytes32 lastError;
    }

    // Mapping of bridge IDs to configurations
    mapping(bytes32 => BridgeConfig) public bridgeConfigs;

    // Mapping of bridge IDs to states
    mapping(bytes32 => BridgeState) public bridgeStates;

    // Reference to HybridGateway
    HybridGateway public gateway;

    // Reference to CryptographicCensus
    CryptographicCensus public census;

    // Events
    event BridgeCreated(bytes32 bridgeId, BridgeConfig config);
    event BridgeUpdated(bytes32 bridgeId, BridgeConfig config);
    event ConversionStarted(bytes32 bridgeId, bytes sourceKey);
    event ConversionCompleted(bytes32 bridgeId, bytes targetKey);
    event ConversionFailed(bytes32 bridgeId, bytes32 error);

    constructor(
        address gatewayAddress,
        address censusAddress
    ) Ownable(msg.sender) {
        gateway = HybridGateway(gatewayAddress);
        census = CryptographicCensus(censusAddress);
    }

    /**
     * @dev Create a new bridge
     */
    function createBridge(
        BridgeType bridgeType,
        HybridGateway.KeyType sourceType,
        HybridGateway.KeyType targetType,
        uint256 securityLevel
    ) external onlyOwner returns (bytes32) {
        bytes32 bridgeId = keccak256(
            abi.encodePacked(
                bridgeType,
                sourceType,
                targetType,
                securityLevel,
                block.timestamp
            )
        );

        bridgeConfigs[bridgeId] = BridgeConfig({
            bridgeType: bridgeType,
            sourceType: sourceType,
            targetType: targetType,
            securityLevel: securityLevel,
            isActive: true
        });

        bridgeStates[bridgeId] = BridgeState({
            totalConversions: 0,
            successfulConversions: 0,
            failedConversions: 0,
            lastConversionTime: 0,
            lastError: bytes32(0)
        });

        emit BridgeCreated(bridgeId, bridgeConfigs[bridgeId]);
        return bridgeId;
    }

    /**
     * @dev Update bridge configuration
     */
    function updateBridge(
        bytes32 bridgeId,
        uint256 securityLevel,
        bool isActive
    ) external onlyOwner {
        require(bridgeConfigs[bridgeId].bridgeType != BridgeType(0), "Bridge not found");
        
        bridgeConfigs[bridgeId].securityLevel = securityLevel;
        bridgeConfigs[bridgeId].isActive = isActive;

        emit BridgeUpdated(bridgeId, bridgeConfigs[bridgeId]);
    }

    /**
     * @dev Convert a key using the specified bridge
     */
    function convertKey(
        bytes32 bridgeId,
        bytes calldata sourceKey
    ) external returns (bytes memory) {
        BridgeConfig storage config = bridgeConfigs[bridgeId];
        require(config.isActive, "Bridge is inactive");
        require(sourceKey.length > 0, "Invalid source key");

        emit ConversionStarted(bridgeId, sourceKey);

        try this._performConversion(bridgeId, sourceKey) returns (bytes memory targetKey) {
            _updateBridgeState(bridgeId, true);
            emit ConversionCompleted(bridgeId, targetKey);
            return targetKey;
        } catch (bytes memory error) {
            bytes32 errorHash = keccak256(error);
            _updateBridgeState(bridgeId, false, errorHash);
            emit ConversionFailed(bridgeId, errorHash);
            revert(string(error));
        }
    }

    /**
     * @dev Perform the actual key conversion
     */
    function _performConversion(
        bytes32 bridgeId,
        bytes calldata sourceKey
    ) internal returns (bytes memory) {
        BridgeConfig storage config = bridgeConfigs[bridgeId];
        
        // Wrap the source key using lattice-based encryption
        bytes memory wrappedKey = gateway.wrapKey(
            sourceKey,
            config.sourceType,
            config.targetType,
            config.securityLevel
        );

        // Update census with conversion statistics
        census.updateBridgeStats(
            bridgeId,
            true,
            block.timestamp - bridgeStates[bridgeId].lastConversionTime
        );

        return wrappedKey;
    }

    /**
     * @dev Update bridge state after conversion
     */
    function _updateBridgeState(
        bytes32 bridgeId,
        bool success,
        bytes32 error
    ) internal {
        BridgeState storage state = bridgeStates[bridgeId];
        state.totalConversions++;
        state.lastConversionTime = block.timestamp;

        if (success) {
            state.successfulConversions++;
        } else {
            state.failedConversions++;
            state.lastError = error;
        }
    }

    /**
     * @dev Get bridge configuration
     */
    function getBridgeConfig(
        bytes32 bridgeId
    ) external view returns (BridgeConfig memory) {
        return bridgeConfigs[bridgeId];
    }

    /**
     * @dev Get bridge state
     */
    function getBridgeState(
        bytes32 bridgeId
    ) external view returns (BridgeState memory) {
        return bridgeStates[bridgeId];
    }

    /**
     * @dev Get conversion success rate
     */
    function getSuccessRate(
        bytes32 bridgeId
    ) external view returns (uint256) {
        BridgeState storage state = bridgeStates[bridgeId];
        if (state.totalConversions == 0) return 0;
        return (state.successfulConversions * 100) / state.totalConversions;
    }
} 