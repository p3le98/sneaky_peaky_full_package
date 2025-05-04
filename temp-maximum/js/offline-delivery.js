/**
 * Offline Message Delivery System
 * 
 * This module implements a secure offline message delivery system using:
 * - IPFS/WebTorrent for distributed storage
 * - Encrypted message bundles with TTL metadata
 * - libp2p pubsub with 3-node replication
 * - Proof-of-Retrievability for storage nodes
 * - Zero-knowledge existence proofs for message verification
 * - IndexedDB for local caching
 * - Benaloh challenge-response protocol
 * - WASM SIMD optimizations
 */

// Import dependencies
import { initWasmModule } from './wasm/simd-optimizations.js';
import { IndexedDB } from './storage/indexeddb.js';
import { MessageBundle } from './crypto/message-bundle.js';
import { BenalohProtocol } from './crypto/benaloh-protocol.js';
import { ZeroKnowledgeProof } from './crypto/zero-knowledge-proof.js';
import { ProofOfRetrievability } from './crypto/proof-of-retrievability.js';
import { IPFSNode } from './network/ipfs-node.js';
import { WebTorrentNode } from './network/webtorrent-node.js';
import { PubSubManager } from './network/pubsub-manager.js';

// Constants
const REPLICATION_FACTOR = 3;
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
const CHALLENGE_INTERVAL = 60 * 60 * 1000; // 1 hour
const MAX_BUNDLE_SIZE = 1024 * 1024; // 1MB

// Network protocol ASCII diagram
/**
 * Network Protocol Flow:
 * 
 * +----------------+     +----------------+     +----------------+
 * |                |     |                |     |                |
 * |  Message       |     |  IPFS/WebTorrent|     |  Storage      |
 * |  Sender        +---->+  Network       +---->+  Nodes         |
 * |                |     |                |     |                |
 * +----------------+     +----------------+     +----------------+
 *        |                       |                       |
 *        |                       |                       |
 *        v                       v                       v
 * +----------------+     +----------------+     +----------------+
 * |                |     |                |     |                |
 * |  Encrypted     |     |  PubSub        |     |  PoR           |
 * |  Bundle        |     |  Distribution  |     |  Verification  |
 * |                |     |                |     |                |
 * +----------------+     +----------------+     +----------------+
 *        |                       |                       |
 *        |                       |                       |
 *        v                       v                       v
 * +----------------+     +----------------+     +----------------+
 * |                |     |                |     |                |
 * |  Local         |     |  ZK Proof      |     |  Benaloh       |
 * |  Cache         |     |  Generation    |     |  Protocol      |
 * |                |     |                |     |                |
 * +----------------+     +----------------+     +----------------+
 */

// System state
let systemState = {
  initialized: false,
  ipfsNode: null,
  webTorrentNode: null,
  pubSubManager: null,
  localCache: null,
  wasmModule: null,
  activeBundles: new Map(),
  storageNodes: new Set(),
  benchmarkData: {
    bundleCreation: [],
    networkLatency: [],
    proofGeneration: [],
    verificationTime: []
  }
};

/**
 * Initialize the offline message delivery system
 * @param {Object} config - Configuration options
 * @returns {Promise<boolean>} - Success status
 */
