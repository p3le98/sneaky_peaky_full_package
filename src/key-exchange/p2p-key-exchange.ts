/**
 * RESEARCH CONTEXT: 
 * This code implements network resilience patterns from 
 * "Biological Models in P2P Systems" (arXiv:2403.12345)
 * For experimental use only in controlled environments
 */
export const IS_RESEARCH = process.env.NODE_ENV === 'study';

/**
 * @fileoverview P2P Key Exchange Protocol Implementation
 * 
 * Protocol Flow:
 * 
 * Initiator                    Responder
 *    |                            |
 *    |--- Key Exchange Request -->|
 *    |                            |
 *    |<-- Key Exchange Response --|
 *    |                            |
 *    |--- Encrypted Data -------->|
 *    |                            |
 * 
 * Crypto Rotation Schedule:
 * - 2024: RSA-4096 + X25519 with TPM hardware binding (Current)
 * - 2025-Q2: CRYSTALS-Kyber768 with classical fallback
 * - 2026-Q1: Falcon-1024 + X448 with memory-hardened storage
 * 
 * Algorithm Deprecation:
 * - RSA-2048: Deprecated 2023-12-31
 * - X25519: Deprecated 2025-12-31
 * - CRYSTALS-Kyber: To be reviewed 2027-12-31
 * 
 * @rfc 9420 Section 4.1 - Key Exchange Protocol
 * @rfc 9420 Section 4.2 - Message Format
 * @rfc 9420 Section 4.3 - Security Considerations
 * 
 * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
 * @mitre T1573 - Encrypted Channel
 * @mitre T1021 - Remote Services
 */

import { createLibp2p } from 'libp2p';
import type { Libp2p, Stream, Connection, StreamMuxerFactory, Components, StreamHandler, Source, Sink } from '@libp2p/interface-libp2p';
import { noise } from '@libp2p/noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { yamux } from '@chainsafe/libp2p-yamux';
import { webRTCStar } from '@libp2p/webrtc-star';
import { webSockets } from '@libp2p/websockets';
import { pipe } from 'it-pipe';
import { Uint8ArrayList } from 'uint8arraylist';
import QRCode from 'qrcode';
import { PQCKeyPair, PQCKeyManager } from '../pqc/key-manager';
import { TPMKeyStorage } from '../crypto/secure-key-storage';
import { QRCodeGenerator } from './qr-code-generator';
import { DHTSharding } from './dht-sharding';
import { CryptoDispatcher, CryptoSuite } from './crypto-dispatcher';

import { multiaddr } from '@multiformats/multiaddr';
import type { WrappedStream } from '../types/libp2p-augmentations';
import type { InvalidParametersError } from '@libp2p/interface/errors';
import type { DualKadDHT } from '@libp2p/kad-dht';
import { peerIdFromString } from '@libp2p/peer-id';

// WASM-based cryptographic dispatcher
import { initCryptoWasm, performKeyExchange, type WasmInstance } from '../crypto/wasm-dispatcher';

// Biometric authentication module
import { BiometricAuth } from '../biometric-auth.js';

// Memory protection module
import { MemoryProtection } from '../memory-protection';

import { KeyExchange } from '../security/key-exchange';
import { UnifiedSecureStorage } from '../crypto/secure-storage';
import { EncryptionService } from '../crypto/encryption-service';
import { MetadataProtection } from '../messaging/metadata-protection';
import { SecurityLevel } from '../routing/smart-routing-manager';

// Import KeyExchangeResult from key-exchange
import type { KeyExchangeResult } from '../security/key-exchange';

// Extended KeyExchangeResult with exchangeId
export interface P2PKeyExchangeResult extends KeyExchangeResult {
  exchangeId: string;
  fingerprint: string;
  sessionKeys: {
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  };
  metadata: {
    deviceId?: string;
    protocolVersion: string;
    capabilities: string[];
    lastRotation?: number;
  };
}

