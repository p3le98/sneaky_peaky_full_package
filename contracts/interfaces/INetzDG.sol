// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title INetzDG
 * @dev Interface for NetzDG (Network Enforcement Act) compliance
 * 
 * References:
 * - NetzDG (Network Enforcement Act)
 * - Telemediengesetz § 16
 */
interface INetzDG {
    /**
     * @dev Checks if content violates NetzDG regulations
     * @param content The content to check
     * @return bool True if content is a network threat
     */
    function isNetworkThreat(string memory content) external view returns (bool);
    
    /**
     * @dev Reports content for NetzDG violation
     * @param content The content to report
     * @param reporter The address of the reporter
     */
    function reportContent(string memory content, address reporter) external;
    
    /**
     * @dev Gets the compliance status of content
     * @param content The content to check
     * @return bool True if content is compliant
     */
    function isCompliant(string memory content) external view returns (bool);
} 