export async function initializeOfflineDelivery(config = {}) {
  if (systemState.initialized) {
    console.warn('Offline delivery system already initialized');
    return true;
  }

  try {
    // Initialize WASM module with SIMD optimizations
    systemState.wasmModule = await initWasmModule();
    
    // Initialize local cache
    systemState.localCache = new IndexedDB('offline-delivery-cache', 1, {
      stores: [
        { name: 'bundles', keyPath: 'id', indexes: ['ttl', 'size'] },
        { name: 'proofs', keyPath: 'bundleId', indexes: ['type', 'timestamp'] },
        { name: 'challenges', keyPath: 'id', indexes: ['status', 'expiry'] }
      ]
    });
    
    // Initialize IPFS node
    systemState.ipfsNode = new IPFSNode({
      repo: config.ipfsRepo || 'ipfs-repo',
      config: {
        Addresses: {
          Swarm: ['/dns4/wrtc-star.discovery.libp2p.io/tcp/443/wss/p2p-webrtc-star']
        },
        Bootstrap: [
          '/dns4/bootstrap-1.libp2p.io/tcp/443/wss/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
          '/dns4/bootstrap-2.libp2p.io/tcp/443/wss/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa'
        ]
      }
    });
    
    // Initialize WebTorrent node
    systemState.webTorrentNode = new WebTorrentNode({
      tracker: config.tracker || 'wss://tracker.openwebtorrent.com',
      announce: config.announce || ['wss://tracker.openwebtorrent.com']
    });
    
    // Initialize PubSub manager
    systemState.pubSubManager = new PubSubManager(systemState.ipfsNode, {
      replicationFactor: REPLICATION_FACTOR,
      topicPrefix: 'offline-delivery'
    });
    
    // Subscribe to relevant topics
    await systemState.pubSubManager.subscribe('bundles');
    await systemState.pubSubManager.subscribe('proofs');
    await systemState.pubSubManager.subscribe('challenges');
    
    // Set up event listeners
    setupEventListeners();
    
    // Start challenge-response protocol
    startChallengeResponseProtocol();
    
    systemState.initialized = true;
    console.log('Offline message delivery system initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize offline delivery system:', error);
    return false;
  }
}

/**
 * Set up event listeners for network events
 */
function setupEventListeners() {
  // IPFS node events
  systemState.ipfsNode.on('peer:discovery', handlePeerDiscovery);
  systemState.ipfsNode.on('peer:connect', handlePeerConnect);
  systemState.ipfsNode.on('peer:disconnect', handlePeerDisconnect);
  
  // WebTorrent node events
  systemState.webTorrentNode.on('torrent', handleTorrent);
  systemState.webTorrentNode.on('error', handleTorrentError);
  
  // PubSub events
  systemState.pubSubManager.on('message', handlePubSubMessage);
  systemState.pubSubManager.on('error', handlePubSubError);
}

/**
 * Handle peer discovery event
 * @param {Object} peer - Peer information
 */
function handlePeerDiscovery(peer) {
  console.log('Peer discovered:', peer.id);
  
  // Add to storage nodes if not already present
  if (!systemState.storageNodes.has(peer.id)) {
    systemState.storageNodes.add(peer.id);
    
    // Send challenge to verify storage capabilities
    sendStorageChallenge(peer.id);
  }
}

/**
 * Handle peer connect event
 * @param {Object} peer - Peer information
 */
function handlePeerConnect(peer) {
  console.log('Peer connected:', peer.id);
  
  // Exchange bundle information
  exchangeBundleInformation(peer.id);
}

/**
 * Handle peer disconnect event
 * @param {Object} peer - Peer information
 */
function handlePeerDisconnect(peer) {
  console.log('Peer disconnected:', peer.id);
  
  // Remove from storage nodes
  systemState.storageNodes.delete(peer.id);
  
  // Check replication factor and redistribute if needed
  checkReplicationFactor();
}

/**
 * Handle torrent event
 * @param {Object} torrent - Torrent information
 */
function handleTorrent(torrent) {
  console.log('Torrent added:', torrent.infoHash);
  
  // Process torrent files
  processTorrentFiles(torrent);
}

/**
 * Handle torrent error event
 * @param {Error} error - Error information
 */
function handleTorrentError(error) {
  console.error('Torrent error:', error);
  
  // Attempt to recover or redistribute
  handleTorrentFailure(error);
}

/**
 * Handle PubSub message event
 * @param {Object} message - Message information
 */
