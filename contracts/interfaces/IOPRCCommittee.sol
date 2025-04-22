// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title IOPRCCommittee
 * @dev Interface for Open Privacy Research Collective (OPRC) committee
 * 
 * References:
 * - OPRC-2024-DE-09 Ethical Approval
 * - GmbHG § 2 Abs. 2a
 */
interface IOPRCCommittee {
    /**
     * @dev Checks if an address is a valid committee member
     * @param member The address to check
     * @return bool True if address is a committee member
     */
    function isCommitteeMember(address member) external view returns (bool);
    
    /**
     * @dev Validates ethical approval for an action
     * @param actionId The ID of the action
     * @param actor The address of the actor
     * @return bool True if action is ethically approved
     */
    function validateEthicalApproval(
        bytes32 actionId,
        address actor
    ) external view returns (bool);
    
    /**
     * @dev Reports an ethical violation
     * @param violation The description of the violation
     * @param reporter The address of the reporter
     */
    function reportEthicalViolation(
        string memory violation,
        address reporter
    ) external;
} 