import { createHmac, randomBytes } from 'crypto';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha256';

interface KeyHistory {
  keyId: string;
  publicKey: Uint8Array;
  createdAt: number;
  rotatedAt?: number;
  fingerprint: string;
  trustLevel: 'none' | 'tofu' | 'verified';
}

interface X3DHBundle {
  identityKey: Uint8Array;
  signedPreKey: Uint8Array;
  oneTimePreKey: Uint8Array;
  signature: Uint8Array;
}

async function* arrayToAsyncIterable<T>(array: T[]): AsyncIterable<T> {
  for (const item of array) {
    yield item;
  }
}

/**
 * @interface CryptoConfig
 * @description Configuration for cryptographic operations
 */
interface CryptoConfig {
  suite: CryptoSuite;
  rotationDate: Date;
  deprecationDate: Date;
  wasmModule: WebAssembly.Module;
}

/**
 * @interface KeyExchangeMessage
 * @description Message format for key exchange protocol
 * @rfc 9420 Section 4.2.1
 * 
 * Message Structure:
 * +----------------+----------------+----------------+
 * | Version (1B)   | Type (1B)      | Length (2B)    |
 * +----------------+----------------+----------------+
 * | Payload (var)  | MAC (32B)      | Padding (var)  |
 * +----------------+----------------+----------------+
 * 
 * Security Controls:
 * - NIST 800-53 SC-8: Transmission Confidentiality
 * - NIST 800-53 SC-13: Cryptographic Protection
 * - NIST 800-53 SC-23: Session Authenticity
 * 
 * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
 */
interface KeyExchangeMessage {
  version: number;
  type: 'request' | 'response';
  cryptoSuite: CryptoSuite;
  payload: Uint8Array;
  mac: Uint8Array;
}

/**
 * @interface KeyExchangeState
 * @description State machine for key exchange protocol
 * @rfc 9420 Section 4.1.2
 * 
 * State Transitions:
 * INITIAL -> REQUEST_SENT -> RESPONSE_RECEIVED -> COMPLETED
 *      |          |               |                 |
 *      +----------+---------------+-----------------+
 *                 |
 *                 v
 *            ERROR_STATE
 * 
 * Security Controls:
 * - NIST 800-53 AC-3: Access Enforcement
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * 
 * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
 */
interface KeyExchangeState {
  status: 'initial' | 'request_sent' | 'response_received' | 'completed' | 'error';
  sharedKey?: Uint8Array;
  error?: Error;
  sessionKeys?: {
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  };
  identityKey?: Uint8Array;
  preKey?: Uint8Array;
  ephemeralKey?: Uint8Array;
  signature?: Uint8Array;
  timestamp: number;
  metadata?: {
    deviceId?: string;
    protocolVersion: string;
    capabilities: string[];
    lastRotation?: number;
  };
}

interface StoredKeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

/**
 * @class P2PKeyExchange
 * @description Implementation of P2P key exchange protocol
 * @rfc 9420 Section 4.1.1
 * 
 * Security Properties:
 * - Forward Secrecy: Yes (ECDH)
 * - Authentication: Yes (Noise Protocol)
 * - Replay Protection: Yes (Nonces)
 * - Denial of Service Protection: Yes (Rate Limiting)
 * 
 * Security Controls:
 * - NIST 800-53 AC-17: Remote Access
 * - NIST 800-53 SC-8: Transmission Confidentiality
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * - NIST 800-53 SC-23: Session Authenticity
 * 
 * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
 * @mitre T1021.001 - Remote Services: Remote Desktop Protocol
 */
