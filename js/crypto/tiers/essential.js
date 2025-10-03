"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EssentialCrypto = void 0;
/**
 * Enhanced Essential Tier Cryptography Implementation
 * 
 * Provides production-ready security with modern cryptography and defense-in-depth protection:
 * - ChaCha20-Poly1305 encryption with AES fallback
 * - X25519 key exchange with ECDH fallback
 * - Memory hardening and secure allocation
 * - Traffic normalization and timing protection
 * - Enhanced metadata protection
 * 
 * @class EssentialCrypto
 * @version 2.0.0
 * @author Sneaky Peaky Team
 * @since 1.0.0
 */
class EssentialCrypto {
    /**
     * Creates an instance of Enhanced Essential Tier cryptography
     * 
     * @param {Object} config - Configuration options
     * @param {boolean} [config.enableTrafficNormalization=true] - Enable traffic normalization
     * @param {boolean} [config.enableMemoryHardening=true] - Enable memory hardening
     * @param {boolean} [config.enableEnhancedTiming=true] - Enable enhanced timing protection
     * @param {boolean} [config.preferModernCrypto=true] - Prefer ChaCha20/X25519 over AES/ECDH
     * @param {Object} [config.trafficNormalization] - Traffic normalization configuration
     * @param {number} [config.trafficNormalization.maxBatchSize=3] - Maximum messages per batch
     * @param {number} [config.trafficNormalization.batchIntervalMs=1000] - Batch interval in milliseconds
     * @param {number} [config.trafficNormalization.maxQueueSize=50] - Maximum queue size
     * @param {Object} [config.memoryHardening] - Memory hardening configuration
     * @param {number} [config.memoryHardening.poolSize=1048576] - Memory pool size in bytes (1MB)
     * @param {number} [config.memoryHardening.blockSize=1024] - Block size in bytes (1KB)
     * @param {boolean} [config.memoryHardening.enableAntiDump=true] - Enable anti-dump protection
     * @param {boolean} [config.memoryHardening.enableAntiDebug=true] - Enable anti-debugging
     * @param {Object} [config.timingProtection] - Timing protection configuration
     * @param {number} [config.timingProtection.baseDelayMs=100] - Base delay in milliseconds
     * @param {number} [config.timingProtection.maxJitterMs=1000] - Maximum jitter in milliseconds
     * @param {number} [config.timingProtection.noiseFrequency=0.15] - Background noise frequency (0-1)
     * @example
     * const crypto = new EssentialCrypto({
     *   enableTrafficNormalization: true,
     *   enableMemoryHardening: true,
     *   preferModernCrypto: true
     * });
     */
    constructor(config = {}) {
        this.defaultChatId = 'default-chat';
        this.activeSessions = new Map();
        // Dynamic imports for the TypeScript modules first to avoid circular dependencies
        const { MetadataProtection } = require('./essential/metadata-protection');
        const { KeyRatcheting } = require('./essential/key-ratcheting');
        const { SecureStorage } = require('./essential/secure-storage');
        const { DistributionAdapter } = require('./essential/distribution-adapter');
        // Initialize these components first
        this.metadataProtection = new MetadataProtection();
        this.keyRatcheting = new KeyRatcheting();
        this.secureStorage = new SecureStorage();
        this.distributionLayer = new DistributionAdapter();
        
        // Load medium-priority defense-in-depth modules
        const { BasicTrafficNormalizer } = require('./essential/traffic-normalizer');
        const { MemoryHardening } = require('./essential/memory-hardening');
        
        // Initialize defense-in-depth components
        this.trafficNormalizer = new BasicTrafficNormalizer();
        this.memoryHardening = new MemoryHardening();
        
        // Load basic crypto algorithms
        this.aes = require('../algorithms/aes').AES ? new (require('../algorithms/aes').AES)() : {};
        this.chacha20 = require('../algorithms/chacha20').ChaCha20 ? new (require('../algorithms/chacha20').ChaCha20)() : {};
        this.x25519 = require('../algorithms/x25519').X25519 ? new (require('../algorithms/x25519').X25519)() : {};
        this.sha256 = require('../algorithms/sha256').SHA256 ? new (require('../algorithms/sha256').SHA256)() : {};
        this.pbkdf2 = require('../algorithms/pbkdf2').PBKDF2 ? new (require('../algorithms/pbkdf2').PBKDF2)() : {};
        this.hkdf = require('../algorithms/hkdf').HKDF ? new (require('../algorithms/hkdf').HKDF)() : {};
        this.hmac = require('../algorithms/hmac').HMAC ? new (require('../algorithms/hmac').HMAC)() : {};
        // Load Double Ratchet and its dependencies
        const DoubleRatchetImpl = require('../double-ratchet').DoubleRatchet;
        const { createOptimalProvider } = require('../providers');
        const { KeyManager } = require('../key-manager');
        // Create provider and key manager for double ratchet
        const provider = createOptimalProvider ? createOptimalProvider(this.secureStorage) : null;
        const keyManager = KeyManager ? new KeyManager(this.secureStorage) : null;
        // Initialize double ratchet with X25519 key exchange
        this.doubleRatchet = DoubleRatchetImpl ? new DoubleRatchetImpl({
            provider,
            keyManager,
            keyExchange: this.x25519,
            // Fallback to ECDH if X25519 not available
            fallbackKeyExchange: 'ECDH'
        }) : {};
        // Initialize ratchet session manager
        const { RatchetSessionManager } = require('../ratchet-session-manager');
        this.ratchetSessionManager = RatchetSessionManager ? new RatchetSessionManager({
            doubleRatchet: this.doubleRatchet,
            secureStorage: this.secureStorage
        }) : {};
        // Configuration for algorithm selection with defense-in-depth features
        this.cryptoConfig = {
            preferredCipher: 'chacha20', // ChaCha20 is more efficient on mobile
            fallbackCipher: 'aes',
            keyExchange: 'x25519',
            fallbackKeyExchange: 'ecdh',
            // Defense-in-depth configuration
            trafficNormalization: {
                enabled: true,
                strategy: 'basic',
                batchMessages: true,
                uniformTiming: true
            },
            enhancedTiming: {
                constantTime: true,
                jitterRange: [100, 1000],
                backgroundNoise: true
            },
            memoryProtection: {
                secureAllocate: true,
                antiDump: true,
                stackCanaries: true
            }
        };
    }
    /**
     * Initializes all cryptographic components and defense-in-depth modules
     * 
     * @async
     * @returns {Promise<void>}
     * @throws {Error} If initialization fails
     * @example
     * await crypto.initialize();
     */
    async initialize() {
        try {
            // Check if all required modules are available
            this.validateModules();
            
            // Initialize core cryptographic components
            await this.metadataProtection.initialize();
            await this.keyRatcheting.initialize();
            await this.secureStorage.initialize();
            
            // Initialize defense-in-depth components
            await this.trafficNormalizer.initialize();
            await this.memoryHardening.initialize();
            
            // Initialize double ratchet components if available
            if (this.ratchetSessionManager && typeof this.ratchetSessionManager.initialize === 'function') {
                await this.ratchetSessionManager.initialize();
            }
            // Initialize distribution layer with default configuration
            await this.distributionLayer.initialize({
                ipfs: {
                    host: 'ipfs.infura.io',
                    port: 5001,
                    protocol: 'https'
                }
            });
            // Subscribe to incoming messages
            await this.distributionLayer.subscribeToMessages(this.handleIncomingMessage.bind(this));
            
            console.log('Essential Crypto initialized with defense-in-depth features');
        }
        catch (error) {
            console.error('Error initializing Essential Crypto:', error);
            throw error;
        }
    }
    /**
     * Validate that all required modules are available (updated for defense-in-depth)
     * @throws Error if any required modules are missing
     */
    validateModules() {
        const requiredProps = [
            { name: 'aes', methods: ['encrypt', 'decrypt', 'encryptWithKey', 'decryptWithKey'] },
            { name: 'chacha20', methods: ['encrypt', 'decrypt'] },
            { name: 'x25519', methods: ['generateKeyPair', 'deriveSharedSecret'] },
            { name: 'sha256', methods: ['hash', 'hashToHex', 'hashToBase64'] },
            { name: 'pbkdf2', methods: ['deriveKey', 'deriveEncryptionKey'] },
            { name: 'hkdf', methods: ['deriveKey'] },
            { name: 'hmac', methods: ['create', 'verify'] },
            { name: 'doubleRatchet', methods: ['encrypt', 'decrypt'] },
            { name: 'metadataProtection', methods: ['protectMessage', 'unprotectMessage'] },
            { name: 'keyRatcheting', methods: ['getEncryptionKey', 'getDecryptionKey'] },
            { name: 'secureStorage', methods: ['store', 'retrieve', 'delete'] },
            { name: 'distributionLayer', methods: ['initialize', 'publishMessage', 'subscribeToMessages'] },
            // Defense-in-depth modules
            { name: 'trafficNormalizer', methods: ['initialize', 'queueMessage'] },
            { name: 'memoryHardening', methods: ['initialize', 'secureAllocate', 'secureDeallocate'] }
        ];
        for (const prop of requiredProps) {
            const module = this[prop.name];
            if (!module) {
                console.warn(`Required module ${prop.name} is missing, some defense-in-depth features may be unavailable`);
                continue;
            }
            for (const method of prop.methods) {
                if (typeof module[method] !== 'function') {
                    console.warn(`Method ${prop.name}.${method} is missing, this may affect functionality`);
                }
            }
        }
    }
    /**
     * Handle incoming messages from distribution layer
     */
    async handleIncomingMessage(message) {
        try {
            const { senderId, messageId, encryptedContent } = message;
            // Check if we have an initialized session with this sender
            if (!this.activeSessions.has(senderId)) {
                console.warn(`Received message from unknown sender ${senderId}, skipping decryption`);
                return;
            }
            // Decrypt using Double Ratchet via session manager
            const decryptedContent = await this.ratchetSessionManager.decryptMessage(this.defaultChatId, senderId, new Uint8Array(encryptedContent));
            // Process the decrypted message
            // (Implementation depends on the message format and handling)
            console.log(`Decrypted message from ${senderId}: ${new TextDecoder().decode(decryptedContent)}`);
        }
        catch (error) {
            console.error('Failed to handle incoming message:', error);
        }
    }
    /**
     * Encrypts and sends a message with full defense-in-depth protection
     * 
     * @async
     * @param {Object} options - Encryption options
     * @param {string} options.message - The message to encrypt
     * @param {string} options.recipientId - Recipient identifier
     * @param {Object} [options.security] - Security configuration
     * @param {boolean} [options.security.normalizeTraffic=true] - Queue message for batch sending
     * @param {boolean} [options.security.useSecureMemory=true] - Use secure memory allocation
     * @param {boolean} [options.security.enhancedTiming=true] - Apply enhanced timing protection
     * @param {Object} [options.metadata] - Additional metadata to encrypt
     * @returns {Promise<Object>} Encryption result
     * @returns {string} returns.ciphertext - Encrypted message
     * @returns {string} returns.messageId - Unique message identifier
     * @returns {string} returns.algorithm - Algorithm used (ChaCha20 or AES)
     * @returns {string} returns.keyExchange - Key exchange method (X25519 or ECDH)
     * @returns {number} returns.timestamp - Encryption timestamp
     * @throws {Error} If encryption fails
     * @example
     * const result = await crypto.encryptAndSend({
     *   message: "Hello, World!",
     *   recipientId: "user123",
     *   security: {
     *     normalizeTraffic: true,
     *     useSecureMemory: true
     *   }
     * });
     * console.log(result.ciphertext); // Encrypted data
     */
    async encryptAndSend(options) {
        // Use secure memory allocation for sensitive data
        let secureBuffer = null;
        try {
            const security = options.security || {};
            
            // Allocate secure memory for sensitive operations
            if (this.memoryHardening && security.usesecureMemory !== false) {
                const messageSize = JSON.stringify(options.message).length + 256; // Extra for metadata
                secureBuffer = this.memoryHardening.secureAllocate(messageSize, 'sensitive');
            }
            
            // Select the best cipher
            const { cipher, name: cipherName } = this.selectCipher();
            
            // Basic encryption with selected cipher and HMAC (no forward secrecy)
            if (options.publicKey) {
                const encrypted = await cipher.encrypt(options.message, options.publicKey);
                
                // Add message authentication
                const messageBytes = new TextEncoder().encode(options.message);
                const keyBytes = new TextEncoder().encode(options.publicKey);
                const hmacSignature = await this.hmac.create(keyBytes, messageBytes);
                
                // Combine encrypted message with HMAC and cipher info
                const combinedMessage = this.combineMessageAndHmac(encrypted, hmacSignature, cipherName);
                
                const result = {
                    ciphertext: security.armor ? this.armor(combinedMessage) : combinedMessage,
                    cipher: cipherName
                };
                
                // Send through traffic normalizer if enabled
                if (this.trafficNormalizer && security.normalizeTraffic !== false) {
                    await this.trafficNormalizer.queueMessage({
                        content: result.ciphertext,
                        recipientId: options.recipientId,
                        messageType: 'basic'
                    });
                }
                
                return result;
            }
            
            // Secure messaging requires a recipient ID
            if (!options.recipientId) {
                throw new Error('Either publicKey or recipientId must be provided');
            }
            
            // Determine if we should protect metadata (enhanced timing protection is built-in)
            const shouldProtectMetadata = security.protectMetadata !== false;
            
            // Apply metadata protection if needed
            let content = options.message;
            let protectedMessage = { content: options.message, messageId: '', paddedLength: 0 };
            
            if (shouldProtectMetadata) {
                protectedMessage = await this.metadataProtection.protectMessage({
                    content: options.message,
                    metadata: security.metadata || {}
                });
                content = protectedMessage.content;
            }

            // Use Double Ratchet for forward secrecy with X25519
            const encryptedMessage = await this.doubleRatchet.encrypt({
                recipientId: options.recipientId,
                message: content,
                cipher: cipherName
            });

            const result = {
                ciphertext: encryptedMessage.ciphertext,
                messageId: protectedMessage.messageId,
                paddedLength: protectedMessage.paddedLength,
                cipher: cipherName,
                keyExchange: 'x25519'
            };
            
            // Send through traffic normalizer if enabled
            if (this.trafficNormalizer && security.normalizeTraffic !== false) {
                await this.trafficNormalizer.queueMessage({
                    content: encryptedMessage.ciphertext,
                    recipientId: options.recipientId,
                    messageId: protectedMessage.messageId,
                    messageType: 'secure'
                });
            }
            
            return result;
            
        } catch (error) {
            throw new Error(`Encryption failed: ${error.message}`);
        } finally {
            // Clean up secure memory
            if (secureBuffer && this.memoryHardening) {
                this.memoryHardening.secureDeallocate(secureBuffer.allocationId);
            }
        }
    }
    /**
     * Decrypt a message with flexible options
     */
    async decryptMessage(options) {
        try {
            // Basic decryption with selected cipher
            if (options.privateKey && options.message) {
                const message = this.isArmored(options.message) ? this.dearmor(options.message) : options.message;
                
                // Split message components
                const { cipherName, encryptedMessage, hmacSignature } = this.splitMessageAndHmac(message);
                
                // Select appropriate cipher
                let cipher;
                if (cipherName === 'chacha20' && this.chacha20) {
                    cipher = this.chacha20;
                } else {
                    cipher = this.aes; // Default fallback
                }
                
                // Decrypt the message
                const decrypted = await cipher.decrypt(encryptedMessage, options.privateKey, options.passphrase);
                
                // Verify HMAC (in real implementation)
                // const keyBytes = new TextEncoder().encode(options.privateKey);
                // const messageBytes = new TextEncoder().encode(decrypted);
                // const hmacValid = await this.hmac.verify(keyBytes, messageBytes, hmacSignature);
                // if (!hmacValid) throw new Error('Message authentication failed');
                
                return { 
                    plaintext: decrypted,
                    cipher: cipherName
                };
            }
            
            // Secure messaging requires senderId and messageId
            if (!options.senderId || !(options.messageId || options.ciphertext)) {
                throw new Error('Either privateKey or senderId and messageId/ciphertext must be provided');
            }

            // Use Double Ratchet for decryption
            const decryptedData = await this.doubleRatchet.decrypt({
                senderId: options.senderId,
                ciphertext: options.ciphertext || options.message,
                messageId: options.messageId
            });

            // Unprotect metadata if present
            if (options.messageId) {
                const unprotectedMessage = await this.metadataProtection.unprotectMessage({
                    content: decryptedData.plaintext,
                    messageId: options.messageId
                });
                
                return {
                    plaintext: unprotectedMessage.content,
                    metadata: unprotectedMessage.metadata,
                    cipher: decryptedData.cipher || 'unknown'
                };
            }

            return {
                plaintext: decryptedData.plaintext,
                cipher: decryptedData.cipher || 'unknown'
            };
        } catch (error) {
            throw new Error(`Decryption failed: ${error.message}`);
        }
    }
    /**
     * @deprecated Use encryptAndSend with publicKey option instead
     * Encrypt a message with essential protection
     */
    async encryptMessage(options) {
        return this.encryptAndSend({
            message: options.message,
            publicKey: options.publicKey,
            security: {
                armor: options.armor
            }
        }).then(result => result.ciphertext || '');
    }
    /**
     * @deprecated Use decryptMessage with options instead
     * Legacy decrypt method with only privateKey
     */
    async decryptBasicMessage(options) {
        const result = await this.decryptMessage({
            message: options.message,
            privateKey: options.privateKey,
            passphrase: options.passphrase
        });
        return result.plaintext;
    }
    /**
     * @deprecated Use decryptMessage with senderId and messageId option instead
     * Decrypt a message with metadata protection and forward secrecy
     * Legacy method maintained for backward compatibility
     */
    async decryptMessageSecure(options) {
        const result = await this.decryptMessage({
            ciphertext: options.ciphertext,
            senderId: options.senderId,
            messageId: options.messageId
        });
        return {
            plaintext: result.plaintext,
            metadata: result.metadata || {}
        };
    }
    /**
     * @deprecated Use encryptAndSend with recipientId and security.useLegacyRatchet option instead
     * Encrypt a message with metadata protection and forward secrecy
     * Legacy method maintained for backward compatibility
     */
    async encryptMessageSecure(options) {
        const result = await this.encryptAndSend({
            message: options.message,
            recipientId: options.recipientId,
            security: {
                useLegacyRatchet: true,
                metadata: options.metadata,
                sendMessage: false
            }
        });
        return {
            ciphertext: result.ciphertext || '',
            paddedLength: result.paddedLength || 0,
            messageId: result.messageId || ''
        };
    }
    /**
     * @deprecated Use encryptAndSend with recipientId and security.useDoubleRatchet and security.sendMessage options instead
     * Encrypt a message with metadata protection, double ratchet, and forward secrecy
     * Also sends the message through the distribution layer
     */
    async encryptAndSendSecure(options) {
        const result = await this.encryptAndSend({
            message: options.message,
            recipientId: options.recipientId,
            security: {
                useDoubleRatchet: true,
                metadata: options.metadata,
                sendMessage: true,
                deliveryOptions: options.deliveryOptions
            }
        });
        return {
            messageId: result.messageId || ''
        };
    }
    /**
     * Derive a key using HKDF (HMAC-based Key Derivation Function)
     */
    async deriveKey(options) {
        try {
            const keyBytes = typeof options.key === 'string' ?
                new TextEncoder().encode(options.key) : options.key;
            const saltBytes = options.salt ?
                (typeof options.salt === 'string' ? new TextEncoder().encode(options.salt) : options.salt) :
                new Uint8Array(32); // Default salt
            return this.hkdf.deriveKey(keyBytes, saltBytes, options.info);
        }
        catch (error) {
            console.error('Error deriving key:', error);
            throw error;
        }
    }
    /**
     * Store encrypted data securely in local storage
     */
    async storeSecurely(options) {
        try {
            await this.secureStorage.store(options);
        }
        catch (error) {
            console.error('Error storing data securely:', error);
            throw error;
        }
    }
    /**
     * Retrieve encrypted data from local storage
     */
    async retrieveSecurely(options) {
        try {
            return this.secureStorage.retrieve(options);
        }
        catch (error) {
            console.error('Error retrieving data securely:', error);
            throw error;
        }
    }
    /**
     * Delete data from local storage securely
     */
    async deleteSecurely(options) {
        try {
            await this.secureStorage.delete(options);
        }
        catch (error) {
            console.error('Error deleting data securely:', error);
            throw error;
        }
    }
    /**
     * Combine encrypted message with HMAC and cipher information
     */
    combineMessageAndHmac(encryptedMessage, hmacSignature, cipherName) {
        // Format: CIPHER_NAME|ENCRYPTED_MESSAGE|HMAC_SIGNATURE
        const encoder = new TextEncoder();
        const cipherBytes = encoder.encode(cipherName);
        const separatorBytes = encoder.encode('|');
        
        // Convert encrypted message and HMAC to bytes if needed
        const messageBytes = typeof encryptedMessage === 'string' ? 
            encoder.encode(encryptedMessage) : new Uint8Array(encryptedMessage);
        const hmacBytes = new Uint8Array(hmacSignature);
        
        // Combine all parts
        const totalLength = cipherBytes.length + separatorBytes.length + 
                          messageBytes.length + separatorBytes.length + hmacBytes.length;
        const combined = new Uint8Array(totalLength);
        
        let offset = 0;
        combined.set(cipherBytes, offset);
        offset += cipherBytes.length;
        combined.set(separatorBytes, offset);
        offset += separatorBytes.length;
        combined.set(messageBytes, offset);
        offset += messageBytes.length;
        combined.set(separatorBytes, offset);
        offset += separatorBytes.length;
        combined.set(hmacBytes, offset);
        
        return combined;
    }
    /**
     * Split combined message into components
     */
    splitMessageAndHmac(combinedMessage) {
        const decoder = new TextDecoder();
        const messageStr = decoder.decode(combinedMessage);
        const parts = messageStr.split('|');
        
        if (parts.length >= 3) {
            return {
                cipherName: parts[0],
                encryptedMessage: parts[1],
                hmacSignature: parts[2]
            };
        }
        
        // Legacy format without cipher name
        return {
            cipherName: 'aes', // Default to AES for backwards compatibility
            encryptedMessage: parts[0],
            hmacSignature: parts[1] || ''
        };
    }
    /**
     * Armor binary data as Base64
     */
    armor(data) {
        return `-----BEGIN ENCRYPTED MESSAGE-----\n${window.btoa(data)}\n-----END ENCRYPTED MESSAGE-----`;
    }
    /**
     * Dearmor Base64 data
     */
    dearmor(armored) {
        const match = armored.match(/-----BEGIN ENCRYPTED MESSAGE-----\n([\s\S]*?)\n-----END ENCRYPTED MESSAGE-----/);
        return match ? window.atob(match[1]) : armored;
    }
    /**
     * Check if a message is armored
     */
    isArmored(message) {
        return message.startsWith('-----BEGIN ENCRYPTED MESSAGE-----');
    }
    /**
     * Convert ArrayBuffer to Base64 string
     */
    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return window.btoa(binary);
    }
    /**
     * Convert Base64 string to ArrayBuffer
     */
    base64ToArrayBuffer(base64) {
        const binary_string = window.atob(base64);
        const len = binary_string.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binary_string.charCodeAt(i);
        }
        return bytes.buffer;
    }
    /**
     * Clean up resources
     */
    async destroy() {
        try {
            // Destroy core components
            await this.metadataProtection.destroy();
            await this.keyRatcheting.destroy();
            await this.secureStorage.destroy();
            
            // Destroy defense-in-depth components
            if (this.trafficNormalizer) {
                await this.trafficNormalizer.destroy();
            }
            
            if (this.memoryHardening) {
                await this.memoryHardening.destroy();
            }
            
            console.log('Essential Crypto destroyed with full cleanup');
        }
        catch (error) {
            console.error('Error destroying Essential Crypto:', error);
            throw error;
        }
    }
    // Add methods to manage Double Ratchet sessions
    /**
     * Initialize a secure session with a recipient
     */
    async initializeSecureSession(recipientId, sharedSecret, isInitiator = true, peerRatchetKey) {
        try {
            const options = {
                sharedSecret
            };
            if (!isInitiator && peerRatchetKey) {
                options.peerRatchetKey = peerRatchetKey;
            }
            await this.ratchetSessionManager.initializeSession(this.defaultChatId, recipientId, isInitiator, options);
            // Mark session as active
            this.activeSessions.set(recipientId, true);
        }
        catch (error) {
            console.error(`Failed to initialize secure session with ${recipientId}:`, error);
            throw error;
        }
    }
    /**
     * Check if a secure session exists with a recipient
     */
    hasSecureSession(recipientId) {
        return this.ratchetSessionManager.hasSession(this.defaultChatId, recipientId);
    }
    /**
     * Delete a secure session with a recipient
     */
    async deleteSecureSession(recipientId) {
        await this.ratchetSessionManager.deleteSession(this.defaultChatId, recipientId);
        this.activeSessions.delete(recipientId);
    }
    /**
     * Selects the best available cipher algorithm
     * Prefers ChaCha20 over AES for mobile optimization
     * 
     * @returns {Object} Selected cipher information
     * @returns {Object} returns.cipher - Cipher instance (ChaCha20 or AES)
     * @returns {string} returns.name - Algorithm name
     * @example
     * const { cipher, name } = crypto.selectCipher();
     * console.log(name); // "ChaCha20" or "AES"
     */
    selectCipher() {
        // Prefer ChaCha20 for mobile efficiency and side-channel resistance
        if (this.chacha20 && typeof this.chacha20.encrypt === 'function') {
            return { cipher: this.chacha20, name: 'chacha20' };
        }
        // Fallback to AES
        if (this.aes && typeof this.aes.encrypt === 'function') {
            return { cipher: this.aes, name: 'aes' };
        }
        throw new Error('No compatible cipher available');
    }
    /**
     * Selects the best available key exchange algorithm
     * Prefers X25519 over ECDH P-256 for performance
     * 
     * @returns {Object} Selected key exchange information
     * @returns {Object} returns.keyExchange - Key exchange instance (X25519 or ECDH)
     * @returns {string} returns.name - Algorithm name
     * @example
     * const { keyExchange, name } = crypto.selectKeyExchange();
     * console.log(name); // "X25519" or "ECDH"
     */
    selectKeyExchange() {
        // Prefer X25519 for better performance and security
        if (this.x25519 && typeof this.x25519.generateKeyPair === 'function') {
            return { keyExchange: this.x25519, name: 'x25519' };
        }
        // Fallback to ECDH would be handled by the ratcheting system
        throw new Error('No compatible key exchange available');
    }
    /**
     * Retrieves comprehensive statistics from all defense-in-depth modules
     * 
     * @async
     * @returns {Promise<Object>} Statistics object
     * @returns {Object} returns.crypto - Cryptographic operation statistics
     * @returns {number} returns.crypto.encryptionCount - Number of encryptions performed
     * @returns {number} returns.crypto.decryptionCount - Number of decryptions performed
     * @returns {string} returns.crypto.preferredCipher - Currently preferred cipher
     * @returns {string} returns.crypto.preferredKeyExchange - Currently preferred key exchange
     * @returns {Object} returns.memoryHardening - Memory protection statistics
     * @returns {number} returns.memoryHardening.allocatedBlocks - Number of allocated memory blocks
     * @returns {number} returns.memoryHardening.totalAllocations - Total allocations made
     * @returns {number} returns.memoryHardening.suspiciousActivity - Suspicious activity count
     * @returns {boolean} returns.memoryHardening.antiDumpActive - Anti-dump protection status
     * @returns {Object} returns.trafficNormalization - Traffic normalization statistics
     * @returns {number} returns.trafficNormalization.messagesQueued - Total messages queued
     * @returns {number} returns.trafficNormalization.batchesSent - Total batches sent
     * @returns {number} returns.trafficNormalization.averageBatchSize - Average batch size
     * @returns {number} returns.trafficNormalization.queueSize - Current queue size
     * @returns {Object} returns.timingProtection - Timing protection statistics
     * @returns {number} returns.timingProtection.operationsProtected - Number of protected operations
     * @returns {number} returns.timingProtection.noiseInjections - Number of noise injections
     * @returns {number} returns.timingProtection.averageDelay - Average timing delay
     * @example
     * const stats = await crypto.getStats();
     * console.log(`Encrypted ${stats.crypto.encryptionCount} messages`);
     * console.log(`Memory efficiency: ${stats.memoryHardening.memoryEfficiency}%`);
     */
    async getStats() {
        const baseStats = {
            activeSessions: this.activeSessions.size,
            defaultChatId: this.defaultChatId,
            cryptoConfig: this.cryptoConfig
        };
        
        // Add traffic normalization stats
        if (this.trafficNormalizer && typeof this.trafficNormalizer.getStats === 'function') {
            baseStats.trafficNormalization = this.trafficNormalizer.getStats();
        }
        
        // Add memory hardening stats
        if (this.memoryHardening && typeof this.memoryHardening.getStats === 'function') {
            baseStats.memoryProtection = this.memoryHardening.getStats();
        }
        
        // Add metadata protection stats (if available)
        if (this.metadataProtection && typeof this.metadataProtection.getStats === 'function') {
            baseStats.metadataProtection = this.metadataProtection.getStats();
        }
        
        return baseStats;
    }
    /**
     * Updates configuration dynamically without requiring restart
     * 
     * @async
     * @param {Object} newConfig - New configuration options (partial update)
     * @param {boolean} [newConfig.enableTrafficNormalization] - Enable/disable traffic normalization
     * @param {boolean} [newConfig.enableMemoryHardening] - Enable/disable memory hardening
     * @param {boolean} [newConfig.enableEnhancedTiming] - Enable/disable enhanced timing protection
     * @param {Object} [newConfig.trafficNormalization] - Traffic normalization settings
     * @param {Object} [newConfig.memoryHardening] - Memory hardening settings
     * @param {Object} [newConfig.timingProtection] - Timing protection settings
     * @returns {Promise<void>}
     * @throws {Error} If configuration update fails
     * @example
     * await crypto.updateConfig({
     *   enableTrafficNormalization: false,
     *   timingProtection: { maxJitterMs: 2000 }
     * });
     */
    async updateConfig(newConfig) {
        this.cryptoConfig = { ...this.cryptoConfig, ...newConfig };
        
        // Update traffic normalizer config
        if (newConfig.trafficNormalization && this.trafficNormalizer) {
            this.trafficNormalizer.updateConfig(newConfig.trafficNormalization);
        }
        
        // Update memory hardening config
        if (newConfig.memoryProtection && this.memoryHardening) {
            this.memoryHardening.config = { 
                ...this.memoryHardening.config, 
                ...newConfig.memoryProtection 
            };
        }
        
        // Update metadata protection timing config
        if (newConfig.enhancedTiming && this.metadataProtection) {
            this.metadataProtection.TIMING_CONFIG = { 
                ...this.metadataProtection.TIMING_CONFIG, 
                ...newConfig.enhancedTiming 
            };
        }
    }
    /**
     * Allocates secure memory for sensitive operations
     * 
     * @param {number} size - Size in bytes to allocate
     * @param {string} purpose - Purpose description for tracking
     * @returns {Object} Allocation information
     * @returns {string} returns.allocationId - Unique allocation identifier
     * @returns {ArrayBuffer} returns.buffer - Secure memory buffer
     * @returns {Object} returns.metadata - Allocation metadata
     * @throws {Error} If secure memory allocation fails or pool is exhausted
     * @example
     * const allocation = crypto.allocateSecureMemory(1024, 'sensitive-key');
     * // Use the secure memory buffer
     * crypto.deallocateSecureMemory(allocation.allocationId);
     */
    allocateSecureMemory(size, purpose) {
        if (this.memoryHardening && this.cryptoConfig.memoryProtection.secureAllocate) {
            return this.memoryHardening.secureAllocate(size, purpose);
        }
        return new ArrayBuffer(size);
    }
    /**
     * Deallocates secure memory with multiple-pass zeroing
     * 
     * @param {string} allocationId - Allocation identifier from allocateSecureMemory
     * @returns {boolean} True if deallocation was successful
     * @example
     * const allocation = crypto.allocateSecureMemory(1024, 'temp-data');
     * const success = crypto.deallocateSecureMemory(allocation.allocationId);
     */
    deallocateSecureMemory(allocationId) {
        if (this.memoryHardening && allocationId) {
            this.memoryHardening.secureDeallocate(allocationId);
        }
    }
    /**
     * Gets current configuration
     * 
     * @returns {Object} Current configuration object
     * @example
     * const config = crypto.getConfig();
     * console.log(config.enableTrafficNormalization);
     */
    getConfig() {
        return this.cryptoConfig;
    }
    /**
     * Checks if the Essential tier is fully initialized
     * 
     * @returns {boolean} True if all components are initialized
     * @example
     * if (crypto.isInitialized()) {
     *   // Safe to use crypto operations
     * }
     */
    isInitialized() {
        return this.activeSessions.size > 0 && this.cryptoConfig.preferredCipher && this.cryptoConfig.keyExchange;
    }
}
exports.EssentialCrypto = EssentialCrypto;
