// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title ThresholdSignatureUpgrade
 * @dev Manages threshold signature scheme upgrades with governance oversight
 */
contract ThresholdSignatureUpgrade is Ownable {
    using ECDSA for bytes32;

    struct SignatureScheme {
        uint256 threshold;
        uint256 totalSigners;
        address[] signers;
        bool isActive;
        uint256 activationTime;
    }

    // Current active signature scheme
    SignatureScheme public activeScheme;

    // Pending signature scheme upgrades
    mapping(uint256 => SignatureScheme) public pendingUpgrades;

    // Events
    event UpgradeProposed(uint256 upgradeId, SignatureScheme scheme);
    event UpgradeActivated(uint256 upgradeId, SignatureScheme scheme);
    event SignerAdded(address signer);
    event SignerRemoved(address signer);

    constructor(
        uint256 initialThreshold,
        address[] memory initialSigners
    ) Ownable(msg.sender) {
        require(
            initialThreshold <= initialSigners.length,
            "Threshold cannot exceed total signers"
        );
        require(initialThreshold > 0, "Threshold must be positive");

        activeScheme = SignatureScheme({
            threshold: initialThreshold,
            totalSigners: initialSigners.length,
            signers: initialSigners,
            isActive: true,
            activationTime: block.timestamp
        });
    }

    /**
     * @dev Propose a new signature scheme upgrade
     */
    function proposeUpgrade(
        uint256 newThreshold,
        address[] memory newSigners
    ) external onlyOwner returns (uint256) {
        require(
            newThreshold <= newSigners.length,
            "Threshold cannot exceed total signers"
        );
        require(newThreshold > 0, "Threshold must be positive");

        uint256 upgradeId = uint256(
            keccak256(abi.encodePacked(block.timestamp, msg.sender))
        );

        pendingUpgrades[upgradeId] = SignatureScheme({
            threshold: newThreshold,
            totalSigners: newSigners.length,
            signers: newSigners,
            isActive: false,
            activationTime: 0
        });

        emit UpgradeProposed(upgradeId, pendingUpgrades[upgradeId]);
        return upgradeId;
    }

    /**
     * @dev Activate a proposed signature scheme upgrade
     */
    function activateUpgrade(
        uint256 upgradeId,
        bytes[] memory signatures
    ) external onlyOwner {
        SignatureScheme storage upgrade = pendingUpgrades[upgradeId];
        require(upgrade.totalSigners > 0, "Upgrade does not exist");
        require(!upgrade.isActive, "Upgrade already active");

        // Verify threshold number of signatures
        bytes32 messageHash = keccak256(
            abi.encodePacked("ACTIVATE_UPGRADE", upgradeId)
        );
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();

        uint256 validSignatures = 0;
        for (uint256 i = 0; i < signatures.length; i++) {
            address signer = ethSignedMessageHash.recover(signatures[i]);
            if (_isValidSigner(signer, upgrade.signers)) {
                validSignatures++;
            }
        }

        require(
            validSignatures >= upgrade.threshold,
            "Insufficient valid signatures"
        );

        // Deactivate current scheme
        activeScheme.isActive = false;

        // Activate new scheme
        upgrade.isActive = true;
        upgrade.activationTime = block.timestamp;
        activeScheme = upgrade;

        emit UpgradeActivated(upgradeId, upgrade);
    }

    /**
     * @dev Add a new signer to the current scheme
     */
    function addSigner(
        address newSigner,
        bytes[] memory signatures
    ) external onlyOwner {
        require(newSigner != address(0), "Invalid signer address");
        require(!_isValidSigner(newSigner, activeScheme.signers), "Signer already exists");

        // Verify threshold number of signatures
        bytes32 messageHash = keccak256(
            abi.encodePacked("ADD_SIGNER", newSigner)
        );
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();

        uint256 validSignatures = 0;
        for (uint256 i = 0; i < signatures.length; i++) {
            address signer = ethSignedMessageHash.recover(signatures[i]);
            if (_isValidSigner(signer, activeScheme.signers)) {
                validSignatures++;
            }
        }

        require(
            validSignatures >= activeScheme.threshold,
            "Insufficient valid signatures"
        );

        activeScheme.signers.push(newSigner);
        activeScheme.totalSigners++;

        emit SignerAdded(newSigner);
    }

    /**
     * @dev Remove a signer from the current scheme
     */
    function removeSigner(
        address signerToRemove,
        bytes[] memory signatures
    ) external onlyOwner {
        require(_isValidSigner(signerToRemove, activeScheme.signers), "Signer does not exist");
        require(
            activeScheme.totalSigners > activeScheme.threshold,
            "Cannot remove signer: would violate threshold"
        );

        // Verify threshold number of signatures
        bytes32 messageHash = keccak256(
            abi.encodePacked("REMOVE_SIGNER", signerToRemove)
        );
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();

        uint256 validSignatures = 0;
        for (uint256 i = 0; i < signatures.length; i++) {
            address signer = ethSignedMessageHash.recover(signatures[i]);
            if (_isValidSigner(signer, activeScheme.signers)) {
                validSignatures++;
            }
        }

        require(
            validSignatures >= activeScheme.threshold,
            "Insufficient valid signatures"
        );

        // Remove signer from array
        for (uint256 i = 0; i < activeScheme.signers.length; i++) {
            if (activeScheme.signers[i] == signerToRemove) {
                activeScheme.signers[i] = activeScheme.signers[activeScheme.signers.length - 1];
                activeScheme.signers.pop();
                break;
            }
        }

        activeScheme.totalSigners--;

        emit SignerRemoved(signerToRemove);
    }

    /**
     * @dev Check if an address is a valid signer in the given array
     */
    function _isValidSigner(
        address signer,
        address[] memory signers
    ) internal pure returns (bool) {
        for (uint256 i = 0; i < signers.length; i++) {
            if (signers[i] == signer) {
                return true;
            }
        }
        return false;
    }

    /**
     * @dev Get the current active signature scheme
     */
    function getActiveScheme() external view returns (SignatureScheme memory) {
        return activeScheme;
    }

    /**
     * @dev Get a pending upgrade by ID
     */
    function getPendingUpgrade(
        uint256 upgradeId
    ) external view returns (SignatureScheme memory) {
        return pendingUpgrades[upgradeId];
    }
} 