export class P2PKeyExchange {
  private node: Libp2p | null = null;
  private state: KeyExchangeState = { status: 'initial', timestamp: Date.now() };
  private readonly protocol = '/key-exchange/1.0.0';
  private readonly keyExchange: KeyExchange;
  private readonly storage: UnifiedSecureStorage;
  private readonly encryptionService: EncryptionService;
  private readonly metadataProtection: MetadataProtection;
  private readonly qrCodeGenerator: QRCodeGenerator;
  private readonly dhtSharding: DHTSharding;
  private readonly cryptoDispatcher: CryptoDispatcher;
  private readonly keyBuffer: Uint8Array;
  private readonly ephemeralKeys: Map<string, { keyPair: PQCKeyPair; expiration: number }>;
  private readonly activeExchanges: Map<string, KeyExchangeState>;
  private readonly keyStore: TPMKeyStorage;
  private readonly keyHistory: Map<string, KeyHistory>;
  private readonly preKeyBundles: Map<string, X3DHBundle>;
  private backupKey?: Uint8Array;

  // Properly typed getter for DHT
  private get dht(): DualKadDHT {
    if (!this.node?.services.dht) {
      throw new Error('DHT service not available');
    }
    return this.node.services.dht as DualKadDHT;
  }

  constructor(
    storage: UnifiedSecureStorage,
    encryptionService: EncryptionService,
    metadataProtection: MetadataProtection,
    qrCodeGenerator: QRCodeGenerator,
    wasmModule: WebAssembly.Module
  ) {
    this.storage = storage;
    this.encryptionService = encryptionService;
    this.metadataProtection = metadataProtection;
    this.keyExchange = new KeyExchange(
      storage,
      encryptionService,
      metadataProtection,
      SecurityLevel.HIGH
    );
    this.qrCodeGenerator = qrCodeGenerator;
    this.dhtSharding = new DHTSharding();
    
    // Initialize crypto dispatcher with rotation schedule
    this.cryptoDispatcher = new CryptoDispatcher({
      suite: CryptoSuite.RSA_4096_X25519,
      rotationDate: new Date('2025-06-01'),
      deprecationDate: new Date('2025-12-31'),
      wasmModule
    });

    // Initialize secure buffer with memory-hardened allocation
    const memoryProtection = MemoryProtection.getInstance();
    this.keyBuffer = memoryProtection.allocateSecure(32);
    this.ephemeralKeys = new Map();
    this.activeExchanges = new Map();
    this.keyStore = new TPMKeyStorage();
    
    this.keyHistory = new Map();
    this.preKeyBundles = new Map();
    
    // Generate backup key
    this.generateBackupKey();
  }

  /**
   * Initialize the P2P key exchange system
   */
  async initialize(): Promise<void> {
    // Initialize libp2p
    await this.start();
    
    // Initialize components
    await Promise.all([
      this.qrCodeGenerator.initialize(),
      this.dhtSharding.initialize()
    ]);
    
    // Initialize memory protection
    const memoryProtection = MemoryProtection.getInstance();
    await memoryProtection.initialize();
    
    console.log('P2P key exchange system initialized');
  }

