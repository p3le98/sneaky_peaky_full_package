// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "./interfaces/INetzDG.sol";
import "./interfaces/IOPRCCommittee.sol";

/**
 * @title AcademicDAO
 * @dev German law compliant DAO implementation with GmbH-Recht and NetzDG compliance
 * 
 * References:
 * - GmbHG § 2 Abs. 2a (GmbH-Recht für DAOs)
 * - NetzDG (Network Enforcement Act)
 * - Telemediengesetz § 16
 */
contract AcademicDAO is Ownable, Pausable {
    // OPRC Committee address for ethical oversight
    address public oprcCommittee;
    
    // NetzDG compliance interface
    INetzDG public netzdgCompliance;
    
    // Governance wallet for emergency actions
    address public governanceWallet;
    
    // Proposal tracking
    mapping(bytes32 => Proposal) public proposals;
    mapping(bytes32 => mapping(address => bool)) public votes;
    
    struct Proposal {
        string description;
        uint256 votesFor;
        uint256 votesAgainst;
        uint256 deadline;
        bool executed;
    }
    
    event ProposalCreated(bytes32 indexed proposalId, string description);
    event VoteCast(bytes32 indexed proposalId, address voter, bool support);
    event ProposalExecuted(bytes32 indexed proposalId);
    event EmergencyShutdown(address indexed executor);
    
    modifier onlyEthical() {
        require(msg.sender == oprcCommittee, "OPRC-2024-DE-09 Required");
        _;
    }
    
    modifier onlyGovernance() {
        require(msg.sender == governanceWallet, "Only governance wallet");
        _;
    }
    
    constructor(
        address _oprcCommittee,
        address _netzdgCompliance,
        address _governanceWallet
    ) {
        require(_oprcCommittee != address(0), "Invalid OPRC committee");
        require(_netzdgCompliance != address(0), "Invalid NetzDG compliance");
        require(_governanceWallet != address(0), "Invalid governance wallet");
        
        oprcCommittee = _oprcCommittee;
        netzdgCompliance = INetzDG(_netzdgCompliance);
        governanceWallet = _governanceWallet;
    }
    
    /**
     * @dev Creates a new proposal for voting
     * @param description Description of the proposal
     * @param deadline Voting deadline
     */
    function createProposal(
        string memory description,
        uint256 deadline
    ) public onlyEthical returns (bytes32) {
        bytes32 proposalId = keccak256(abi.encodePacked(description, block.timestamp));
        
        proposals[proposalId] = Proposal({
            description: description,
            votesFor: 0,
            votesAgainst: 0,
            deadline: deadline,
            executed: false
        });
        
        emit ProposalCreated(proposalId, description);
        return proposalId;
    }
    
    /**
     * @dev Casts a vote on a proposal
     * @param proposalId The ID of the proposal
     * @param support Whether to support the proposal
     */
    function voteOnProposal(
        bytes32 proposalId,
        bool support
    ) public onlyEthical {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.deadline > block.timestamp, "Voting period ended");
        require(!votes[proposalId][msg.sender], "Already voted");
        
        // Check NetzDG compliance
        require(
            !netzdgCompliance.isNetworkThreat(proposal.description),
            "Proposal violates NetzDG"
        );
        
        votes[proposalId][msg.sender] = true;
        if (support) {
            proposal.votesFor++;
        } else {
            proposal.votesAgainst++;
        }
        
        emit VoteCast(proposalId, msg.sender, support);
    }
    
    /**
     * @dev Executes a proposal if it has passed
     * @param proposalId The ID of the proposal to execute
     */
    function executeProposal(bytes32 proposalId) public onlyEthical {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.deadline <= block.timestamp, "Voting period not ended");
        require(!proposal.executed, "Already executed");
        require(proposal.votesFor > proposal.votesAgainst, "Proposal not passed");
        
        proposal.executed = true;
        emit ProposalExecuted(proposalId);
    }
    
    /**
     * @dev Emergency shutdown function for NetzDG compliance
     */
    function emergencyShutdown() public onlyGovernance {
        emit EmergencyShutdown(msg.sender);
        selfdestruct(payable(governanceWallet));
    }
    
    /**
     * @dev Updates the OPRC committee address
     * @param newCommittee New committee address
     */
    function updateOPRCCommittee(address newCommittee) public onlyOwner {
        require(newCommittee != address(0), "Invalid committee address");
        oprcCommittee = newCommittee;
    }
    
    /**
     * @dev Updates the NetzDG compliance contract
     * @param newCompliance New compliance contract address
     */
    function updateNetzDGCompliance(address newCompliance) public onlyOwner {
        require(newCompliance != address(0), "Invalid compliance address");
        netzdgCompliance = INetzDG(newCompliance);
    }
} 