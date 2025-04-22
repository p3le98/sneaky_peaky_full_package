// SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.0;

/**
 * @title IBSIVerifier
 * @dev Interface for BSI-compliant proof verification
 */
interface IBSIVerifier {
    /**
     * @dev Verifies a BSI-compliant proof
     * @param proof The cryptographic proof to verify
     * @return bool True if the proof is valid
     */
    function verify(bytes calldata proof) external view returns (bool);
} 