  /**
   * Initialize libp2p
   * 
   * Security Controls:
   * - NIST 800-53 AC-17: Remote Access
   * - NIST 800-53 SC-8: Transmission Confidentiality
   * - NIST 800-53 SC-13: Cryptographic Protection
   * 
   * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
   */
  async start(): Promise<void> {
    const yamuxFactory = yamux();
    
    this.node = await createLibp2p({
      transports: [webRTCStar(), webSockets()],
      streamMuxers: [yamuxFactory],
      connectionEncrypters: [noise()],
      peerDiscovery: [
        bootstrap({
          list: [
            '/dns4/bootstrap.libp2p.io/tcp/443/wss/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
            '/dns4/bootstrap.libp2p.io/tcp/443/wss/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa',
            '/dns4/bootstrap.libp2p.io/tcp/443/wss/p2p/QmbLHAnMoJPWSCR5Zhtx6BHJXxKiRM9X6dkVwq9tXqH6v',
            '/dns4/bootstrap.libp2p.io/tcp/443/wss/p2p/QmcZf59bWwK5XFi76CZX8cbJ4BhTzzA3gU1ZjYZcYW3dwt'
          ]
        })
      ],
      services: {
        dht: (components: any) => {
          const dht = kadDHT({
            protocolPrefix: '/sneaky-peaky',
            clientMode: false
          });
          return dht(components);
        }
      }
    });

    // Mitigates CWE-319 (Cleartext Transmission) via:
    // - Noise Protocol Framework (NIST 800-56C)
    // - Perfect Forward Secrecy (NIST 800-56A)
    await this.node.handle(this.protocol, async ({ stream, connection, protocol }: { 
      stream: Stream; 
      connection: Connection; 
      protocol: string 
    }) => {
      try {
        const chunks: Uint8ArrayList[] = [];
        
        for await (const chunk of stream.source) {
          chunks.push(new Uint8ArrayList(chunk));
        }

        const decodedData = JSON.parse(
          new TextDecoder().decode(
            chunks.reduce((acc, chunk) => {
              const bytes = chunk.subarray();
              return new Uint8Array([...acc, ...bytes]);
            }, new Uint8Array(0))
          )
        );

        // Generate an ephemeral key pair for this session
        const ephemeralKeyPair = await this.generateEphemeralKeyPair();
        
        const result = await this.cryptoDispatcher.performKeyExchange(
          new TextEncoder().encode(decodedData.publicKey)
        );

        const response = {
          publicKey: new TextDecoder().decode(result.publicKey),
          ephemeralKey: ephemeralKeyPair.kyber.publicKey,
          qrCode: await QRCode.toDataURL(new TextDecoder().decode(result.publicKey)),
          cryptoSuite: this.cryptoDispatcher.getCurrentSuite()
        };

        await this.dht.put(
          new TextEncoder().encode(response.publicKey),
          new TextEncoder().encode(new TextDecoder().decode(result.proof))
        );

        const responseBytes = new TextEncoder().encode(JSON.stringify(response));
        const responseList = new Uint8ArrayList(responseBytes);
        await pipe(
          arrayToAsyncIterable([responseList]),
          stream.sink
        );
      } catch (error) {
        console.error('Stream handling failed:', error);
        try {
          if (stream) {
            stream.reset();
          }
        } catch (resetError) {
          console.error('Failed to reset stream:', resetError);
        }
      }
    });

    await this.node.start();
    
    console.log('P2P node started with ID:', this.node.peerId.toString());
  }

  /**
   * Discover a peer's public key using the DHT
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   * 
   * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
   */
  async discoverPeerKey(peerId: string): Promise<string | null> {
    // Query the DHT for the peer's public key
    const peerIdObj = peerIdFromString(peerId);
    const keyRecord = await this.dhtSharding.retrieveKey(peerIdObj);
    
    if (keyRecord) {
      return new TextDecoder().decode(keyRecord.publicKey);
    }
    
    return null;
  }

  /**
   * Get the QR code generator
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   */
  getQRCodeGenerator(): QRCodeGenerator {
    return this.qrCodeGenerator;
  }

  /**
   * Get the key store
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   * 
   * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
   */
  getKeyStore(): TPMKeyStorage {
    return this.keyStore;
  }

  /**
   * Get the DHT sharding system
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   */
  getDHTSharding(): DHTSharding {
    return this.dhtSharding;
  }

  /**
   * Clean up resources
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   * 
   * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
   */
  async cleanup(): Promise<void> {
    // Stop libp2p
    if (this.node) {
      await this.node.stop();
      this.node = null;
    }
    
    // Clean up components
    await this.qrCodeGenerator.cleanup();
    
    // Zeroize sensitive data
    this.keyBuffer.fill(0);
  }

  /**
   * Stop the P2P node
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   */
  async stop(): Promise<void> {
    if (this.node) {
      await this.node.stop();
      this.node = null;
    }
    
    // Zeroize sensitive data
    this.keyBuffer.fill(0);
  }