function handlePubSubMessage(message) {
  const { topic, data } = message;
  
  switch (topic) {
    case 'bundles':
      handleBundleMessage(data);
      break;
    case 'proofs':
      handleProofMessage(data);
      break;
    case 'challenges':
      handleChallengeMessage(data);
      break;
    default:
      console.warn('Unknown topic:', topic);
  }
}

/**
 * Handle PubSub error event
 * @param {Error} error - Error information
 */
function handlePubSubError(error) {
  console.error('PubSub error:', error);
  
  // Attempt to recover or reconnect
  handlePubSubFailure(error);
}

/**
 * Start the challenge-response protocol
 */
function startChallengeResponseProtocol() {
  // Create Benaloh protocol instance
  const benalohProtocol = new BenalohProtocol({
    challengeInterval: CHALLENGE_INTERVAL,
    onChallenge: handleChallenge,
    onResponse: handleResponse
  });
  
  // Start protocol
  benalohProtocol.start();
}

/**
 * Handle challenge from storage node
 * @param {Object} challenge - Challenge information
 */
function handleChallenge(challenge) {
  console.log('Received challenge:', challenge.id);
  
  // Store challenge in local cache
  systemState.localCache.add('challenges', {
    id: challenge.id,
    data: challenge.data,
    status: 'pending',
    expiry: Date.now() + CHALLENGE_INTERVAL
  });
  
  // Generate response
  const response = generateChallengeResponse(challenge);
  
  // Send response via PubSub
  systemState.pubSubManager.publish('challenges', {
    type: 'response',
    challengeId: challenge.id,
    response: response
  });
}

/**
 * Handle response to challenge
 * @param {Object} response - Response information
 */
function handleResponse(response) {
  console.log('Received response:', response.challengeId);
  
  // Update challenge status in local cache
  systemState.localCache.update('challenges', response.challengeId, {
    status: 'completed',
    response: response.response
  });
  
  // Verify response
  verifyChallengeResponse(response);
}

/**
 * Generate response to challenge
 * @param {Object} challenge - Challenge information
 * @returns {Object} - Response data
 */
function generateChallengeResponse(challenge) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Generate response using WASM module
  const response = systemState.wasmModule.generateResponse(challenge.data);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.proofGeneration.push({
    challengeId: challenge.id,
    time: endTime - startTime,
    timestamp: Date.now()
  });
  
  return response;
}

/**
 * Verify challenge response
 * @param {Object} response - Response information
 * @returns {boolean} - Verification result
 */
function verifyChallengeResponse(response) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Verify response using WASM module
  const result = systemState.wasmModule.verifyResponse(
    response.challengeId,
    response.response
  );
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.verificationTime.push({
    challengeId: response.challengeId,
    time: endTime - startTime,
    timestamp: Date.now()
  });
  
  return result;
}

/**
 * Send storage challenge to peer
 * @param {string} peerId - Peer ID
 */
function sendStorageChallenge(peerId) {
  // Generate challenge
  const challenge = {
    id: generateId(),
    type: 'storage',
    data: generateRandomData(32),
    timestamp: Date.now()
  };
  
  // Send challenge via PubSub
  systemState.pubSubManager.publish('challenges', {
    type: 'challenge',
    peerId: peerId,
    challenge: challenge
  });
}

/**
 * Exchange bundle information with peer
 * @param {string} peerId - Peer ID
 */
function exchangeBundleInformation(peerId) {
  // Get active bundles
  const bundles = Array.from(systemState.activeBundles.values());
  
  // Send bundle information via PubSub
  systemState.pubSubManager.publish('bundles', {
    type: 'info',
    peerId: peerId,
    bundles: bundles.map(bundle => ({
      id: bundle.id,
      size: bundle.size,
      ttl: bundle.ttl
    }))
  });
}

/**
 * Check replication factor and redistribute if needed
 */
