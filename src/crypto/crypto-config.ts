/**
 * @fileoverview Simplified Cryptographic Configuration
 * 
 * Security Controls:
 * - NIST 800-53 SC-13: Cryptographic Protection
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

/**
 * @enum CryptoAlgorithm
 * @description Supported cryptographic algorithms
 */
export enum CryptoAlgorithm {
  // Key exchange
  X25519 = 'X25519',
  KYBER_768 = 'KYBER-768',
  X25519_KYBER = 'X25519+KYBER-768', // Hybrid for post-quantum
  
  // Encryption
  AES_256_GCM = 'AES-256-GCM',
  CHACHA20_POLY1305 = 'CHACHA20-POLY1305',
  
  // Signatures
  ED25519 = 'ED25519',
  ED448 = 'ED448',
  DILITHIUM = 'DILITHIUM',
  
  // Hashing
  SHA_256 = 'SHA-256',
  SHA_512 = 'SHA-512',
  BLAKE3 = 'BLAKE3'
}

/**
 * @interface CryptoProfile
 * @description Cryptographic algorithm configuration for device capabilities
 */
export interface CryptoProfile {
  keyExchange: CryptoAlgorithm;
  encryption: CryptoAlgorithm;
  signature: CryptoAlgorithm;
  hash: CryptoAlgorithm;
  sessionKeyLifetime: number; // In milliseconds
}

/**
 * @enum SecurityProfile
 * @description User-selectable security profiles
 */
export enum SecurityProfile {
  STANDARD = 'standard',     // Good balance of security and performance
  ENHANCED = 'enhanced',     // Higher security, still good performance
  PARANOID = 'paranoid'      // Maximum security, may impact performance
}

/**
 * Maps security profiles to crypto configurations
 */
export const SECURITY_PROFILES: Record<SecurityProfile, CryptoProfile> = {
  [SecurityProfile.STANDARD]: {
    keyExchange: CryptoAlgorithm.X25519,
    encryption: CryptoAlgorithm.AES_256_GCM,
    signature: CryptoAlgorithm.ED25519,
    hash: CryptoAlgorithm.SHA_256,
    sessionKeyLifetime: 24 * 60 * 60 * 1000 // 24 hours
  },
  [SecurityProfile.ENHANCED]: {
    keyExchange: CryptoAlgorithm.X25519_KYBER,
    encryption: CryptoAlgorithm.AES_256_GCM,
    signature: CryptoAlgorithm.ED448,
    hash: CryptoAlgorithm.SHA_512,
    sessionKeyLifetime: 12 * 60 * 60 * 1000 // 12 hours
  },
  [SecurityProfile.PARANOID]: {
    keyExchange: CryptoAlgorithm.X25519_KYBER,
    encryption: CryptoAlgorithm.CHACHA20_POLY1305,
    signature: CryptoAlgorithm.DILITHIUM,
    hash: CryptoAlgorithm.BLAKE3,
    sessionKeyLifetime: 1 * 60 * 60 * 1000 // 1 hour
  }
};

/**
 * @class CryptoProfileManager
 * @description Manages cryptographic profiles and capabilities
 */
export class CryptoProfileManager {
  private currentProfile: SecurityProfile;
  
  constructor(initialProfile: SecurityProfile = SecurityProfile.STANDARD) {
    this.currentProfile = initialProfile;
  }
  
  /**
   * Get the current cryptographic profile
   */
  getCurrentProfile(): CryptoProfile {
    return SECURITY_PROFILES[this.currentProfile];
  }
  
  /**
   * Change the security profile
   * @param profile The new security profile
   */
  setSecurityProfile(profile: SecurityProfile): void {
    this.currentProfile = profile;
  }
  
  /**
   * Check if an algorithm is supported in the current environment
   * @param algorithm The algorithm to check
   * @returns True if the algorithm is supported
   */
  isAlgorithmSupported(algorithm: CryptoAlgorithm): boolean {
    switch (algorithm) {
      case CryptoAlgorithm.X25519:
        return this.isX25519Supported();
      case CryptoAlgorithm.KYBER_768:
        return this.isKyberSupported();
      case CryptoAlgorithm.X25519_KYBER:
        return this.isX25519Supported() && this.isKyberSupported();
      case CryptoAlgorithm.AES_256_GCM:
        return this.isAESGCMSupported();
      case CryptoAlgorithm.CHACHA20_POLY1305:
        return this.isChaCha20Supported();
      case CryptoAlgorithm.ED25519:
        return this.isEd25519Supported();
      case CryptoAlgorithm.ED448:
        return this.isEd448Supported();
      case CryptoAlgorithm.DILITHIUM:
        return this.isDilithiumSupported();
      case CryptoAlgorithm.SHA_256:
      case CryptoAlgorithm.SHA_512:
        return true; // Widely supported
      case CryptoAlgorithm.BLAKE3:
        return this.isBlake3Supported();
      default:
        return false;
    }
  }
  
