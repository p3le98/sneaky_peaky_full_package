"use strict";
/**
 * Libp2p Transport Implementation
 *
 * This module implements the P2PTransport interface using libp2p as the underlying
 * networking stack. It provides peer discovery, connection management, and message
 * exchange capabilities through libp2p's pubsub and direct messaging features.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Libp2pTransport = exports.SessionError = exports.MessageError = exports.ConnectionError = exports.TransportError = void 0;
const libp2p_1 = require("libp2p");
const tcp_1 = require("@libp2p/tcp");
const noise_1 = require("@libp2p/noise");
const mplex_1 = require("@libp2p/mplex");
const bootstrap_1 = require("@libp2p/bootstrap");
const kad_dht_1 = require("@libp2p/kad-dht");
const multiaddr_1 = require("@multiformats/multiaddr");
const events_1 = require("events");
const p2p_transport_1 = require("./p2p-transport");
/**
 * Custom error types for transport errors
 */
class TransportError extends Error {
    constructor(message, code, peerId) {
        super(message);
        this.code = code;
        this.peerId = peerId;
        this.name = 'TransportError';
    }
}
exports.TransportError = TransportError;
class ConnectionError extends TransportError {
    constructor(message, peerId) {
        super(message, 'CONNECTION_ERROR', peerId);
        this.name = 'ConnectionError';
    }
}
exports.ConnectionError = ConnectionError;
class MessageError extends TransportError {
    constructor(message, peerId) {
        super(message, 'MESSAGE_ERROR', peerId);
        this.name = 'MessageError';
    }
}
exports.MessageError = MessageError;
class SessionError extends TransportError {
    constructor(message, peerId) {
        super(message, 'SESSION_ERROR', peerId);
        this.name = 'SessionError';
    }
}
exports.SessionError = SessionError;
/**
 * Libp2p Transport implementation
 */