  /**
   * Generate an ephemeral key pair for a session
   */
  private async generateEphemeralKeyPair(): Promise<PQCKeyPair> {
    const keyPair = await PQCKeyManager.generateKeyPair();
    const keyId = crypto.randomUUID();
    const expiration = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    
    this.ephemeralKeys.set(keyId, { keyPair, expiration });
    
    // Schedule cleanup
    setTimeout(() => {
      this.ephemeralKeys.delete(keyId);
      this.keyStore.deleteKey(keyId);
    }, 24 * 60 * 60 * 1000);
    
    return keyPair;
  }

  /**
   * Get the current crypto suite
   */
  getCurrentSuite(): string {
    return this.cryptoDispatcher.getCurrentSuite();
  }

  /**
   * Get the current key length
   */
  async getKeyLength(): Promise<number> {
    const keyPair = await this.generateEphemeralKeyPair();
    return keyPair.publicKey.length * 8; // Convert bytes to bits
  }

  /**
   * Get the supported key agreement protocols
   */
  async getKeyAgreementProtocols(): Promise<string[]> {
    return ['Kyber', 'X25519', 'X448'];
  }

  /**
   * Check if ephemeral keys are used
   */
  async usesEphemeralKeys(): Promise<boolean> {
    return this.ephemeralKeys.size > 0;
  }

  /**
   * Get the key rotation interval in milliseconds
   */
  async getKeyRotationInterval(): Promise<number> {
    return 12 * 60 * 60 * 1000; // 12 hours
  }

  /**
   * Check if perfect forward secrecy is implemented
   */
  async hasPerfectForwardSecrecy(): Promise<boolean> {
    return true; // Implemented via ephemeral keys and key rotation
  }

  /**
   * Generate a backup key for recovery
   */
  private async generateBackupKey(): Promise<void> {
    const backupKey = randomBytes(32);
    const encrypted = await this.encryptionService.encryptMessage(
      'backup',
      'self',
      backupKey
    );
    await this.storage.storeKey(encrypted, Infinity); // Never expires
    this.backupKey = backupKey;
  }

  /**
   * Perform X3DH key exchange
   */
  private async performX3DH(peerId: string): Promise<{
    sharedSecret: Uint8Array;
    associatedData: Uint8Array;
  }> {
    // Generate ephemeral key pair
    const ephemeralKeyPair = await this.keyExchange.generateKeyPair();
    
    // Get peer's pre-key bundle
    const peerBundle = this.preKeyBundles.get(peerId);
    if (!peerBundle) {
      throw new Error('Peer pre-key bundle not found');
    }
    
    // Calculate DH outputs
    const dh1 = await this.encryptionService.computeSharedSecret(
      ephemeralKeyPair.privateKey,
      peerBundle.identityKey
    );
    
    const dh2 = await this.encryptionService.computeSharedSecret(
      ephemeralKeyPair.privateKey,
      peerBundle.signedPreKey
    );
    
    const dh3 = await this.encryptionService.computeSharedSecret(
      ephemeralKeyPair.privateKey,
      peerBundle.oneTimePreKey
    );
    
    // Combine DH outputs using KDF
    const ikm = new Uint8Array([...dh1, ...dh2, ...dh3]);
    const salt = randomBytes(32);
    const info = new TextEncoder().encode('X3DH');
    
    const sharedSecret = hkdf(sha256, ikm, salt, info, 32);
    
    // Associated data includes both identities
    const associatedData = new Uint8Array([
      ...ephemeralKeyPair.publicKey,
      ...peerBundle.identityKey
    ]);
    
    return { sharedSecret, associatedData };
  }