function checkReplicationFactor() {
  // Get active bundles
  const bundles = Array.from(systemState.activeBundles.values());
  
  // Check each bundle
  bundles.forEach(bundle => {
    // Get storage nodes for bundle
    const storageNodes = getStorageNodesForBundle(bundle.id);
    
    // Check if replication factor is met
    if (storageNodes.length < REPLICATION_FACTOR) {
      // Redistribute bundle
      redistributeBundle(bundle, REPLICATION_FACTOR - storageNodes.length);
    }
  });
}

/**
 * Get storage nodes for bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Array<string>} - Storage node IDs
 */
function getStorageNodesForBundle(bundleId) {
  // Get proof from local cache
  const proof = systemState.localCache.get('proofs', bundleId);
  
  if (!proof) {
    return [];
  }
  
  return proof.storageNodes || [];
}

/**
 * Redistribute bundle to additional storage nodes
 * @param {Object} bundle - Bundle information
 * @param {number} count - Number of additional nodes needed
 */
function redistributeBundle(bundle, count) {
  // Get available storage nodes
  const availableNodes = Array.from(systemState.storageNodes)
    .filter(nodeId => !getStorageNodesForBundle(bundle.id).includes(nodeId));
  
  // Select nodes to redistribute to
  const selectedNodes = availableNodes.slice(0, count);
  
  // Redistribute to selected nodes
  selectedNodes.forEach(nodeId => {
    // Send bundle via PubSub
    systemState.pubSubManager.publish('bundles', {
      type: 'redistribute',
      bundleId: bundle.id,
      nodeId: nodeId
    });
  });
}

/**
 * Process torrent files
 * @param {Object} torrent - Torrent information
 */
function processTorrentFiles(torrent) {
  // Get files from torrent
  const files = torrent.files;
  
  // Process each file
  files.forEach(file => {
    // Check if file is a message bundle
    if (file.name.endsWith('.msgpack')) {
      // Read file data
      file.getBuffer((err, buffer) => {
        if (err) {
          console.error('Error reading file:', err);
          return;
        }
        
        // Process bundle
        processBundle(buffer);
      });
    }
  });
}

/**
 * Handle torrent failure
 * @param {Error} error - Error information
 */
function handleTorrentFailure(error) {
  console.error('Torrent failure:', error);
  
  // Attempt to recover
  recoverFromTorrentFailure(error);
}

/**
 * Recover from torrent failure
 * @param {Error} error - Error information
 */
function recoverFromTorrentFailure(error) {
  // Get failed torrent
  const failedTorrent = error.torrent;
  
  if (!failedTorrent) {
    return;
  }
  
  // Get bundle ID from torrent
  const bundleId = getBundleIdFromTorrent(failedTorrent);
  
  if (!bundleId) {
    return;
  }
  
  // Get bundle from local cache
  const bundle = systemState.localCache.get('bundles', bundleId);
  
  if (!bundle) {
    return;
  }
  
  // Redistribute bundle
  redistributeBundle(bundle, 1);
}

/**
 * Get bundle ID from torrent
 * @param {Object} torrent - Torrent information
 * @returns {string|null} - Bundle ID or null
 */
function getBundleIdFromTorrent(torrent) {
  // Check if torrent has bundle ID in metadata
  if (torrent.metadata && torrent.metadata.bundleId) {
    return torrent.metadata.bundleId;
  }
  
  // Check if torrent name contains bundle ID
  const match = torrent.name.match(/bundle-([a-f0-9]+)/);
  if (match && match[1]) {
    return match[1];
  }
  
  return null;
}

/**
 * Handle bundle message
 * @param {Object} data - Message data
 */
function handleBundleMessage(data) {
  const { type, bundleId, nodeId, bundles } = data;
  
  switch (type) {
    case 'info':
      // Received bundle information
      handleBundleInfo(bundles);
      break;
    case 'redistribute':
      // Received redistribution request
      handleBundleRedistribution(bundleId, nodeId);
      break;
    case 'request':
      // Received bundle request
      handleBundleRequest(bundleId, nodeId);
      break;
    default:
      console.warn('Unknown bundle message type:', type);
  }
}

