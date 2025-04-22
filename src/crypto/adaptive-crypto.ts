/**
 * @fileoverview Adaptive Crypto System
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */

import { DeviceProfiler, DeviceTier } from './device-profiler';
import { createHmac } from 'crypto';
import { sha256, sha512 } from '@noble/hashes/sha2';
import { ed25519 } from '@noble/curves/ed25519';
import { x25519 } from '@noble/curves/ed25519';

/**
 * @interface CryptoProfile
 * @description Crypto algorithm configuration for device tier
 */
interface CryptoProfile {
  keyExchange: string;
  encryption: string;
  signature: string;
  hash: string;
  keySize: number;
}

/**
 * @interface WASMModule
 * @description WASM module interface
 */
interface WASMModule {
  generateKeyPair(): Promise<CryptoKeyPair>;
  encrypt(data: Uint8Array, key: CryptoKey): Promise<Uint8Array>;
}

interface EphemeralKeyPair {
  publicKey: CryptoKey | Uint8Array;
  privateKey: CryptoKey | Uint8Array;
  timestamp: number;
}

/**
 * @class AdaptiveCrypto
 * @description Implements device-adaptive cryptographic operations
 */
export class AdaptiveCrypto {
  private deviceProfiler: DeviceProfiler;
  private cryptoProfiles: Map<DeviceTier, CryptoProfile>;
  private ephemeralKeys: Map<string, EphemeralKeyPair>;
  private keyRotationInterval: number;
  private wasmModule: WASMModule | null;

  constructor() {
    this.deviceProfiler = new DeviceProfiler();
    this.ephemeralKeys = new Map();
    this.keyRotationInterval = 3600000; // 1 hour
    this.cryptoProfiles = this.initializeCryptoProfiles();
    this.wasmModule = null;
    this.initializeWASM();
  }

  /**
   * Initialize crypto profiles for each device tier
   */
  private initializeCryptoProfiles(): Map<DeviceTier, CryptoProfile> {
    return new Map([
      [DeviceTier.TIER_1, {
        keyExchange: 'X25519',
        encryption: 'AES-256-GCM',
        signature: 'Ed25519',
        hash: 'SHA-512',
        keySize: 256
      }],
      [DeviceTier.TIER_2, {
        keyExchange: 'X25519',
        encryption: 'AES-256-GCM',
        signature: 'HMAC-SHA-512',
        hash: 'SHA-384',
        keySize: 256
      }],
      [DeviceTier.TIER_3, {
        keyExchange: 'X25519',
        encryption: 'AES-256-GCM',
        signature: 'HMAC-SHA-256',
        hash: 'SHA-256',
        keySize: 256
      }]
    ]);
  }

  /**
   * Initialize WASM module with SIMD support
   */
  private async initializeWASM(): Promise<void> {
    try {
      // Load WASM module with SIMD support
      const response = await fetch('/crypto.wasm');
      const wasmBytes = await response.arrayBuffer();
      const wasm = await WebAssembly.instantiate(wasmBytes, {
        env: {
          memory: new WebAssembly.Memory({ initial: 256 }),
          table: new WebAssembly.Table({ initial: 0, element: 'anyfunc' })
        }
      });
      this.wasmModule = wasm.instance.exports as unknown as WASMModule;
    } catch (error) {
      console.error('WASM initialization failed:', error);
    }
  }

  /**
   * Get crypto profile for current device
   */
  getCryptoProfile(): CryptoProfile {
    const profile = this.deviceProfiler.getProfile();
    return this.cryptoProfiles.get(profile.tier)!;
  }

  /**
   * Generate key pair using device-appropriate algorithm
   */
  async generateKeyPair(): Promise<CryptoKeyPair> {
    const profile = this.getCryptoProfile();
    
    if (this.wasmModule && profile.keyExchange === 'X25519+Kyber') {
      // Use WASM SIMD-accelerated key generation
      return this.wasmModule.generateKeyPair();
    }

    // Fallback to Web Crypto API
    const algorithm = this.getKeyAlgorithm(profile);
    const keyPair = await crypto.subtle.generateKey(algorithm, true, ['deriveKey']);
    if (!('privateKey' in keyPair)) {
      throw new Error('Failed to generate key pair');
    }
    return keyPair as CryptoKeyPair;
  }

