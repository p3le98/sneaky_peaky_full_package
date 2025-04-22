/**
 * Mock implementations of key exchange classes for testing
 */
import { vi } from 'vitest';
import type { PeerId } from '@libp2p/interface-peer-id';
import type { KeyMetadata, KeyRecord as OriginalKeyRecord } from '../../js/key-exchange/types';

/**
 * Mock P2PKeyExchange
 */
export class P2PKeyExchange {
  private peerKeys: Map<string, PeerKey> = new Map();
  private started: boolean = false;

  constructor(private config: any = {}) {
    // Default constructor
  }

  async start(): Promise<void> {
    this.started = true;
  }

  async stop(): Promise<void> {
    this.started = false;
  }

  async connectToPeer(peerAddr: string): Promise<void> {
    // Mock implementation
  }

  async initiateKeyExchange(peerId: string, publicKey: Uint8Array): Promise<void> {
    this.storePeerKey(peerId, {
      publicKey,
      verified: false,
      timestamp: Date.now(),
      qrVerified: false
    });
  }

  private storePeerKey(peerId: string, key: PeerKey): void {
    this.peerKeys.set(peerId, key);
  }

  getPeerKey(peerId: string): PeerKey | undefined {
    return this.peerKeys.get(peerId);
  }

  isStarted(): boolean {
    return this.started;
  }
}

/**
 * Mock QRCodeGenerator
 */
export class QRCodeGenerator {
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async generateQRCode(data: string, options: any = {}): Promise<string> {
    return `data:image/png;base64,${btoa(data)}`;
  }

  async generateAnimatedQRCode(data: string[], options: any = {}): Promise<string[]> {
    return data.map(frame => `data:image/png;base64,${btoa(frame)}`);
  }

  startAnimation(frames: string[], element: any, options: any = {}): void {
    // Mock animation
  }

  stopAnimation(): void {
    // Stop mock animation
  }

  cleanup(): void {
    this.initialized = false;
  }

  isInitialized(): boolean {
    return this.initialized;
  }
}

/**
 * Mock DHTSharding
 */
export class DHTSharding {
  private initialized: boolean = false;
  private keys: Map<string, KeyRecord> = new Map();

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async storeKey(publicKey: string, metadata: Partial<KeyMetadata>): Promise<void> {
    const keyHash = this.hashKey(publicKey);
    
    // Add required fields to metadata to satisfy KeyMetadata interface
    const fullMetadata: KeyMetadata = {
      algorithm: metadata.algorithm || 'ed25519',
      keySize: metadata.keySize || 256,
      purpose: metadata.purpose || ['authentication'],
      version: metadata.version || '1.0.0',
      ...metadata
    };
    
    const keyRecord: KeyRecord = {
      key: publicKey,
      hash: keyHash,
      metadata: fullMetadata,
      timestamp: Date.now(),
      ttl: 7 * 24 * 60 * 60 * 1000 // 7 days
    };
    
    this.keys.set(keyHash, keyRecord);
  }

  async retrieveKey(keyHash: string): Promise<KeyRecord | null> {
    return this.keys.get(keyHash) || null;
  }

  private hashKey(key: string): string {
    // Simple mock hash function for testing
    return `hash_${key}`;
  }

  isInitialized(): boolean {
    return this.initialized;
  }
}

/**
 * Mock LightweightAuth (formerly ZeroKnowledgeProof)
 */
export class LightweightAuth {
  async generateProof(privateKey: Uint8Array, publicKey: string): Promise<AuthProof> {
    return {
      nonce: crypto.getRandomValues(new Uint8Array(16)),
      timestamp: Date.now(),
      signature: new Uint8Array(64)
    };
  }

  async verifyProof(proof: AuthProof, publicKey: string, privateKey: Uint8Array): Promise<boolean> {
    return true;
  }
}

/**
 * Mock KeyStore
 */
export class KeyStore {
  private keys: Map<string, any> = new Map();
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async storeKey(key: any): Promise<void> {
    this.keys.set(key.id, key);
  }

  async getKey(keyId: string): Promise<any | null> {
    return this.keys.get(keyId) || null;
  }

  async deleteKey(keyId: string): Promise<boolean> {
    return this.keys.delete(keyId);
  }

  isInitialized(): boolean {
    return this.initialized;
  }
}

// Type definitions
interface PeerKey {
  publicKey: Uint8Array;
  verified: boolean;
  timestamp: number;
  qrVerified: boolean;
}

interface KeyRecord {
  key: string;
  hash: string;
  metadata: KeyMetadata;
  timestamp: number;
  ttl: number;
}

interface AuthProof {
  nonce: Uint8Array;
  timestamp: number;
  signature: Uint8Array;
} 