// SPDX-License-Identifier: GPL-3.0
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./interfaces/IBSIVerifier.sol";

/**
 * @title PhoenixBounty
 * @dev Implements a BSI-compliant bug bounty program with secure reward distribution
 */
contract PhoenixBounty is ReentrancyGuard, Ownable {
    // Constants
    uint256 public constant REWARD_AMOUNT = 1 ether;
    uint256 public constant MAX_REWARDS_PER_ADDRESS = 10 ether;
    
    // State variables
    mapping(address => uint256) public rewards;
    mapping(bytes32 => bool) public processedProofs;
    IBSIVerifier public bsiVerifier;
    
    // Events
    event VulnerabilityReported(address indexed reporter, bytes proof);
    event RewardClaimed(address indexed recipient, uint256 amount);
    event BsiVerifierUpdated(address newVerifier);
    
    /**
     * @dev Constructor sets the initial BSI verifier contract
     * @param _bsiVerifier Address of the BSI verification contract
     */
    constructor(address _bsiVerifier) {
        require(_bsiVerifier != address(0), "Invalid verifier address");
        bsiVerifier = IBSIVerifier(_bsiVerifier);
    }
    
    /**
     * @dev Reports a vulnerability with BSI-compliant proof
     * @param proof The cryptographic proof of the vulnerability
     */
    function reportVulnerability(bytes calldata proof) external nonReentrant {
        // Verify proof hasn't been processed before
        bytes32 proofHash = keccak256(proof);
        require(!processedProofs[proofHash], "Proof already processed");
        
        // Verify BSI compliance
        require(bsiVerifier.verify(proof), "Invalid BSI proof");
        
        // Update state
        processedProofs[proofHash] = true;
        rewards[msg.sender] += REWARD_AMOUNT;
        
        // Ensure reward limits
        require(rewards[msg.sender] <= MAX_REWARDS_PER_ADDRESS, "Reward limit exceeded");
        
        emit VulnerabilityReported(msg.sender, proof);
    }
    
    /**
     * @dev Withdraws accumulated rewards
     */
    function withdraw() external nonReentrant {
        uint256 amount = rewards[msg.sender];
        require(amount > 0, "No rewards available");
        
        // Reset rewards before transfer to prevent reentrancy
        rewards[msg.sender] = 0;
        
        // Transfer rewards
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit RewardClaimed(msg.sender, amount);
    }
    
    /**
     * @dev Updates the BSI verifier contract
     * @param newVerifier Address of the new BSI verifier
     */
    function updateBsiVerifier(address newVerifier) external onlyOwner {
        require(newVerifier != address(0), "Invalid verifier address");
        bsiVerifier = IBSIVerifier(newVerifier);
        emit BsiVerifierUpdated(newVerifier);
    }
    
    /**
     * @dev Receives ETH for the bounty pool
     */
    receive() external payable {}
    
    /**
     * @dev Returns the contract's ETH balance
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
} 