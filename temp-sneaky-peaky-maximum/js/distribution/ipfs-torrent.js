/**
 * IPFS/WebTorrent Distribution Module
 * 
 * This module handles distributed storage and delivery of message bundles:
 * - IPFS for content-addressed storage
 * - WebTorrent for efficient content delivery
 * - libp2p pubsub for message distribution
 * - 3-node replication for redundancy
 */

import { create } from 'ipfs-http-client';
import WebTorrent from 'webtorrent';
import { createLibp2p } from 'libp2p';
import { noise } from '@chainsafe/libp2p-noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { createMessageBundle, retrieveMessageBundle } from '../crypto/message-bundle.js';

// Constants
const REPLICATION_FACTOR = 3;
const MESSAGE_TIMEOUT = 30000; // 30 seconds
const PEER_DISCOVERY_INTERVAL = 60000; // 1 minute
const TOPIC_PREFIX = 'sneaky-peaky/';

/**
 * Network Protocol Flow:
 * 
 * Publisher                    Network                    Subscriber
 *     |                           |                           |
 *     |--- Create Bundle -------->|                           |
 *     |                           |                           |
 *     |                           |--- Publish Bundle -------->|
 *     |                           |                           |
 *     |                           |<-- Request Bundle ---------|
 *     |                           |                           |
 *     |                           |--- Send Bundle ----------->|
 *     |                           |                           |
 *     |                           |<-- Acknowledge ------------|
 *     |                           |                           |
 */

// System state
let systemState = {
  initialized: false,
  ipfs: null,
  torrent: null,
  libp2p: null,
  activeBundles: new Map(),
  pendingMessages: new Map(),
  benchmarkData: {
    publishTime: [],
    subscribeTime: [],
    replicationTime: [],
    deliveryTime: []
  }
};

/**
 * Initialize the distribution system
 * @param {Object} config - Configuration options
 * @returns {Promise<boolean>} - Success status
 */
export async function initializeDistribution(config = {}) {
  if (systemState.initialized) {
    console.warn('Distribution system already initialized');
    return true;
  }

  try {
    // Initialize IPFS client
    systemState.ipfs = create(config.ipfs || {
      host: 'ipfs.infura.io',
      port: 5001,
      protocol: 'https'
    });

    // Initialize WebTorrent client
    systemState.torrent = new WebTorrent();

    // Initialize libp2p node
    systemState.libp2p = await createLibp2p({
      addresses: {
        listen: ['/ip4/0.0.0.0/tcp/0']
      },
      modules: {
        transport: [noise, mplex],
        peerDiscovery: [bootstrap],
        pubsub: gossipsub
      }
    });

    // Set up event listeners
    setupEventListeners();

    // Start peer discovery
    startPeerDiscovery();

    systemState.initialized = true;
    console.log('Distribution system initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize distribution system:', error);
    return false;
  }
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // IPFS events
  systemState.ipfs.on('error', handleError);
  systemState.ipfs.on('ready', handleReady);

  // WebTorrent events
  systemState.torrent.on('error', handleError);
  systemState.torrent.on('noPeers', handleNoPeers);

  // libp2p events
  systemState.libp2p.addEventListener('peer:discovery', handlePeerDiscovery);
  systemState.libp2p.addEventListener('peer:connect', handlePeerConnect);
  systemState.libp2p.addEventListener('peer:disconnect', handlePeerDisconnect);
}

/**
 * Start peer discovery
 */
function startPeerDiscovery() {
  setInterval(async () => {
    try {
      // Get connected peers
      const peers = await systemState.libp2p.peerStore.all();
      
      // Discover new peers
      for (const peer of peers) {
        const multiaddr = peer.multiaddrs[0];
        if (multiaddr) {
          await systemState.libp2p.dial(multiaddr);
        }
      }
    } catch (error) {
      console.error('Peer discovery error:', error);
    }
  }, PEER_DISCOVERY_INTERVAL);
}

/**
 * Publish a message bundle
 * @param {Object} bundle - Message bundle
 * @returns {Promise<string>} - Bundle ID
 */