  /**
   * Get key algorithm based on profile
   */
  private getKeyAlgorithm(profile: CryptoProfile): AlgorithmIdentifier {
    switch (profile.keyExchange) {
      case 'X25519+Kyber':
        return { name: 'ECDH', namedCurve: 'X25519' } as EcKeyGenParams;
      case 'X25519':
        return { name: 'ECDH', namedCurve: 'X256' } as EcKeyGenParams;
      case 'RSA-2048':
        return {
          name: 'RSA-PSS',
          modulusLength: 2048,
          publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
          hash: 'SHA-256'
        } as RsaHashedKeyGenParams;
      default:
        throw new Error('Unsupported key algorithm');
    }
  }

  /**
   * Encrypt data using device-appropriate algorithm
   */
  async encrypt(data: Uint8Array, key: CryptoKey): Promise<Uint8Array> {
    const profile = this.getCryptoProfile();
    
    if (this.wasmModule && profile.encryption === 'AES-256-GCM') {
      // Use WASM SIMD-accelerated encryption
      return this.wasmModule.encrypt(data, key);
    }

    // Fallback to Web Crypto API
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      {
        name: profile.encryption,
        iv
      } as AesGcmParams,
      key,
      data
    );
    
    // Combine IV and encrypted data
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encrypted), iv.length);
    
    return result;
  }

  public async signMessage(
    message: Uint8Array,
    importance: 'critical' | 'standard' | 'low'
  ): Promise<Uint8Array> {
    const deviceTier = await this.deviceProfiler.getDeviceTier();
    const profile = this.cryptoProfiles.get(deviceTier)!;

    if (importance === 'critical' && deviceTier === DeviceTier.TIER_1) {
      // Use Ed25519 for critical messages on high-end devices
      const privateKey = await this.getCurrentKey();
      return ed25519.sign(message, privateKey);
    } else {
      // Use HMAC for standard and low importance messages
      const hmac = createHmac(profile.signature, await this.getCurrentKey());
      return hmac.update(message).digest();
    }
  }

  public async verifyMessage(
    message: Uint8Array,
    signature: Uint8Array,
    importance: 'critical' | 'standard' | 'low'
  ): Promise<boolean> {
    const deviceTier = await this.deviceProfiler.getDeviceTier();
    const profile = this.cryptoProfiles.get(deviceTier)!;

    if (importance === 'critical' && deviceTier === DeviceTier.TIER_1) {
      const publicKey = await this.getCurrentPublicKey();
      return ed25519.verify(signature, message, publicKey);
    } else {
      const hmac = createHmac(profile.signature, await this.getCurrentKey());
      const expectedSignature = hmac.update(message).digest();
      return this.constantTimeCompare(signature, expectedSignature);
    }
  }

  private async getCurrentKey(): Promise<Uint8Array> {
    const now = Date.now();
    const keyId = Math.floor(now / this.keyRotationInterval).toString();
    
    if (!this.ephemeralKeys.has(keyId)) {
      // Generate new key pair
      const keyPair = await this.generateKeyPair();
      this.ephemeralKeys.set(keyId, {
        ...keyPair,
        timestamp: now
      });
      
      // Clean up old keys
      this.cleanupOldKeys();
    }
    
    return this.ephemeralKeys.get(keyId)!.privateKey as Uint8Array;
  }

  private async getCurrentPublicKey(): Promise<Uint8Array> {
    const now = Date.now();
    const keyId = Math.floor(now / this.keyRotationInterval).toString();
    
    if (!this.ephemeralKeys.has(keyId)) {
      await this.getCurrentKey(); // This will generate the key pair if needed
    }
    
    return this.ephemeralKeys.get(keyId)!.publicKey as Uint8Array;
  }

  private cleanupOldKeys(): void {
    const now = Date.now();
    for (const [keyId, keyPair] of this.ephemeralKeys.entries()) {
      if (now - keyPair.timestamp > this.keyRotationInterval * 2) {
        this.ephemeralKeys.delete(keyId);
      }
    }
  }

  private constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
} 