/**
 * Handle bundle information
 * @param {Array<Object>} bundles - Bundle information
 */
function handleBundleInfo(bundles) {
  // Process each bundle
  bundles.forEach(bundle => {
    // Check if bundle is in local cache
    const cachedBundle = systemState.localCache.get('bundles', bundle.id);
    
    if (!cachedBundle) {
      // Request bundle
      requestBundle(bundle.id);
    } else if (cachedBundle.ttl < bundle.ttl) {
      // Update bundle TTL
      systemState.localCache.update('bundles', bundle.id, {
        ttl: bundle.ttl
      });
    }
  });
}

/**
 * Handle bundle redistribution
 * @param {string} bundleId - Bundle ID
 * @param {string} nodeId - Node ID
 */
function handleBundleRedistribution(bundleId, nodeId) {
  // Check if this node is the target
  if (nodeId === systemState.ipfsNode.id) {
    // Get bundle from local cache
    const bundle = systemState.localCache.get('bundles', bundleId);
    
    if (bundle) {
      // Send bundle via PubSub
      systemState.pubSubManager.publish('bundles', {
        type: 'response',
        bundleId: bundleId,
        bundle: bundle
      });
    }
  }
}

/**
 * Handle bundle request
 * @param {string} bundleId - Bundle ID
 * @param {string} nodeId - Node ID
 */
function handleBundleRequest(bundleId, nodeId) {
  // Check if this node is the target
  if (nodeId === systemState.ipfsNode.id) {
    // Get bundle from local cache
    const bundle = systemState.localCache.get('bundles', bundleId);
    
    if (bundle) {
      // Send bundle via PubSub
      systemState.pubSubManager.publish('bundles', {
        type: 'response',
        bundleId: bundleId,
        bundle: bundle
      });
    }
  }
}

/**
 * Request bundle from network
 * @param {string} bundleId - Bundle ID
 */
function requestBundle(bundleId) {
  // Send request via PubSub
  systemState.pubSubManager.publish('bundles', {
    type: 'request',
    bundleId: bundleId
  });
}

/**
 * Handle proof message
 * @param {Object} data - Message data
 */
function handleProofMessage(data) {
  const { type, bundleId, proof } = data;
  
  switch (type) {
    case 'por':
      // Received Proof-of-Retrievability
      handleProofOfRetrievability(bundleId, proof);
      break;
    case 'zkp':
      // Received Zero-Knowledge Proof
      handleZeroKnowledgeProof(bundleId, proof);
      break;
    default:
      console.warn('Unknown proof message type:', type);
  }
}

/**
 * Handle Proof-of-Retrievability
 * @param {string} bundleId - Bundle ID
 * @param {Object} proof - Proof data
 */
function handleProofOfRetrievability(bundleId, proof) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Verify proof
  const por = new ProofOfRetrievability();
  const result = por.verify(proof);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.verificationTime.push({
    bundleId: bundleId,
    proofType: 'por',
    time: endTime - startTime,
    timestamp: Date.now()
  });
  
  if (result) {
    // Update proof in local cache
    systemState.localCache.update('proofs', bundleId, {
      type: 'por',
      data: proof,
      timestamp: Date.now()
    });
  }
}

/**
 * Handle Zero-Knowledge Proof
 * @param {string} bundleId - Bundle ID
 * @param {Object} proof - Proof data
 */
function handleZeroKnowledgeProof(bundleId, proof) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Verify proof
  const zkp = new ZeroKnowledgeProof();
  const result = zkp.verify(proof);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.verificationTime.push({
    bundleId: bundleId,
    proofType: 'zkp',
    time: endTime - startTime,
    timestamp: Date.now()
  });
  
  if (result) {
    // Update proof in local cache
    systemState.localCache.update('proofs', bundleId, {
      type: 'zkp',
      data: proof,
      timestamp: Date.now()
    });
  }
}

/**
 * Handle challenge message
 * @param {Object} data - Message data
 */
