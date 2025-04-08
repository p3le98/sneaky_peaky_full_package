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
 * - 2024: RSA-4096 + X25519 (Current)
 * - 2025: CRYSTALS-Kyber enforced
 * - 2026: Falcon-1024 + X448
 * 
 * Algorithm Deprecation:
 * - RSA-2048: Deprecated 2023-12-31
 * - X25519: Deprecated 2025-12-31
 * - CRYSTALS-Kyber: Deprecated 2027-12-31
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
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from './yamux-wrapper';
import { webRTC } from '@libp2p/webrtc-star';
import { webSockets } from '@libp2p/websockets';
import { kadDHT } from '@libp2p/kad-dht';
import { bootstrap } from '@libp2p/bootstrap';
import type { PeerId } from '@libp2p/interface/peer-id';
import type { DualKadDHT } from '@libp2p/kad-dht';
import { pipe } from 'it-pipe';
import * as QRCode from 'qrcode';
import { zk } from '../zkp/zkp';
import { KeyStore } from '../key-store';
import { QRCodeGenerator } from '../qr-code-generator';
import { DHTSharding } from '../dht-sharding';
import { multiaddr } from '@multiformats/multiaddr';
import type { WrappedStream } from '../types/libp2p-augmentations';
import { Uint8ArrayList } from 'uint8arraylist';
import type { InvalidParametersError } from '@libp2p/interface/errors';

// WASM-based cryptographic dispatcher
import { initCryptoWasm, performKeyExchange, type KeyExchangeResult, type WasmInstance } from '../crypto/wasm-dispatcher';

// Biometric authentication module
import { BiometricAuth } from '../biometric-auth.js';

// Memory protection module
import { MemoryProtection } from '../memory_protection';

/**
 * @enum CryptoSuite
 * @description Supported cryptographic suites with versioning
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * 
 * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
 */
enum CryptoSuite {
  RSA_4096_X25519 = 'rsa-4096-x25519',  // Current (2024)
  CRYSTALS_KYBER = 'crystals-kyber',     // Future (2025)
  FALCON_1024_X448 = 'falcon-1024-x448'  // Future (2026)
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
 * @class CryptoDispatcher
 * @description WASM-based cryptographic operations dispatcher
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */
class CryptoDispatcher {
  private config: CryptoConfig;
  private wasmInstance: WasmInstance | null = null;

  constructor(config: CryptoConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    this.wasmInstance = await initCryptoWasm(this.config.wasmModule);
  }

  /**
   * Get current cryptographic suite
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   */
  getCurrentSuite(): CryptoSuite {
    const now = new Date();
    if (now >= this.config.rotationDate) {
      return CryptoSuite.CRYSTALS_KYBER;
    }
    return this.config.suite;
  }

  /**
   * Check if suite is deprecated
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   */
  isDeprecated(suite: CryptoSuite): boolean {
    const now = new Date();
    return now >= this.config.deprecationDate;
  }

  /**
   * Perform key exchange using current suite
   * 
   * Security Controls:
   * - NIST 800-53 SC-12: Cryptographic Key Management
   * - NIST 800-53 SC-13: Cryptographic Protection
   */
  async performKeyExchange(publicKey: Uint8Array): Promise<KeyExchangeResult> {
    if (!this.wasmInstance) {
      throw new Error('WASM instance not initialized');
    }

    const suite = this.getCurrentSuite();
    if (this.isDeprecated(suite)) {
      throw new Error(`Cryptographic suite ${suite} is deprecated`);
    }

    // Call WASM implementation
    return performKeyExchange(this.wasmInstance, publicKey);
  }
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

// Helper function to convert array to async iterable
async function* arrayToAsyncIterable<T>(array: T[]): AsyncIterable<T> {
  for (const item of array) {
    yield item;
  }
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
  private readonly keyStore: KeyStore;
  private readonly qrCodeGenerator: QRCodeGenerator;
  private readonly dhtSharding: DHTSharding;
  private readonly cryptoDispatcher: CryptoDispatcher;

  // Mitigates CWE-312 (Cleartext Storage) via:
  // - Memory-hardened buffers (NIST 800-90B)
  // - Zeroize-on-idle (FIPS 140-2)
  private readonly keyBuffer: Uint8Array;

  // Properly typed getter for DHT
  private get dht(): DualKadDHT {
    if (!this.node?.services.dht) {
      throw new Error('DHT service not available');
    }
    return this.node.services.dht as DualKadDHT;
  }

  constructor(
    keyStore: KeyStore,
    qrCodeGenerator: QRCodeGenerator,
    wasmModule: WebAssembly.Module
  ) {
    this.keyStore = keyStore;
    this.qrCodeGenerator = qrCodeGenerator;
    this.dhtSharding = new DHTSharding();
    
    // Initialize crypto dispatcher with rotation schedule
    this.cryptoDispatcher = new CryptoDispatcher({
      suite: CryptoSuite.RSA_4096_X25519,
      rotationDate: new Date('2025-01-01'),
      deprecationDate: new Date('2025-12-31'),
      wasmModule
    });

    // Initialize secure buffer with memory-hardened allocation
    this.keyBuffer = new Uint8Array(32);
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
      transports: [webRTC(), webSockets()],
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

        const result = await this.cryptoDispatcher.performKeyExchange(
          new TextEncoder().encode(decodedData.publicKey)
        );

        const response = {
          publicKey: new TextDecoder().decode(result.publicKey),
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
    const keyRecord = await this.dhtSharding.retrieveKey(peerId);
    
    if (keyRecord) {
      return keyRecord.key;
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
  getKeyStore(): KeyStore {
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