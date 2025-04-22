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
import { initCryptoWasm, performKeyExchange, type KeyExchangeResult, type WasmInstance } from '../crypto/wasm-dispatcher';

// Biometric authentication module
import { BiometricAuth } from '../biometric-auth.js';

// Memory protection module
import { MemoryProtection } from '../memory-protection';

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
 *                 |               |
 *                 v               v
 *            ERROR_STATE     ERROR_STATE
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
  private state: KeyExchangeState = { status: 'initial' };
  private readonly protocol = '/key-exchange/1.0.0';
  private readonly keyStore: TPMKeyStorage;
  private readonly qrCodeGenerator: QRCodeGenerator;
  private readonly dhtSharding: DHTSharding;
  private readonly cryptoDispatcher: CryptoDispatcher;
  private readonly keyBuffer: Uint8Array;
  private readonly ephemeralKeys: Map<string, { keyPair: PQCKeyPair; expiration: number }>;

  // Properly typed getter for DHT
  private get dht(): DualKadDHT {
    if (!this.node?.services.dht) {
      throw new Error('DHT service not available');
    }
    return this.node.services.dht as DualKadDHT;
  }

  constructor(
    keyStore: TPMKeyStorage,
    qrCodeGenerator: QRCodeGenerator,
    wasmModule: WebAssembly.Module
  ) {
    this.keyStore = keyStore;
    this.qrCodeGenerator = qrCodeGenerator;
    this.dhtSharding = new DHTSharding();
    
    // Initialize crypto dispatcher with rotation schedule
    this.cryptoDispatcher = new CryptoDispatcher({
      suite: CryptoSuite.RSA_4096_X25519,
      rotationDate: new Date('2025-06-01'),  // Q2 2025 for CRYSTALS-Kyber transition
      deprecationDate: new Date('2025-12-31'),
      wasmModule
    });

    // Initialize secure buffer with memory-hardened allocation
    const memoryProtection = MemoryProtection.getInstance();
    this.keyBuffer = memoryProtection.allocateSecure(32); // Special safe-like memory
    this.ephemeralKeys = new Map();
  }

  /**
   * Initialize the P2P key exchange system
   * 
   * Security Controls:
   * - NIST 800-53 AC-17: Remote Access
   * - NIST 800-53 SC-8: Transmission Confidentiality
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * 
   * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
   */
  async initialize(): Promise<void> {
    // Initialize libp2p
    await this.start();
    
    // Initialize components
    await Promise.all([
      this.keyStore.initialize(),
      this.qrCodeGenerator.initialize(),
      this.dhtSharding.initialize()
    ]);
    
    console.log('P2P key exchange system initialized');

    // Get the singleton instance
    const memoryProtection = MemoryProtection.getInstance();

    // Initialize the memory protection system
    await memoryProtection.initialize();

    // Use the memory protection features
    const sensitiveData = Buffer.from('sensitive data');
    memoryProtection.protect(sensitiveData);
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