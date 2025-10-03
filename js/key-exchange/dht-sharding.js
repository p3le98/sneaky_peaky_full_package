"use strict";
/**
 * DHT Sharding Module
 *
 * Implements trustless key discovery using a sharded distributed hash table.
 * Uses Kademlia DHT protocol with sharding for improved scalability and privacy.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DHTSharding = void 0;
const crypto_1 = require("crypto");
/**
 * DHT Protocol Flow:
 *
 * Key Storage:
 * Key -> Hash -> Shard Selection -> DHT Storage -> Replication
 *  |      |          |               |              |
 *  v      v          v               v              v
 * Input  Hash    Select shard    Store in DHT    Replicate
 * key    key     based on        nodes in        to multiple
 *        value   distance        shard           nodes
 *
 * Key Retrieval:
 * Query -> Shard Lookup -> DHT Query -> Response Aggregation
 *   |          |             |              |
 *   v          v             v              v
 * Start    Find shard    Query nodes    Combine and
 * query    containing    in shard       verify
 *         target key                   responses
 */
class DHTSharding {
    constructor() {
        this.kBucketSize = 20;
        this.replicationFactor = 3;
        this.shardCount = 16;
        this.keyTTL = 7 * 24 * 60 * 60 * 1000; // 7 days
        this.nodes = new Map();
        this.shards = new Map();
        this.localNodeId = null;
    }
    /**
     * Initialize the DHT sharding system
     */
    async initialize() {
        // Generate a local node ID
        this.localNodeId = this.generateNodeId();
        // Initialize shards
        for (let i = 0; i < this.shardCount; i++) {
            this.shards.set(i, new Set());
        }
        console.log('DHT sharding system initialized');
    }
    /**
     * Store a public key in the DHT
     */
    async storeKey(publicKey, metadata) {
        // Hash the public key
        const keyHash = this.hashKey(publicKey);
        // Select the shard
        const shardIndex = this.selectShard(keyHash);
        // Create a key record
        const keyRecord = {
            key: publicKey,
            hash: keyHash,
            metadata,
            timestamp: Date.now(),
            ttl: this.keyTTL
        };
        // Store the key in the shard
        await this.storeKeyInShard(keyRecord, shardIndex);
    }
    /**
     * Retrieve a public key from the DHT
     */
    async retrieveKey(keyHash) {
        // Select the shard
        const shardIndex = this.selectShard(keyHash);
        // Query the shard
        return this.queryShard(keyHash, shardIndex);
    }
    /**
     * Hash a key
     */
    hashKey(key) {
        return (0, crypto_1.createHash)('sha256')
            .update(key)
            .digest('hex');
    }
    /**
     * Select a shard for a key hash
     */
    selectShard(keyHash) {
        // Use the first byte of the hash to select a shard
        const firstByte = parseInt(keyHash.substring(0, 2), 16);
        return firstByte % this.shardCount;
    }
    /**
     * Store a key in a shard
     */
    async storeKeyInShard(keyRecord, shardIndex) {
        // Get the shard
        const shard = this.shards.get(shardIndex);
        if (!shard) {
            throw new Error(`Shard ${shardIndex} not found`);
        }
        // Find nodes in the shard
        const nodes = Array.from(shard)
            .map(nodeId => this.nodes.get(nodeId))
            .filter((node) => node !== undefined);
        // Sort nodes by distance to the key hash
        nodes.sort((a, b) => {
            const distanceA = this.calculateDistance(keyRecord.hash, a.id);
            const distanceB = this.calculateDistance(keyRecord.hash, b.id);
            return distanceA - distanceB;
        });
        // Store the key in the closest nodes
        const targetNodes = nodes.slice(0, this.replicationFactor);
        for (const node of targetNodes) {
            await this.storeKeyInNode(keyRecord, node);
        }
    }
    /**
     * Store a key in a node
     */
    async storeKeyInNode(keyRecord, node) {
        // In a real implementation, this would send a network request to the node
        // For this example, we'll just store it in memory
        if (!node.keys) {
            node.keys = new Map();
        }
        node.keys.set(keyRecord.hash, keyRecord);
    }
    /**
     * Query a shard for a key
     */
    async queryShard(keyHash, shardIndex) {
        // Get the shard
        const shard = this.shards.get(shardIndex);
        if (!shard) {
            throw new Error(`Shard ${shardIndex} not found`);
        }
        // Find nodes in the shard
        const nodes = Array.from(shard)
            .map(nodeId => this.nodes.get(nodeId))
            .filter((node) => node !== undefined);
        // Sort nodes by distance to the key hash
        nodes.sort((a, b) => {
            const distanceA = this.calculateDistance(keyHash, a.id);
            const distanceB = this.calculateDistance(keyHash, b.id);
            return distanceA - distanceB;
        });
        // Query the closest nodes
        const targetNodes = nodes.slice(0, this.replicationFactor);
        const responses = await Promise.all(targetNodes.map(node => this.queryNode(keyHash, node)));
        // Filter out null responses and check TTL
        const validResponses = responses
            .filter((response) => response !== null)
            .filter(response => {
            const age = Date.now() - response.timestamp;
            return age < response.ttl;
        });
        // If we have enough valid responses, return the most recent one
        if (validResponses.length >= this.replicationFactor / 2) {
            return validResponses.reduce((latest, current) => {
                return current.timestamp > latest.timestamp ? current : latest;
            });
        }
        return null;
    }
    /**
     * Query a node for a key
     */
    async queryNode(keyHash, node) {
        // In a real implementation, this would send a network request to the node
        // For this example, we'll just check the in-memory storage
        return node.keys?.get(keyHash) || null;
    }
    /**
     * Calculate the distance between two node IDs
     */
    calculateDistance(id1, id2) {
        // XOR the node IDs and count the number of leading zeros
        const xor = BigInt(`0x${id1}`) ^ BigInt(`0x${id2}`);
        let distance = 0;
        while (xor > 0n) {
            distance++;
            xor >>= 1n;
        }
        return distance;
    }
    /**
     * Generate a node ID
     */
    generateNodeId() {
        const randomBytes = crypto.getRandomValues(new Uint8Array(32));
        return Array.from(randomBytes)
            .map(byte => byte.toString(16).padStart(2, '0'))
            .join('');
    }
    /**
     * Add a node to the DHT
     */
    addNode(nodeId, address) {
        // Create a new node
        const node = {
            id: nodeId,
            address,
            keys: new Map()
        };
        // Add the node to the node map
        this.nodes.set(nodeId, node);
        // Add the node to a random shard
        const shardIndex = Math.floor(Math.random() * this.shardCount);
        const shard = this.shards.get(shardIndex);
        if (shard) {
            shard.add(nodeId);
        }
    }
    /**
     * Remove a node from the DHT
     */
    removeNode(nodeId) {
        // Remove the node from all shards
        for (const shard of this.shards.values()) {
            shard.delete(nodeId);
        }
        // Remove the node from the node map
        this.nodes.delete(nodeId);
    }
    /**
     * Get the local node ID
     */
    getLocalNodeId() {
        return this.localNodeId;
    }
    /**
     * Get the number of nodes in the DHT
     */
    getNodeCount() {
        return this.nodes.size;
    }
    /**
     * Get the number of keys in a shard
     */
    getShardKeyCount(shardIndex) {
        const shard = this.shards.get(shardIndex);
        if (!shard) {
            return 0;
        }
        let count = 0;
        for (const nodeId of shard) {
            const node = this.nodes.get(nodeId);
            if (node?.keys) {
                count += node.keys.size;
            }
        }
        return count;
    }
}
exports.DHTSharding = DHTSharding;