class Libp2pTransport extends events_1.EventEmitter {
    constructor() {
        super();
        this.node = null;
        this.config = null;
        this.peers = new Map();
        this.messageHandlers = new Map();
        this.sequenceCounter = 0;
        this.started = false;
        this.messageQueue = new Map();
        this.MAX_QUEUE_SIZE = 1000;
        this.sessionStates = new Map();
        this.SESSION_STATE_KEY = 'libp2p-session-states';
        this.KEY_ROTATION_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
        this.MAX_MESSAGES_BEFORE_ROTATION = 1000;
        this.MAX_RETRY_ATTEMPTS = 3;
        this.RETRY_DELAY = 1000; // 1 second
        this.ERROR_RECOVERY_TIMEOUT = 5000; // 5 seconds
        this.loadSessionStates().catch(error => {
            console.error('Failed to load session states:', error);
        });
    }
    /**
     * Load session states from storage
     */
    async loadSessionStates() {
        try {
            const storedStates = localStorage.getItem(this.SESSION_STATE_KEY);
            if (storedStates) {
                const states = JSON.parse(storedStates);
                for (const [peerId, state] of Object.entries(states)) {
                    this.sessionStates.set(peerId, state);
                    // Restore peer info
                    this.peers.set(peerId, {
                        id: state.peerId,
                        address: state.address,
                        connected: state.connected,
                        lastSeen: state.lastSeen
                    });
                }
            }
        }
        catch (error) {
            console.error('Failed to load session states:', error);
        }
    }
    /**
     * Save session states to storage
     */
    async saveSessionStates() {
        try {
            const states = {};
            for (const [peerId, state] of this.sessionStates.entries()) {
                states[peerId] = state;
            }
            localStorage.setItem(this.SESSION_STATE_KEY, JSON.stringify(states));
        }
        catch (error) {
            console.error('Failed to save session states:', error);
        }
    }
    /**
     * Update session state
     */
    updateSessionState(peerId, updates) {
        const currentState = this.sessionStates.get(peerId) || {
            peerId,
            address: '',
            connected: false,
            lastSeen: Date.now(),
            sequenceNumber: 0,
            messageQueue: [],
            protocolVersion: '1.0',
            quantumResistant: false,
            lastKeyRotation: Date.now(),
            messageCount: 0
        };
        const newState = { ...currentState, ...updates };
        this.sessionStates.set(peerId, newState);
        this.saveSessionStates().catch(error => {
            console.error('Failed to save session state:', error);
        });
    }
    /**
     * Check if session needs key rotation
     */
    checkSessionRotation(peerId) {
        const state = this.sessionStates.get(peerId);
        if (!state)
            return false;
        const now = Date.now();
        const timeSinceLastRotation = now - state.lastKeyRotation;
        return timeSinceLastRotation >= this.KEY_ROTATION_INTERVAL ||
            state.messageCount >= this.MAX_MESSAGES_BEFORE_ROTATION;
    }
    /**
     * Initialize the transport
     * @param config Transport configuration
     */
    async initialize(config) {
        if (this.node) {
            throw new Error('Transport already initialized');
        }
        this.config = config;
        // Create libp2p node
        this.node = await (0, libp2p_1.createLibp2p)({
            addresses: {
                listen: config.listenAddrs,
                announce: config.announceAddrs
            },
            transports: [(0, tcp_1.tcp)()],
            connectionEncryption: [(0, noise_1.noise)()],
            streamMuxers: [(0, mplex_1.mplex)()],
            peerDiscovery: [
                (0, bootstrap_1.bootstrap)({
                    list: config.bootstrapNodes || []
                })
            ],
            services: {
                dht: config.dhtServerMode ? () => (0, kad_dht_1.kadDHT)({
                    clientMode: false
                }) : undefined,
                relay: config.relay ? () => ({
                    enabled: config.relay.enabled,
                    hop: config.relay.hop
                }) : undefined,
                pubsub: () => ({
                    enabled: true
                })
            }
        });
        // Set up event listeners
        this.setupEventListeners();
        // Restore sessions for known peers
        for (const [peerId, state] of this.sessionStates.entries()) {
            if (state.connected) {
                try {
                    await this.connect(state.address);
                }
                catch (error) {
                    console.error(`Failed to restore connection to ${peerId}:`, error);
                    this.updateSessionState(peerId, { connected: false });
                }
            }
        }
    }
    /**
     * Start the transport
     */
    async start() {
        if (!this.node) {
            throw new Error('Transport not initialized');
        }
        if (this.started) {
            return;
        }
        try {
            await this.node.start();
            this.started = true;
            console.log('Libp2p transport started');
            console.log('Listening on:', this.node.getMultiaddrs());
        }
        catch (error) {
            console.error('Failed to start libp2p transport:', error);
            throw error;
        }
    }
    /**
     * Stop the transport
     */
    async stop() {
        if (!this.node || !this.started) {
            return;
        }
        try {
            await this.node.stop();
            this.started = false;
            this.peers.clear();
            this.messageHandlers.clear();
            console.log('Libp2p transport stopped');
        }
        catch (error) {
            console.error('Failed to stop libp2p transport:', error);
            throw error;
        }
    }
    /**
     * Retry a failed operation with exponential backoff
     */
    async retryOperation(operation, peerId, errorMessage) {
        let lastError;
        for (let attempt = 1; attempt <= this.MAX_RETRY_ATTEMPTS; attempt++) {
            try {
                return await operation();
            }
            catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));
                console.warn(`Attempt ${attempt} failed for peer ${peerId}: ${errorMessage}`, lastError);
                if (attempt < this.MAX_RETRY_ATTEMPTS) {
                    const delay = this.RETRY_DELAY * Math.pow(2, attempt - 1);
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }
        throw new TransportError(`${errorMessage} after ${this.MAX_RETRY_ATTEMPTS} attempts`, 'RETRY_FAILED', peerId);
    }
    /**
     * Handle transport errors with recovery
     */
    async handleError(error, peerId) {
        const transportError = error instanceof TransportError ? error : new TransportError(error.message, 'UNKNOWN_ERROR', peerId);
        this.emit(p2p_transport_1.TransportEvent.ERROR, {
            error: transportError,
            peerId,
            timestamp: Date.now()
        });
        // Attempt recovery for specific error types
        if (peerId) {
            if (error instanceof ConnectionError) {
                await this.handleConnectionError(peerId);
            }
            else if (error instanceof SessionError) {
                await this.handleSessionError(peerId);
            }
            else if (error instanceof MessageError) {
                await this.handleMessageError(peerId);
            }
        }
    }
    /**
     * Handle connection errors
     */
    async handleConnectionError(peerId) {
        try {
            const peer = this.peers.get(peerId);
            if (!peer)
                return;
            // Attempt to reconnect
            await this.retryOperation(async () => {
                await this.disconnect(peerId);
                await new Promise(resolve => setTimeout(resolve, this.ERROR_RECOVERY_TIMEOUT));
                await this.connect(peer.address);
            }, peerId, 'Connection recovery failed');
        }
        catch (error) {
            console.error(`Failed to recover connection for peer ${peerId}:`, error);
            this.emit('connection:recovery_failed', peerId);
        }
    }
    /**
     * Handle session errors
     */
    async handleSessionError(peerId) {
        try {
            // Attempt to recover session state
            const recovered = await this.retryOperation(async () => this.recoverSession(peerId), peerId, 'Session recovery failed');
            if (!recovered) {
                throw new SessionError('Session recovery failed', peerId);
            }
        }
        catch (error) {
            console.error(`Failed to recover session for peer ${peerId}:`, error);
            this.emit('session:recovery_failed', peerId);
        }
    }
    /**
     * Handle message errors
     */
    async handleMessageError(peerId) {
        try {
            // Verify message queue consistency
            const queue = this.messageQueue.get(peerId);
            if (queue) {
                // Attempt to resend failed messages
                await this.retryOperation(async () => this.processQueuedMessages(peerId), peerId, 'Message queue processing failed');
            }
        }
        catch (error) {
            console.error(`Failed to recover message queue for peer ${peerId}:`, error);
            this.emit('message:recovery_failed', peerId);
        }
    }
    /**
     * Connect to a peer
     * @param address Peer's multiaddress
     */
    async connect(address) {
        if (!this.node || !this.started) {
            throw new ConnectionError('Transport not started');
        }
        let peerId;
        try {
            const ma = (0, multiaddr_1.multiaddr)(address);
            const extractedPeerId = ma.getPeerId();
            peerId = extractedPeerId || undefined;
            if (!peerId) {
                throw new ConnectionError('Invalid multiaddress: missing peer ID');
            }
            // Connect to the peer with retry
            await this.retryOperation(async () => this.node.dial(ma), peerId, 'Connection failed');
            // Create peer info
            const peer = {
                id: peerId,
                address: address,
                connected: true,
                lastSeen: Date.now()
            };
            // Store peer info
            this.peers.set(peerId, peer);
            return peer;
        }
        catch (error) {
            const transportError = error instanceof Error ? error : new Error(String(error));
            await this.handleError(transportError, peerId);
            throw transportError;
        }
    }
    /**
     * Disconnect from a peer
     * @param peerId Peer's ID
     */
    async disconnect(peerId) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        try {
            const peer = this.peers.get(peerId);
            if (!peer) {
                return;
            }
            // Close connection
            await this.node.hangUp((0, multiaddr_1.multiaddr)(peer.address));
            // Remove peer
            this.peers.delete(peerId);
        }
        catch (error) {
            console.error('Failed to disconnect from peer:', error);
            throw error;
        }
    }
    /**
     * Send a message to a peer
     * @param peerId Recipient's peer ID
     * @param message Message to send
     */
    async sendMessage(peerId, message) {
        if (!this.node) {
            throw new MessageError('Transport not initialized', peerId);
        }
        try {
            // Add sequence number if not present
            if (!message.sequenceNumber) {
                message.sequenceNumber = this.sequenceCounter++;
            }
            // Serialize message
            const serialized = JSON.stringify(message);
            // Send message with retry
            await this.retryOperation(async () => {
                const pubsub = this.node.services.pubsub;
                await pubsub.publish(peerId, new TextEncoder().encode(serialized));
            }, peerId, 'Message sending failed');
            // Update session state
            this.updateSessionState(peerId, {
                sequenceNumber: message.sequenceNumber,
                messageCount: (this.sessionStates.get(peerId)?.messageCount || 0) + 1
            });
            // Emit message sent event
            this.emit(p2p_transport_1.TransportEvent.MESSAGE_SENT, {
                peerId,
                messageId: message.id
            });
        }
        catch (error) {
            const transportError = error instanceof Error ? error : new Error(String(error));
            await this.handleError(transportError, peerId);
            throw transportError;
        }
    }
    /**
     * Queue a message for offline delivery
     * @param peerId Recipient's peer ID
     * @param message Message to queue
     */
    queueMessage(peerId, message) {
        let queue = this.messageQueue.get(peerId);
        if (!queue) {
            queue = [];
            this.messageQueue.set(peerId, queue);
        }
        // Add message to queue
        queue.push(message);
        // Trim queue if it exceeds max size
        if (queue.length > this.MAX_QUEUE_SIZE) {
            queue.shift(); // Remove oldest message
        }
    }
    /**
     * Process queued messages for a peer
     * @param peerId Peer's ID
     */
    async processQueuedMessages(peerId) {
        const queue = this.messageQueue.get(peerId);
        if (!queue || queue.length === 0) {
            return;
        }
        // Process messages in order
        for (const message of queue) {
            try {
                await this.sendMessage(peerId, message);
            }
            catch (error) {
                console.error(`Failed to send queued message to ${peerId}:`, error);
                // Keep message in queue for retry
                continue;
            }
        }
        // Clear queue after successful processing
        this.messageQueue.delete(peerId);
    }
    /**
     * Broadcast a message to all connected peers
     * @param message Message to broadcast
     */
    async broadcast(message) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        try {
            // Add sequence number if not present
            if (!message.sequenceNumber) {
                message.sequenceNumber = ++this.sequenceCounter;
            }
            // Serialize message
            const data = new TextEncoder().encode(JSON.stringify(message));
            // Broadcast through pubsub
            const pubsub = this.node.services.pubsub;
            await pubsub.publish('/broadcast', data);
        }
        catch (error) {
            console.error('Failed to broadcast message:', error);
            throw error;
        }
    }
    /**
     * Get information about a connected peer
     * @param peerId Peer's ID
     */
    getPeer(peerId) {
        return this.peers.get(peerId);
    }
    /**
     * Get all connected peers
     */
    getPeers() {
        return Array.from(this.peers.values());
    }
    /**
     * Subscribe to a topic
     * @param topic Topic to subscribe to
     * @param handler Message handler
     */
    subscribe(topic, handler) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        // Get or create handler set for topic
        let handlers = this.messageHandlers.get(topic);
        if (!handlers) {
            handlers = new Set();
            this.messageHandlers.set(topic, handlers);
            // Subscribe to topic
            const pubsub = this.node.services.pubsub;
            pubsub.subscribe(topic);
        }
        // Add handler
        handlers.add(handler);
    }
    /**
     * Unsubscribe from a topic
     * @param topic Topic to unsubscribe from
     */
    unsubscribe(topic) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        // Remove handlers
        this.messageHandlers.delete(topic);
        // Unsubscribe from topic
        const pubsub = this.node.services.pubsub;
        pubsub.unsubscribe(topic);
    }
    /**
     * Send a control message to a peer
     * @param peerId Recipient's peer ID
     * @param message Control message to send
     */
    async sendControlMessage(peerId, message) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        try {
            const topic = `control:${peerId}`;
            const data = new TextEncoder().encode(JSON.stringify(message));
            const pubsub = this.node.services.pubsub;
            await pubsub.publish(topic, data);
        }
        catch (error) {
            console.error('Failed to send control message:', error);
            throw error;
        }
    }
    /**
     * Set handler for offline bundle requests
     * @param handler Handler function
     */
    setOfflineBundleRequestHandler(handler) {
        this.offlineBundleRequestHandler = handler;
    }
    /**
     * Request offline messages from a peer
     * @param peerId Peer's ID
     */
    async requestOfflineMessagesFromPeer(peerId) {
        if (!this.node || !this.started) {
            throw new Error('Transport not started');
        }
        try {
            const request = {
                type: 'offline-request',
                requester: this.node.peerId.toString()
            };
            await this.sendControlMessage(peerId, request);
        }
        catch (error) {
            console.error('Failed to request offline messages:', error);
            throw error;
        }
    }
    /**
     * Handle incoming offline message bundle
     * @param bundle Message bundle
     * @param from Sender's peer ID
     */
    async handleIncomingOfflineMessageBundle(bundle, from) {
        // This is a placeholder that should be implemented by the consumer
        console.log('Received offline message bundle from', from);
    }
    /**
     * Verify session state consistency
     */
    async verifySessionState(peerId) {
        const state = this.sessionStates.get(peerId);
        if (!state)
            return false;
        try {
            // Verify sequence number consistency
            const lastMessage = await this.getLastMessage(peerId);
            if (lastMessage && lastMessage.sequenceNumber !== state.sequenceNumber) {
                console.warn(`Sequence number mismatch for peer ${peerId}`);
                return false;
            }
            // Verify message queue consistency
            const queueLength = this.messageQueue.get(peerId)?.length || 0;
            if (queueLength !== state.messageQueue.length) {
                console.warn(`Message queue length mismatch for peer ${peerId}`);
                return false;
            }
            return true;
        }
        catch (error) {
            console.error(`Failed to verify session state for peer ${peerId}:`, error);
            return false;
        }
    }
    /**
     * Get the last message sent to a peer
     */
    async getLastMessage(peerId) {
        const queue = this.messageQueue.get(peerId);
        if (!queue || queue.length === 0)
            return null;
        return queue[queue.length - 1];
    }
    /**
     * Recover session state
     */
    async recoverSession(peerId) {
        try {
            // Verify current state
            const isConsistent = await this.verifySessionState(peerId);
            if (!isConsistent) {
                console.warn(`Session state inconsistent for peer ${peerId}, attempting recovery`);
                // Request session state from peer
                await this.requestSessionState(peerId);
                // Wait for state synchronization
                await new Promise(resolve => setTimeout(resolve, 1000));
                // Verify again after recovery attempt
                return await this.verifySessionState(peerId);
            }
            return true;
        }
        catch (error) {
            console.error(`Failed to recover session for peer ${peerId}:`, error);
            return false;
        }
    }
    /**
     * Request session state from peer
     */
    async requestSessionState(peerId) {
        const message = {
            type: 'control',
            content: {
                action: 'request_session_state',
                timestamp: Date.now()
            },
            from: this.node?.peerId.toString() || '',
            to: peerId,
            timestamp: Date.now(),
            id: crypto.randomUUID()
        };
        await this.sendMessage(peerId, message);
    }
    /**
     * Handle session state request
     */
    async handleSessionStateRequest(peerId) {
        const state = this.sessionStates.get(peerId);
        if (!state)
            return;
        const message = {
            type: 'control',
            content: {
                action: 'session_state',
                state: {
                    sequenceNumber: state.sequenceNumber,
                    messageQueueLength: state.messageQueue.length,
                    protocolVersion: state.protocolVersion,
                    quantumResistant: state.quantumResistant,
                    lastKeyRotation: state.lastKeyRotation,
                    messageCount: state.messageCount
                }
            },
            from: this.node?.peerId.toString() || '',
            to: peerId,
            timestamp: Date.now(),
            id: crypto.randomUUID()
        };
        await this.sendMessage(peerId, message);
    }
    /**
     * Handle incoming session state
     */
    async handleSessionState(state, from) {
        const currentState = this.sessionStates.get(from);
        if (!currentState)
            return;
        // Update state with received data
        this.updateSessionState(from, {
            sequenceNumber: state.sequenceNumber,
            protocolVersion: state.protocolVersion,
            quantumResistant: state.quantumResistant,
            lastKeyRotation: state.lastKeyRotation,
            messageCount: state.messageCount
        });
        // Verify consistency after update
        const isConsistent = await this.verifySessionState(from);
        if (!isConsistent) {
            console.error(`Session state still inconsistent after update for peer ${from}`);
            this.emit('session:inconsistent', from);
        }
    }
    /**
     * Set up event listeners for libp2p events
     */
    setupEventListeners() {
        if (!this.node) {
            return;
        }
        // Handle peer discovery
        this.node.addEventListener('peer:discovery', (evt) => {
            const peerId = evt.detail.toString();
            this.emit(p2p_transport_1.TransportEvent.PEER_DISCOVERED, peerId);
        });
        // Handle peer connection
        this.node.addEventListener('peer:connect', (evt) => {
            const peerId = evt.detail.toString();
            const peer = {
                id: peerId,
                address: '',
                connected: true,
                lastSeen: Date.now()
            };
            this.peers.set(peerId, peer);
            // Update session state
            this.updateSessionState(peerId, {
                connected: true,
                lastSeen: Date.now()
            });
            this.emit(p2p_transport_1.TransportEvent.PEER_CONNECTED, peer);
            // Process any queued messages for this peer
            this.processQueuedMessages(peerId);
            // Request offline messages when a peer connects
            this.requestOfflineMessagesFromPeer(peerId);
            // Check if session needs rotation
            if (this.checkSessionRotation(peerId)) {
                this.emit('session:rotation_needed', peerId);
            }
        });
        // Handle peer disconnection
        this.node.addEventListener('peer:disconnect', (evt) => {
            const peerId = evt.detail.toString();
            this.peers.delete(peerId);
            // Update session state
            this.updateSessionState(peerId, {
                connected: false,
                lastSeen: Date.now()
            });
            this.emit(p2p_transport_1.TransportEvent.PEER_DISCONNECTED, peerId);
        });
        // Handle pubsub messages
        const pubsub = this.node.services.pubsub;
        pubsub.addEventListener('message', (evt) => {
            try {
                const data = new TextDecoder().decode(evt.detail.data);
                const message = JSON.parse(data);
                // Handle control messages
                if (evt.detail.topic.startsWith('control:')) {
                    const peerId = evt.detail.topic.replace('control:', '');
                    if (this.controlMessageHandler) {
                        this.controlMessageHandler(peerId, message);
                    }
                    return;
                }
                // Handle offline message bundle requests
                if (message.type === 'offline-request' && message.content?.requester) {
                    if (this.offlineBundleRequestHandler) {
                        this.offlineBundleRequestHandler(message.content.requester);
                    }
                    return;
                }
                // Update peer's last seen timestamp
                const peer = this.peers.get(message.from);
                if (peer) {
                    peer.lastSeen = Date.now();
                }
                // Emit message received event
                this.emit(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, message);
                // Call topic handlers
                const handlers = this.messageHandlers.get(evt.detail.topic);
                if (handlers) {
                    handlers.forEach(handler => handler(message));
                }
            }
            catch (error) {
                console.error('Failed to handle message:', error);
                this.emit(p2p_transport_1.TransportEvent.ERROR, error);
            }
        });
        // Handle session state requests
        const sessionPubsub = this.node.services.pubsub;
        sessionPubsub.addEventListener('message', async (evt) => {
            try {
                const data = new TextDecoder().decode(evt.detail.data);
                const message = JSON.parse(data);
                if (message.type === 'control') {
                    const content = message.content;
                    if (content.action === 'request_session_state') {
                        await this.handleSessionStateRequest(message.from);
                    }
                    else if (content.action === 'session_state') {
                        await this.handleSessionState(content.state, message.from);
                    }
                }
            }
            catch (error) {
                console.error('Failed to handle session state message:', error);
            }
        });
        // Add periodic session state verification
        setInterval(async () => {
            for (const [peerId, peer] of this.peers.entries()) {
                if (peer.connected) {
                    const isRecovered = await this.recoverSession(peerId);
                    if (!isRecovered) {
                        this.emit('session:recovery_failed', peerId);
                    }
                }
            }
        }, 5 * 60 * 1000); // Check every 5 minutes
    }
    async handleIncomingMessage(message, from) {
        // Update peer's last seen timestamp
        const peer = this.peers.get(from);
        if (peer) {
            peer.lastSeen = Date.now();
            this.peers.set(from, peer);
        }
        // Update session state
        this.updateSessionState(from, {
            lastSeen: Date.now(),
            sequenceNumber: message.sequenceNumber || 0
        });
        // Emit message received event
        this.emit(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, {
            peerId: from,
            message
        });
        // Handle offline message requests
        if (message.type === 'control' && message.content?.action === 'request_offline_messages') {
            if (this.offlineBundleRequestHandler) {
                await this.offlineBundleRequestHandler(from);
            }
        }
    }
}
exports.Libp2pTransport = Libp2pTransport;
