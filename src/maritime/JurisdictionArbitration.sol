// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract JurisdictionArbitration {
    // UNCLOS maritime zones (1-12)
    enum MaritimeZone {
        InternalWaters,      // 1
        TerritorialSea,      // 2
        ContiguousZone,      // 3
        ExclusiveEconomicZone, // 4
        ContinentalShelf,    // 5
        HighSeas            // 12
    }

    struct Node {
        address nodeAddress;
        MaritimeZone zone;
        uint256 reputation;
        uint256 registrationTime;
    }

    mapping(address => Node) public nodes;
    address[] public registeredNodes;
    
    // Events
    event NodeRegistered(address indexed node, MaritimeZone zone);
    event DisputeResolved(address indexed nodeA, address indexed nodeB, address winner);
    event ReputationUpdated(address indexed node, uint256 newReputation);

    // Constants
    uint256 public constant MIN_REPUTATION = 100;
    uint256 public constant REPUTATION_DECAY = 1; // per day
    uint256 public constant ZONE_WEIGHT = 1000;

    constructor() {}

    function registerNode(MaritimeZone zone) public {
        require(nodes[msg.sender].nodeAddress == address(0), "Node already registered");
        
        nodes[msg.sender] = Node({
            nodeAddress: msg.sender,
            zone: zone,
            reputation: MIN_REPUTATION,
            registrationTime: block.timestamp
        });
        
        registeredNodes.push(msg.sender);
        emit NodeRegistered(msg.sender, zone);
    }

    function resolveDispute(address nodeA, address nodeB) public returns (address) {
        require(nodes[nodeA].nodeAddress != address(0), "Node A not registered");
        require(nodes[nodeB].nodeAddress != address(0), "Node B not registered");

        // UNCLOS Article 87: Freedom of international waters
        if (nodes[nodeA].zone == MaritimeZone.HighSeas) {
            emit DisputeResolved(nodeA, nodeB, nodeA);
            return nodeA;
        }
        if (nodes[nodeB].zone == MaritimeZone.HighSeas) {
            emit DisputeResolved(nodeA, nodeB, nodeB);
            return nodeB;
        }

        // Calculate weighted scores
        uint256 scoreA = calculateScore(nodeA);
        uint256 scoreB = calculateScore(nodeB);

        address winner = scoreA >= scoreB ? nodeA : nodeB;
        emit DisputeResolved(nodeA, nodeB, winner);
        
        // Update reputations
        updateReputation(winner, true);
        updateReputation(winner == nodeA ? nodeB : nodeA, false);
        
        return winner;
    }

    function calculateScore(address node) internal view returns (uint256) {
        Node memory nodeData = nodes[node];
        
        // Base score from zone (higher zones have more weight)
        uint256 zoneScore = uint256(nodeData.zone) * ZONE_WEIGHT;
        
        // Reputation score
        uint256 reputationScore = nodeData.reputation;
        
        // Time decay factor
        uint256 daysSinceRegistration = (block.timestamp - nodeData.registrationTime) / 1 days;
        uint256 decayFactor = daysSinceRegistration * REPUTATION_DECAY;
        
        return zoneScore + reputationScore - decayFactor;
    }

    function updateReputation(address node, bool won) internal {
        Node storage nodeData = nodes[node];
        
        if (won) {
            nodeData.reputation += 10;
        } else {
            if (nodeData.reputation > MIN_REPUTATION) {
                nodeData.reputation -= 5;
            }
        }
        
        emit ReputationUpdated(node, nodeData.reputation);
    }

    function getNodeInfo(address node) public view returns (
        MaritimeZone zone,
        uint256 reputation,
        uint256 registrationTime
    ) {
        Node memory nodeData = nodes[node];
        return (nodeData.zone, nodeData.reputation, nodeData.registrationTime);
    }
} 