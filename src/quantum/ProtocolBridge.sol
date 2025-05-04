// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title Protocol Bridge
 * @dev Bridges classical and post-quantum cryptographic protocols
 */
contract ProtocolBridge {
    enum Protocol {
        KYBER_ML_KEM,
        SPHINCS_PLUS,
        CHACHA20_POLY1305
    }

    struct BridgeConfig {
        Protocol protocol;
        uint256 securityLevel;
        bool isEnabled;
    }

    mapping(Protocol => BridgeConfig) public protocols;
    mapping(address => mapping(Protocol => bool)) public userProtocols;

    event ProtocolEnabled(Protocol protocol, uint256 securityLevel);
    event ProtocolDisabled(Protocol protocol);
    event UserProtocolEnabled(address indexed user, Protocol protocol);
    event UserProtocolDisabled(address indexed user, Protocol protocol);

    constructor() {
        // Initialize supported protocols
        protocols[Protocol.KYBER_ML_KEM] = BridgeConfig({
            protocol: Protocol.KYBER_ML_KEM,
            securityLevel: 5,
            isEnabled: true
        });
        protocols[Protocol.SPHINCS_PLUS] = BridgeConfig({
            protocol: Protocol.SPHINCS_PLUS,
            securityLevel: 5,
            isEnabled: true
        });
        protocols[Protocol.CHACHA20_POLY1305] = BridgeConfig({
            protocol: Protocol.CHACHA20_POLY1305,
            securityLevel: 5,
            isEnabled: true
        });
    }

    /**
     * @dev Enable a protocol for a user
     * @param protocol Protocol to enable
     */
    function enableProtocol(Protocol protocol) external {
        require(protocols[protocol].isEnabled, "Protocol not enabled globally");
        userProtocols[msg.sender][protocol] = true;
        emit UserProtocolEnabled(msg.sender, protocol);
    }

    /**
     * @dev Disable a protocol for a user
     * @param protocol Protocol to disable
     */
    function disableProtocol(Protocol protocol) external {
        userProtocols[msg.sender][protocol] = false;
        emit UserProtocolDisabled(msg.sender, protocol);
    }

    /**
     * @dev Check if a protocol is enabled for a user
     * @param user User address
     * @param protocol Protocol to check
     * @return bool True if protocol is enabled
     */
    function isProtocolEnabled(address user, Protocol protocol) public view returns (bool) {
        return protocols[protocol].isEnabled && userProtocols[user][protocol];
    }

    /**
     * @dev Get protocol security level
     * @param protocol Protocol to check
     * @return uint256 Security level
     */
    function getSecurityLevel(Protocol protocol) public view returns (uint256) {
        return protocols[protocol].securityLevel;
    }
} 