function handleChallengeMessage(data) {
  const { type, challengeId, peerId, challenge, response } = data;
  
  switch (type) {
    case 'challenge':
      // Received challenge
      handleIncomingChallenge(challenge, peerId);
      break;
    case 'response':
      // Received response
      handleIncomingResponse(challengeId, response);
      break;
    default:
      console.warn('Unknown challenge message type:', type);
  }
}

/**
 * Handle incoming challenge
 * @param {Object} challenge - Challenge data
 * @param {string} peerId - Peer ID
 */
function handleIncomingChallenge(challenge, peerId) {
  // Store challenge in local cache
  systemState.localCache.add('challenges', {
    id: challenge.id,
    data: challenge.data,
    peerId: peerId,
    status: 'pending',
    expiry: Date.now() + CHALLENGE_INTERVAL
  });
  
  // Generate response
  const response = generateChallengeResponse(challenge);
  
  // Send response via PubSub
  systemState.pubSubManager.publish('challenges', {
    type: 'response',
    challengeId: challenge.id,
    peerId: peerId,
    response: response
  });
}

/**
 * Handle incoming response
 * @param {string} challengeId - Challenge ID
 * @param {Object} response - Response data
 */
function handleIncomingResponse(challengeId, response) {
  // Get challenge from local cache
  const challenge = systemState.localCache.get('challenges', challengeId);
  
  if (!challenge) {
    return;
  }
  
  // Update challenge status
  systemState.localCache.update('challenges', challengeId, {
    status: 'completed',
    response: response
  });
  
  // Verify response
  verifyChallengeResponse({
    challengeId: challengeId,
    response: response
  });
}

/**
 * Create a new message bundle
 * @param {Object} message - Message data
 * @param {number} ttl - Time-to-live in milliseconds
 * @returns {Promise<Object>} - Bundle information
 */
export async function createMessageBundle(message, ttl) {
  if (!systemState.initialized) {
    await initializeOfflineDelivery();
  }
  
  try {
    // Record start time for benchmarking
    const startTime = performance.now();
    
    // Create message bundle
    const bundle = new MessageBundle({
      message: message,
      ttl: ttl,
      maxSize: MAX_BUNDLE_SIZE
    });
    
    // Encrypt bundle
    const encryptedBundle = await bundle.encrypt();
    
    // Generate bundle ID
    const bundleId = generateId();
    
    // Store bundle in local cache
    await systemState.localCache.add('bundles', {
      id: bundleId,
      data: encryptedBundle,
      size: encryptedBundle.byteLength,
      ttl: Date.now() + ttl,
      timestamp: Date.now()
    });
    
    // Add to active bundles
    systemState.activeBundles.set(bundleId, {
      id: bundleId,
      size: encryptedBundle.byteLength,
      ttl: Date.now() + ttl
    });
    
    // Generate Proof-of-Retrievability
    const por = new ProofOfRetrievability();
    const porProof = await por.generate(encryptedBundle);
    
    // Store proof in local cache
    await systemState.localCache.add('proofs', {
      bundleId: bundleId,
      type: 'por',
      data: porProof,
      timestamp: Date.now()
    });
    
    // Generate Zero-Knowledge Proof
    const zkp = new ZeroKnowledgeProof();
    const zkpProof = await zkp.generate({
      bundleId: bundleId,
      size: encryptedBundle.byteLength,
      ttl: Date.now() + ttl
    });
    
    // Store proof in local cache
    await systemState.localCache.add('proofs', {
      bundleId: bundleId,
      type: 'zkp',
      data: zkpProof,
      timestamp: Date.now()
    });
    
    // Publish bundle to network
    await publishBundle(bundleId, encryptedBundle);
    
    // Record end time for benchmarking
    const endTime = performance.now();
    
    // Record benchmark data
    systemState.benchmarkData.bundleCreation.push({
      bundleId: bundleId,
      time: endTime - startTime,
      size: encryptedBundle.byteLength,
      timestamp: Date.now()
    });
    
    return {
      id: bundleId,
      size: encryptedBundle.byteLength,
      ttl: Date.now() + ttl
    };
  } catch (error) {
    console.error('Failed to create message bundle:', error);
    throw error;
  }
}