  /**
   * Get a fallback algorithm if the preferred one isn't supported
   * @param preferred The preferred algorithm
   * @returns A supported fallback algorithm or the original if supported
   */
  getFallbackAlgorithm(preferred: CryptoAlgorithm): CryptoAlgorithm {
    if (this.isAlgorithmSupported(preferred)) {
      return preferred;
    }
    
    // Define fallbacks for each algorithm
    const fallbacks: Record<CryptoAlgorithm, CryptoAlgorithm> = {
      [CryptoAlgorithm.X25519_KYBER]: CryptoAlgorithm.X25519,
      [CryptoAlgorithm.KYBER_768]: CryptoAlgorithm.X25519,
      [CryptoAlgorithm.CHACHA20_POLY1305]: CryptoAlgorithm.AES_256_GCM,
      [CryptoAlgorithm.ED448]: CryptoAlgorithm.ED25519,
      [CryptoAlgorithm.DILITHIUM]: CryptoAlgorithm.ED448,
      [CryptoAlgorithm.BLAKE3]: CryptoAlgorithm.SHA_512,
      
      // Define defaults for everything else
      [CryptoAlgorithm.X25519]: CryptoAlgorithm.X25519,
      [CryptoAlgorithm.AES_256_GCM]: CryptoAlgorithm.AES_256_GCM,
      [CryptoAlgorithm.ED25519]: CryptoAlgorithm.ED25519,
      [CryptoAlgorithm.SHA_256]: CryptoAlgorithm.SHA_256,
      [CryptoAlgorithm.SHA_512]: CryptoAlgorithm.SHA_512
    };
    
    const fallback = fallbacks[preferred];
    if (this.isAlgorithmSupported(fallback)) {
      return fallback;
    }
    
    // Last resort fallbacks
    switch (this.getAlgorithmType(preferred)) {
      case 'keyExchange':
        return CryptoAlgorithm.X25519;
      case 'encryption':
        return CryptoAlgorithm.AES_256_GCM;
      case 'signature':
        return CryptoAlgorithm.ED25519;
      case 'hash':
        return CryptoAlgorithm.SHA_256;
      default:
        throw new Error(`Unsupported algorithm type: ${preferred}`);
    }
  }
  
  /**
   * Get the type of an algorithm
   * @param algorithm The algorithm to check
   * @returns The algorithm type
   */
  private getAlgorithmType(algorithm: CryptoAlgorithm): 'keyExchange' | 'encryption' | 'signature' | 'hash' {
    if ([CryptoAlgorithm.X25519, CryptoAlgorithm.KYBER_768, CryptoAlgorithm.X25519_KYBER].includes(algorithm)) {
      return 'keyExchange';
    }
    if ([CryptoAlgorithm.AES_256_GCM, CryptoAlgorithm.CHACHA20_POLY1305].includes(algorithm)) {
      return 'encryption';
    }
    if ([CryptoAlgorithm.ED25519, CryptoAlgorithm.ED448, CryptoAlgorithm.DILITHIUM].includes(algorithm)) {
      return 'signature';
    }
    return 'hash';
  }
  
  /**
   * Check if X25519 is supported
   */
  private isX25519Supported(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  /**
   * Check if Kyber is supported (requires WASM)
   */
  private isKyberSupported(): boolean {
    return typeof WebAssembly !== 'undefined';
  }
  
  /**
   * Check if AES-GCM is supported
   */
  private isAESGCMSupported(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  /**
   * Check if ChaCha20-Poly1305 is supported
   */
  private isChaCha20Supported(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  /**
   * Check if Ed25519 is supported
   */
  private isEd25519Supported(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  /**
   * Check if Ed448 is supported
   */
  private isEd448Supported(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  /**
   * Check if Dilithium is supported (requires WASM)
   */
  private isDilithiumSupported(): boolean {
    return typeof WebAssembly !== 'undefined';
  }
  
  /**
   * Check if BLAKE3 is supported
   */
  private isBlake3Supported(): boolean {
    return typeof WebAssembly !== 'undefined';
  }
} 