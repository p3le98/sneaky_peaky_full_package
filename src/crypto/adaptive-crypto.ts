/**
 * @fileoverview Adaptive Crypto System
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */

import { DeviceProfiler, DeviceTier } from './device-profiler';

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

/**
 * @class AdaptiveCrypto
 * @description Implements device-adaptive cryptographic operations
 */
export class AdaptiveCrypto {
  private profiler: DeviceProfiler;
  private wasmModule: WASMModule | null;
  private profiles: Map<DeviceTier, CryptoProfile>;

  constructor() {
    this.profiler = new DeviceProfiler();
    this.profiles = this.initializeProfiles();
    this.wasmModule = null;
    this.initializeWASM();
  }

  /**
   * Initialize crypto profiles for each device tier
   */
  private initializeProfiles(): Map<DeviceTier, CryptoProfile> {
    return new Map([
      [DeviceTier.TIER_1, {
        keyExchange: 'X25519+Kyber',
        encryption: 'AES-256-GCM',
        signature: 'Ed25519',
        hash: 'SHA-512',
        keySize: 256
      }],
      [DeviceTier.TIER_2, {
        keyExchange: 'X25519',
        encryption: 'AES-128-GCM',
        signature: 'Ed25519',
        hash: 'SHA-256',
        keySize: 128
      }],
      [DeviceTier.TIER_3, {
        keyExchange: 'RSA-2048',
        encryption: 'AES-128-CBC',
        signature: 'RSA-PSS',
        hash: 'SHA-256',
        keySize: 128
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
    const profile = this.profiler.getProfile();
    return this.profiles.get(profile.tier)!;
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
        return { name: 'ECDH', namedCurve: 'X25519' } as EcKeyGenParams;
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
} 