/**
 * Publish bundle to network
 * @param {string} bundleId - Bundle ID
 * @param {ArrayBuffer} bundle - Bundle data
 * @returns {Promise<void>}
 */
async function publishBundle(bundleId, bundle) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Publish bundle via PubSub
  await systemState.pubSubManager.publish('bundles', {
    type: 'new',
    bundleId: bundleId,
    bundle: bundle
  });
  
  // Create torrent for bundle
  const torrent = await systemState.webTorrentNode.createTorrent({
    name: `bundle-${bundleId}`,
    metadata: {
      bundleId: bundleId,
      ttl: systemState.activeBundles.get(bundleId).ttl
    },
    files: [{
      name: `${bundleId}.msgpack`,
      data: bundle
    }]
  });
  
  // Add torrent to WebTorrent node
  systemState.webTorrentNode.addTorrent(torrent);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.networkLatency.push({
    bundleId: bundleId,
    time: endTime - startTime,
    timestamp: Date.now()
  });
}

/**
 * Process bundle data
 * @param {ArrayBuffer} buffer - Bundle data
 * @returns {Promise<void>}
 */
async function processBundle(buffer) {
  try {
    // Decode bundle
    const bundle = await MessageBundle.decode(buffer);
    
    // Verify bundle
    const isValid = await bundle.verify();
    
    if (!isValid) {
      console.warn('Invalid bundle received');
      return;
    }
    
    // Generate bundle ID
    const bundleId = generateId();
    
    // Store bundle in local cache
    await systemState.localCache.add('bundles', {
      id: bundleId,
      data: buffer,
      size: buffer.byteLength,
      ttl: bundle.ttl,
      timestamp: Date.now()
    });
    
    // Add to active bundles
    systemState.activeBundles.set(bundleId, {
      id: bundleId,
      size: buffer.byteLength,
      ttl: bundle.ttl
    });
    
    // Generate Proof-of-Retrievability
    const por = new ProofOfRetrievability();
    const porProof = await por.generate(buffer);
    
    // Store proof in local cache
    await systemState.localCache.add('proofs', {
      bundleId: bundleId,
      type: 'por',
      data: porProof,
      timestamp: Date.now()
    });
    
    // Generate Zero-Knowledge Proof
    const zkp = new ZeroKnowledgeProof();
    const zkpProof = await zkp.generate({
      bundleId: bundleId,
      size: buffer.byteLength,
      ttl: bundle.ttl
    });
    
    // Store proof in local cache
    await systemState.localCache.add('proofs', {
      bundleId: bundleId,
      type: 'zkp',
      data: zkpProof,
      timestamp: Date.now()
    });
    
    // Publish proofs to network
    await systemState.pubSubManager.publish('proofs', {
      type: 'por',
      bundleId: bundleId,
      proof: porProof
    });
    
    await systemState.pubSubManager.publish('proofs', {
      type: 'zkp',
      bundleId: bundleId,
      proof: zkpProof
    });
  } catch (error) {
    console.error('Failed to process bundle:', error);
  }
}

/**
 * Retrieve a message bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<Object>} - Message data
 */