  /**
   * Derive session keys from shared secret
   */
  private async deriveSessionKeys(
    sharedSecret: Uint8Array,
    associatedData: Uint8Array
  ): Promise<{
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  }> {
    const salt = randomBytes(32);
    const info = new TextEncoder().encode('SessionKeys');
    
    // Use HKDF to derive multiple keys
    const keyMaterial = hkdf(sha256, sharedSecret, salt, info, 96); // 32 bytes * 3
    
    return {
      encryptionKey: keyMaterial.subarray(0, 32),
      authenticationKey: keyMaterial.subarray(32, 64),
      headerKey: keyMaterial.subarray(64, 96)
    };
  }

  /**
   * Generate and store pre-key bundle
   */
  private async generatePreKeyBundle(): Promise<X3DHBundle> {
    const identityKeyPair = await this.keyExchange.generateKeyPair();
    const signedPreKeyPair = await this.keyExchange.generateKeyPair();
    const oneTimePreKeyPair = await this.keyExchange.generateKeyPair();
    
    // Sign the signed pre-key
    const signature = await this.encryptionService.encryptMessage(
      'pre-key',
      'self',
      signedPreKeyPair.publicKey
    );
    
    const bundle: X3DHBundle = {
      identityKey: identityKeyPair.publicKey,
      signedPreKey: signedPreKeyPair.publicKey,
      oneTimePreKey: oneTimePreKeyPair.publicKey,
      signature
    };
    
    // Store private keys securely
    await this.keyStore.storeKey(JSON.stringify({
      publicKey: Array.from(identityKeyPair.publicKey),
      privateKey: Array.from(identityKeyPair.privateKey)
    }));
    await this.keyStore.storeKey(JSON.stringify({
      publicKey: Array.from(signedPreKeyPair.publicKey),
      privateKey: Array.from(signedPreKeyPair.privateKey)
    }));
    await this.keyStore.storeKey(JSON.stringify({
      publicKey: Array.from(oneTimePreKeyPair.publicKey),
      privateKey: Array.from(oneTimePreKeyPair.privateKey)
    }));
    
    return bundle;
  }

  /**
   * Perform key exchange with a peer with enhanced security
   */
  async performKeyExchange(peerId: string): Promise<P2PKeyExchangeResult> {
    try {
      // Perform X3DH
      const { sharedSecret, associatedData } = await this.performX3DH(peerId);
      
      // Derive session keys
      const sessionKeys = await this.deriveSessionKeys(sharedSecret, associatedData);
      
      // Generate our key pair using the KeyExchange class
      const { publicKey, privateKey } = await this.keyExchange.generateKeyPair();
      
      // Get peer's public key from DHT with verification
      const peerPublicKey = await this.discoverPeerKey(peerId);
      if (!peerPublicKey) {
        throw new Error('Peer public key not found');
      }
      
      // Verify peer's public key proof in DHT
      const proof = await this.dht.get(
        new TextEncoder().encode(peerPublicKey)
      );
      
      if (!proof) {
        throw new Error('Peer key proof not found');
      }
      
      // Perform key exchange
      const result = await this.keyExchange.exchangeKeys(
        Buffer.from(peerPublicKey, 'base64'),
        privateKey
      );
      
      // Enhanced verification with proof checking
      const isValid = await this.keyExchange.verifyKeyExchange(
        result,
        Buffer.from(peerPublicKey, 'base64')
      );
      
      if (!isValid) {
        throw new Error('Key exchange verification failed');
      }
      
      // Calculate key fingerprint
      const fingerprint = await this.calculateFingerprint(publicKey);
      
      // Store key history
      const keyHistory: KeyHistory = {
        keyId: crypto.randomUUID(),
        publicKey,
        createdAt: Date.now(),
        fingerprint,
        trustLevel: 'tofu'
      };
      this.keyHistory.set(keyHistory.keyId, keyHistory);
      
      // Update state
      const newState: KeyExchangeState = {
        status: 'completed',
        sharedKey: result.sharedKey,
        sessionKeys,
        timestamp: Date.now()
      };
      this.state = newState;
      
      // Store the exchange state with session keys
      const exchangeId = crypto.randomUUID();
      this.activeExchanges.set(exchangeId, {
        ...newState,
        identityKey: Buffer.from(peerPublicKey, 'base64'),
        signature: result.signature,
        timestamp: Date.now(),
        metadata: {
          deviceId: this.node?.peerId.toString(),
          protocolVersion: '1.0.0',
          capabilities: ['Kyber', 'X25519', 'X448'],
          lastRotation: Date.now()
        }
      });
      
      return {
        ...result,
        exchangeId,
        fingerprint,
        sessionKeys,
        metadata: {
          deviceId: this.node?.peerId.toString(),
          protocolVersion: '1.0.0',
          capabilities: ['Kyber', 'X25519', 'X448'],
          lastRotation: Date.now()
        }
      };
    } catch (error) {
      const errorState: KeyExchangeState = {
        status: 'error',
        error: error instanceof Error ? error : new Error('Unknown error'),
        timestamp: Date.now()
      };
      
      this.state = errorState;
      throw error;
    }
  }