export async function publishBundle(bundle) {
  if (!systemState.initialized) {
    await initializeDistribution();
  }

  try {
    // Record start time for benchmarking
    const startTime = performance.now();

    // Create bundle ID
    const bundleId = `${TOPIC_PREFIX}${bundle.id}`;

    // Add to IPFS
    const result = await systemState.ipfs.add(bundle.data);
    const ipfsHash = result.cid.toString();

    // Create torrent
    const torrent = await createTorrent(bundle.data, bundleId);

    // Publish to libp2p pubsub
    await publishToPubSub(bundleId, {
      ipfsHash,
      torrentHash: torrent.infoHash,
      metadata: bundle.metadata
    });

    // Record end time for benchmarking
    const endTime = performance.now();

    // Record benchmark data
    systemState.benchmarkData.publishTime.push({
      bundleId,
      time: endTime - startTime,
      size: bundle.data.byteLength,
      timestamp: Date.now()
    });

    return bundleId;
  } catch (error) {
    console.error('Failed to publish bundle:', error);
    throw error;
  }
}

/**
 * Create a torrent
 * @param {Uint8Array} data - Bundle data
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<Object>} - Torrent info
 */
async function createTorrent(data, bundleId) {
  return new Promise((resolve, reject) => {
    systemState.torrent.seed(data, {
      name: bundleId,
      announce: [
        'wss://tracker.openwebtorrent.com',
        'wss://tracker.btorrent.xyz'
      ]
    }, (torrent) => {
      resolve(torrent);
    });
  });
}

/**
 * Publish to libp2p pubsub
 * @param {string} topic - Topic
 * @param {Object} data - Data to publish
 */
async function publishToPubSub(topic, data) {
  // Subscribe to topic
  await systemState.libp2p.pubsub.subscribe(topic);

  // Publish data
  await systemState.libp2p.pubsub.publish(topic, new TextEncoder().encode(JSON.stringify(data)));

  // Set up replication
  await setupReplication(topic, data);
}

/**
 * Set up bundle replication
 * @param {string} topic - Topic
 * @param {Object} data - Bundle data
 */
async function setupReplication(topic, data) {
  // Record start time for benchmarking
  const startTime = performance.now();

  // Get connected peers
  const peers = await systemState.libp2p.peerStore.all();

  // Select peers for replication
  const replicationPeers = peers
    .sort(() => Math.random() - 0.5)
    .slice(0, REPLICATION_FACTOR);

  // Replicate to selected peers
  for (const peer of replicationPeers) {
    try {
      await systemState.libp2p.dial(peer.multiaddrs[0]);
      await systemState.libp2p.pubsub.publish(topic, new TextEncoder().encode(JSON.stringify(data)));
    } catch (error) {
      console.error(`Failed to replicate to peer ${peer.id}:`, error);
    }
  }

  // Record end time for benchmarking
  const endTime = performance.now();

  // Record benchmark data
  systemState.benchmarkData.replicationTime.push({
    topic,
    time: endTime - startTime,
    peers: replicationPeers.length,
    timestamp: Date.now()
  });
}

/**
 * Subscribe to a bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<Object>} - Retrieved bundle
 */
export async function subscribeToBundle(bundleId) {
  if (!systemState.initialized) {
    await initializeDistribution();
  }

  try {
    // Record start time for benchmarking
    const startTime = performance.now();

    // Create topic
    const topic = `${TOPIC_PREFIX}${bundleId}`;

    // Subscribe to topic
    await systemState.libp2p.pubsub.subscribe(topic);

    // Set up message handler
    systemState.libp2p.pubsub.addEventListener('message', async (event) => {
      if (event.detail.topic === topic) {
        await handlePubSubMessage(event.detail);
      }
    });

    // Request bundle
    await requestBundle(topic);

    // Wait for bundle
    const bundle = await waitForBundle(bundleId);

    // Record end time for benchmarking
    const endTime = performance.now();

    // Record benchmark data
    systemState.benchmarkData.subscribeTime.push({
      bundleId,
      time: endTime - startTime,
      timestamp: Date.now()
    });

    return bundle;
  } catch (error) {
    console.error(`Failed to subscribe to bundle ${bundleId}:`, error);
    throw error;
  }
}

/**
 * Request a bundle
 * @param {string} topic - Topic
 */
async function requestBundle(topic) {
  // Create request message
  const request = {
    type: 'request',
    timestamp: Date.now()
  };

  // Publish request
  await systemState.libp2p.pubsub.publish(topic, new TextEncoder().encode(JSON.stringify(request)));
}

/**
 * Wait for bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<Object>} - Retrieved bundle
 */