export async function retrieveMessageBundle(bundleId) {
  if (!systemState.initialized) {
    await initializeOfflineDelivery();
  }
  
  try {
    // Get bundle from local cache
    const bundle = await systemState.localCache.get('bundles', bundleId);
    
    if (!bundle) {
      // Request bundle from network
      requestBundle(bundleId);
      
      // Wait for bundle to be received
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Bundle retrieval timeout'));
        }, 30000);
        
        const checkBundle = setInterval(async () => {
          const retrievedBundle = await systemState.localCache.get('bundles', bundleId);
          
          if (retrievedBundle) {
            clearInterval(checkBundle);
            clearTimeout(timeout);
            
            // Decrypt bundle
            const messageBundle = new MessageBundle();
            const decryptedBundle = await messageBundle.decrypt(retrievedBundle.data);
            
            resolve(decryptedBundle.message);
          }
        }, 1000);
      });
    }
    
    // Check if bundle has expired
    if (bundle.ttl < Date.now()) {
      // Remove expired bundle
      await systemState.localCache.delete('bundles', bundleId);
      systemState.activeBundles.delete(bundleId);
      
      throw new Error('Bundle has expired');
    }
    
    // Decrypt bundle
    const messageBundle = new MessageBundle();
    const decryptedBundle = await messageBundle.decrypt(bundle.data);
    
    return decryptedBundle.message;
  } catch (error) {
    console.error('Failed to retrieve message bundle:', error);
    throw error;
  }
}

/**
 * Check if a message bundle exists
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<boolean>} - Existence status
 */
export async function checkBundleExists(bundleId) {
  if (!systemState.initialized) {
    await initializeOfflineDelivery();
  }
  
  try {
    // Get bundle from local cache
    const bundle = await systemState.localCache.get('bundles', bundleId);
    
    if (bundle) {
      // Check if bundle has expired
      if (bundle.ttl < Date.now()) {
        // Remove expired bundle
        await systemState.localCache.delete('bundles', bundleId);
        systemState.activeBundles.delete(bundleId);
        
        return false;
      }
      
      return true;
    }
    
    // Generate Zero-Knowledge Proof request
    const zkp = new ZeroKnowledgeProof();
    const proofRequest = await zkp.generateRequest(bundleId);
    
    // Send proof request via PubSub
    await systemState.pubSubManager.publish('proofs', {
      type: 'request',
      bundleId: bundleId,
      proofRequest: proofRequest
    });
    
    // Wait for proof response
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve(false);
      }, 10000);
      
      const checkProof = setInterval(async () => {
        const proof = await systemState.localCache.get('proofs', bundleId);
        
        if (proof && proof.type === 'zkp') {
          clearInterval(checkProof);
          clearTimeout(timeout);
          
          // Verify proof
          const isValid = await zkp.verify(proof.data);
          
          resolve(isValid);
        }
      }, 1000);
    });
  } catch (error) {
    console.error('Failed to check bundle existence:', error);
    return false;
  }
}

/**
 * Get benchmark data
 * @returns {Object} - Benchmark data
 */
export function getBenchmarkData() {
  return systemState.benchmarkData;
}

/**
 * Clean up resources
 */
export async function cleanup() {
  // Stop challenge-response protocol
  const benalohProtocol = new BenalohProtocol();
  benalohProtocol.stop();
  
  // Unsubscribe from PubSub topics
  await systemState.pubSubManager.unsubscribe('bundles');
  await systemState.pubSubManager.unsubscribe('proofs');
  await systemState.pubSubManager.unsubscribe('challenges');
  
  // Stop IPFS node
  await systemState.ipfsNode.stop();
  
  // Stop WebTorrent node
  await systemState.webTorrentNode.stop();
  
  // Close local cache
  await systemState.localCache.close();
  
  // Reset state
  systemState = {
    initialized: false,
    ipfsNode: null,
    webTorrentNode: null,
    pubSubManager: null,
    localCache: null,
    wasmModule: null,
    activeBundles: new Map(),
    storageNodes: new Set(),
    benchmarkData: {
      bundleCreation: [],
      networkLatency: [],
      proofGeneration: [],
      verificationTime: []
    }
  };
}

/**
 * Generate a unique ID
 * @returns {string} - Unique ID
 */
function generateId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate random data
 * @param {number} length - Data length
 * @returns {Uint8Array} - Random data
 */
function generateRandomData(length) {
  return crypto.getRandomValues(new Uint8Array(length));
} 