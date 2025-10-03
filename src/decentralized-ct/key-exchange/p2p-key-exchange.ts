/**
 * P2P Key Exchange Module
 * 
 * Implements decentralized key exchange using libp2p with the Noise Protocol.
 * Integrates QR code verification, DHT sharding, and zero-knowledge proofs.
 */

import { createLibp2p, Libp2p } from 'libp2p';
import { noise } from '@libp2p/noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { KeyStore } from './key-store';
import { ZeroKnowledgeProof } from './zero-knowledge-proof';
import { QRCodeGenerator } from './qr-code-generator';
import { DHTSharding } from './dht-sharding';

/**
 * Key Exchange Protocol Flow:
 * 
 * Initiator                     Responder
 *    |                            |
 *    |-- Key Exchange Request --->|
 *    |                            |
 *    |<-- Public Key Response ----|
 *    |                            |
 *    |-- Zero-Knowledge Proof --->|
 *    |                            |
 *    |<-- Verification Result ----|
 *    |                            |
 *    |-- QR Code Verification --->|
 *    |                            |
 *    |<-- Exchange Complete ------|
 */

export class P2PKeyExchange {
  private libp2p: Libp2p | null = null;
  private keyStore: KeyStore;
  private zeroKnowledgeProof: ZeroKnowledgeProof;
  private qrCodeGenerator: QRCodeGenerator;
  private dhtSharding: DHTSharding;
  private readonly protocol = '/sneaky-peaky/key-exchange/1.0.0';
  private readonly bootstrapNodes = [
    '/dns4/bootstrap-1.sneaky-peaky.com/tcp/443/wss/p2p/QmBootstrap1',
    '/dns4/bootstrap-2.sneaky-peaky.com/tcp/443/wss/p2p/QmBootstrap2'
  ];

  constructor() {
    this.keyStore = new KeyStore();
    this.zeroKnowledgeProof = new ZeroKnowledgeProof();
    this.qrCodeGenerator = new QRCodeGenerator();
    this.dhtSharding = new DHTSharding();
  }

  /**
   * Initialize the P2P key exchange system
   */
  async initialize(): Promise<void> {
    // Initialize libp2p
    await this.initializeLibp2p();
    
    // Initialize components
    await Promise.all([
      this.keyStore.initialize(),
      this.qrCodeGenerator.initialize(),
      this.dhtSharding.initialize()
    ]);
    
    // Set up protocol handler
    this.libp2p.handle(this.protocol, this.handleKeyExchange.bind(this));
    
    console.log('P2P key exchange system initialized');
  }

  /**
   * Initialize libp2p
   */
  private async initializeLibp2p(): Promise<void> {
    this.libp2p = await createLibp2p({
      addresses: {
        listen: ['/ip4/0.0.0.0/tcp/0']
      },
      transports: [
        // Add your preferred transports here
      ],
      streamMuxers: [
        mplex()
      ],
      connectionEncryption: [
        noise()
      ],
      peerDiscovery: [
        bootstrap({
          list: this.bootstrapNodes
        })
      ],
      services: {
        dht: kadDHT()
      }
    });

    // Start libp2p
    await this.libp2p.start();
  }

  /**
   * Initiate a key exchange with a peer
   */
  async initiateKeyExchange(peerId: string): Promise<void> {
    if (!this.libp2p) {
      throw new Error('P2P key exchange system not initialized');
    }

    // Generate a new key pair
    const keyPair = await this.keyStore.generateKeyPair();
    
    // Create a zero-knowledge proof
    const proof = await this.zeroKnowledgeProof.generateProof(
      keyPair.privateKey!,
      keyPair.publicKey
    );
    
    // Create a QR code for verification
    const qrCode = await this.qrCodeGenerator.generateQRCode(
      JSON.stringify({
        publicKey: keyPair.publicKey,
        proof: {
          commitment: Array.from(proof.commitment),
          challenge: Array.from(proof.challenge),
          response: Array.from(proof.response),
          salt: Array.from(proof.salt)
        }
      })
    );
    
    // Open a stream to the peer
    const stream = await this.libp2p.dial(peerId);
    const { stream: keyExchangeStream } = await stream.newStream(this.protocol);
    
    // Send the key exchange request
    const request = {
      type: 'key-exchange-request',
      publicKey: keyPair.publicKey,
      proof: {
        commitment: Array.from(proof.commitment),
        challenge: Array.from(proof.challenge),
        response: Array.from(proof.response),
        salt: Array.from(proof.salt)
      },
      qrCode
    };
    
    // Write the request to the stream
    const writer = keyExchangeStream.writable.getWriter();
    await writer.write(new TextEncoder().encode(JSON.stringify(request)));
    
    // Read the response
    const reader = keyExchangeStream.readable.getReader();
    const { value } = await reader.read();
    const response = JSON.parse(new TextDecoder().decode(value));
    
    // Handle the response
    if (response.type === 'key-exchange-response') {
      // Verify the peer's public key
      const isValid = await this.zeroKnowledgeProof.verifyProof(
        {
          commitment: new Uint8Array(response.proof.commitment),
          challenge: new Uint8Array(response.proof.challenge),
          response: new Uint8Array(response.proof.response),
          salt: new Uint8Array(response.proof.salt)
        },
        response.publicKey
      );
      
      if (isValid) {
        // Derive the shared secret
        const sharedSecret = await this.keyStore.deriveSharedSecret(
          keyPair.privateKey!,
          response.publicKey
        );
        
        // Store the peer's key
        await this.keyStore.storePeerKey(peerId, response.publicKey, sharedSecret);
        
        // Publish the public key to the DHT
        await this.dhtSharding.storeKey(keyPair.publicKey, {
          owner: this.libp2p.peerId.toString(),
          type: 'key-exchange',
          version: '1.0.0',
          capabilities: ['encryption', 'signing']
        });
      } else {
        throw new Error('Invalid key exchange response');
      }
    } else {
      throw new Error('Unexpected response type');
    }
  }