function waitForBundle(bundleId) {
  return new Promise((resolve, reject) => {
    // Set up timeout
    const timeout = setTimeout(() => {
      reject(new Error(`Timeout waiting for bundle ${bundleId}`));
    }, MESSAGE_TIMEOUT);

    // Set up message handler
    const handler = async (event) => {
      if (event.detail.topic === `${TOPIC_PREFIX}${bundleId}`) {
        try {
          const bundle = await handlePubSubMessage(event.detail);
          clearTimeout(timeout);
          systemState.libp2p.pubsub.removeEventListener('message', handler);
          resolve(bundle);
        } catch (error) {
          clearTimeout(timeout);
          systemState.libp2p.pubsub.removeEventListener('message', handler);
          reject(error);
        }
      }
    };

    systemState.libp2p.pubsub.addEventListener('message', handler);
  });
}

/**
 * Handle pubsub message
 * @param {Object} event - Message event
 * @returns {Promise<Object>} - Processed bundle
 */
async function handlePubSubMessage(event) {
  try {
    // Parse message
    const message = JSON.parse(new TextDecoder().decode(event.data));

    // Handle request
    if (message.type === 'request') {
      await handleBundleRequest(event.topic);
      return null;
    }

    // Handle bundle data
    if (message.ipfsHash && message.torrentHash) {
      return await handleBundleData(message);
    }

    return null;
  } catch (error) {
    console.error('Failed to handle pubsub message:', error);
    throw error;
  }
}

/**
 * Handle bundle request
 * @param {string} topic - Topic
 */
async function handleBundleRequest(topic) {
  // Get bundle ID from topic
  const bundleId = topic.replace(TOPIC_PREFIX, '');

  // Get bundle from local cache
  const bundle = await retrieveMessageBundle(bundleId);
  if (!bundle) {
    return;
  }

  // Create response message
  const response = {
    type: 'response',
    bundle,
    timestamp: Date.now()
  };

  // Publish response
  await systemState.libp2p.pubsub.publish(topic, new TextEncoder().encode(JSON.stringify(response)));
}

/**
 * Handle bundle data
 * @param {Object} message - Bundle message
 * @returns {Promise<Object>} - Retrieved bundle
 */
async function handleBundleData(message) {
  // Record start time for benchmarking
  const startTime = performance.now();

  try {
    // Get bundle from IPFS
    const ipfsData = await systemState.ipfs.cat(message.ipfsHash);
    const bundle = await retrieveMessageBundle(ipfsData);

    // Record end time for benchmarking
    const endTime = performance.now();

    // Record benchmark data
    systemState.benchmarkData.deliveryTime.push({
      ipfsHash: message.ipfsHash,
      time: endTime - startTime,
      size: ipfsData.byteLength,
      timestamp: Date.now()
    });

    return bundle;
  } catch (error) {
    console.error('Failed to handle bundle data:', error);
    throw error;
  }
}

/**
 * Handle error
 * @param {Error} error - Error
 */
function handleError(error) {
  console.error('Distribution system error:', error);
}

/**
 * Handle ready
 */
function handleReady() {
  console.log('IPFS node ready');
}

/**
 * Handle no peers
 */
function handleNoPeers() {
  console.warn('No peers available');
}

/**
 * Handle peer discovery
 * @param {Object} event - Discovery event
 */
function handlePeerDiscovery(event) {
  console.log('Peer discovered:', event.detail.id);
}

/**
 * Handle peer connect
 * @param {Object} event - Connect event
 */
function handlePeerConnect(event) {
  console.log('Peer connected:', event.detail.id);
}

/**
 * Handle peer disconnect
 * @param {Object} event - Disconnect event
 */
function handlePeerDisconnect(event) {
  console.log('Peer disconnected:', event.detail.id);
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
  // Close IPFS client
  if (systemState.ipfs) {
    await systemState.ipfs.stop();
  }

  // Close WebTorrent client
  if (systemState.torrent) {
    systemState.torrent.destroy();
  }

  // Close libp2p node
  if (systemState.libp2p) {
    await systemState.libp2p.stop();
  }

  // Reset state
  systemState = {
    initialized: false,
    ipfs: null,
    torrent: null,
    libp2p: null,
    activeBundles: new Map(),
    pendingMessages: new Map(),
    benchmarkData: {
      publishTime: [],
      subscribeTime: [],
      replicationTime: [],
      deliveryTime: []
    }
  };
} 