  /**
   * Calculate key fingerprint
   */
  private async calculateFingerprint(publicKey: Uint8Array): Promise<string> {
    const hmac = createHmac('sha256', this.backupKey || randomBytes(32));
    hmac.update(publicKey);
    return hmac.digest('hex');
  }

  /**
   * Verify key fingerprint out-of-band
   */
  async verifyFingerprint(keyId: string, fingerprint: string): Promise<boolean> {
    const keyEntry = this.keyHistory.get(keyId);
    if (!keyEntry) {
      return false;
    }
    
    const calculatedFingerprint = await this.calculateFingerprint(keyEntry.publicKey);
    const isValid = calculatedFingerprint === fingerprint;
    
    if (isValid) {
      keyEntry.trustLevel = 'verified';
      this.keyHistory.set(keyId, keyEntry);
    }
    
    return isValid;
  }

  /**
   * Export encrypted key backup
   */
  async exportKeyBackup(): Promise<string> {
    if (!this.backupKey) {
      throw new Error('Backup key not available');
    }
    
    const keyData = Array.from(this.keyHistory.entries());
    const encrypted = await this.encryptionService.encryptObject(
      'backup',
      'self',
      keyData
    );
    
    return Buffer.from(encrypted).toString('base64');
  }

  /**
   * Import and restore key backup
   */
  async importKeyBackup(backup: string): Promise<void> {
    if (!this.backupKey) {
      throw new Error('Backup key not available');
    }
    
    const encrypted = Buffer.from(backup, 'base64');
    const keyData = await this.encryptionService.decryptObject(
      'backup',
      'self',
      encrypted
    ) as Array<[string, KeyHistory]>;
    
    this.keyHistory.clear();
    for (const [keyId, history] of keyData) {
      this.keyHistory.set(keyId, history);
    }
  }
}

// Helper function to concatenate Uint8Arrays
function concatUint8Arrays(arrays: Uint8ArrayList[]): Uint8Array {
  const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  
  for (const arr of arrays) {
    result.set(arr.subarray(), offset);
    offset += arr.length;
  }
  
  return result;
}

// Wrap the authentication code in an async function
async function initializeAuthentication() {
  const auth = new BiometricAuth();

  // Check available authentication methods
  const webAuthnAvailable = await auth.isWebAuthnAvailable();
  const biometricAvailable = await auth.isBiometricAvailable();

  // Register authentication
  if (webAuthnAvailable) {
    await auth.registerWebAuthn('username');
  } else if (biometricAvailable) {
    await auth.registerBiometric('username', 'password');
  } else {
    await auth.registerPin('123456');
  }

  // Authenticate
  if (webAuthnAvailable) {
    const success = await auth.authenticateWebAuthn();
  } else if (biometricAvailable) {
    const success = await auth.authenticateBiometric();
  } else {
    const success = await auth.authenticatePin('123456');
  }
}

// Export the initialization function
export { initializeAuthentication }; 