  /**
   * Handle an incoming key exchange request
   */
  private async handleKeyExchange({ stream }: { stream: any }): Promise<void> {
    // Read the request
    const reader = stream.readable.getReader();
    const { value } = await reader.read();
    const request = JSON.parse(new TextDecoder().decode(value));
    
    if (request.type === 'key-exchange-request') {
      // Generate a new key pair
      const keyPair = await this.keyStore.generateKeyPair();
      
      // Create a zero-knowledge proof
      const proof = await this.zeroKnowledgeProof.generateProof(
        keyPair.privateKey!,
        keyPair.publicKey
      );
      
      // Create a QR code for verification
      const qrCode = await this.qrCodeGenerator.generateQRCode(
        JSON.stringify({
          publicKey: keyPair.publicKey,
          proof: {
            commitment: Array.from(proof.commitment),
            challenge: Array.from(proof.challenge),
            response: Array.from(proof.response),
            salt: Array.from(proof.salt)
          }
        })
      );
      
      // Verify the peer's public key
      const isValid = await this.zeroKnowledgeProof.verifyProof(
        {
          commitment: new Uint8Array(request.proof.commitment),
          challenge: new Uint8Array(request.proof.challenge),
          response: new Uint8Array(request.proof.response),
          salt: new Uint8Array(request.proof.salt)
        },
        request.publicKey
      );
      
      if (isValid) {
        // Derive the shared secret
        const sharedSecret = await this.keyStore.deriveSharedSecret(
          keyPair.privateKey!,
          request.publicKey
        );
        
        // Store the peer's key
        await this.keyStore.storePeerKey(
          stream.remotePeer.toString(),
          request.publicKey,
          sharedSecret
        );
        
        // Send the response
        const response = {
          type: 'key-exchange-response',
          publicKey: keyPair.publicKey,
          proof: {
            commitment: Array.from(proof.commitment),
            challenge: Array.from(proof.challenge),
            response: Array.from(proof.response),
            salt: Array.from(proof.salt)
          },
          qrCode
        };
        
        const writer = stream.writable.getWriter();
        await writer.write(new TextEncoder().encode(JSON.stringify(response)));
        
        // Publish the public key to the DHT
        await this.dhtSharding.storeKey(keyPair.publicKey, {
          owner: this.libp2p!.peerId.toString(),
          type: 'key-exchange',
          version: '1.0.0',
          capabilities: ['encryption', 'signing']
        });
      } else {
        // Send an error response
        const response = {
          type: 'key-exchange-error',
          error: 'Invalid proof'
        };
        
        const writer = stream.writable.getWriter();
        await writer.write(new TextEncoder().encode(JSON.stringify(response)));
      }
    }
  }

  /**
   * Discover a peer's public key using the DHT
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
   */
  getQRCodeGenerator(): QRCodeGenerator {
    return this.qrCodeGenerator;
  }

  /**
   * Get the key store
   */
  getKeyStore(): KeyStore {
    return this.keyStore;
  }

  /**
   * Get the DHT sharding system
   */
  getDHTSharding(): DHTSharding {
    return this.dhtSharding;
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    // Stop libp2p
    if (this.libp2p) {
      await this.libp2p.stop();
      this.libp2p = null;
    }
    
    // Clean up components
    this.qrCodeGenerator.cleanup();
  }
} 