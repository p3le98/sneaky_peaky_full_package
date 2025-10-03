/**
 * @fileoverview Protocol Version Management
 * Handles protocol versioning and compatibility
 */

import { ProtocolVersion } from './providers/crypto-provider';

/**
 * Feature flags for protocol versions
 */
export enum ProtocolFeature {
  STANDARD = 'standard',                        // Basic Double Ratchet
  OUT_OF_ORDER = 'out-of-order',                // Out-of-order message handling
  QUANTUM_RESISTANT = 'quantum-resistant',      // Quantum-resistant algorithms
  HEADER_ENCRYPTION = 'header-encryption',      // Encrypted message headers
  MULTI_DEVICE = 'multi-device',                // Multi-device support
  HARDWARE_BACKED = 'hardware-backed',          // Hardware-backed keys
  SESSION_BACKUP = 'session-backup',            // Secure session backup
  FUTURE_SECRECY = 'future-secrecy',            // Post-compromise security
  SECURE_DELETION = 'secure-deletion',          // Secure key deletion
  COMPROMISE_RECOVERY = 'compromise-recovery'   // Key compromise recovery
}

/**
 * Known protocol versions
 */
export const PROTOCOL_VERSIONS: { [key: string]: ProtocolVersion } = {
  '1.0.0': {
    major: 1,
    minor: 0,
    patch: 0,
    features: new Set<string>([
      ProtocolFeature.STANDARD
    ])
  },
  '1.1.0': {
    major: 1,
    minor: 1,
    patch: 0,
    features: new Set<string>([
      ProtocolFeature.STANDARD,
      ProtocolFeature.OUT_OF_ORDER
    ])
  },
  '2.0.0': {
    major: 2,
    minor: 0,
    patch: 0,
    features: new Set<string>([
      ProtocolFeature.STANDARD,
      ProtocolFeature.OUT_OF_ORDER,
      ProtocolFeature.HEADER_ENCRYPTION,
      ProtocolFeature.QUANTUM_RESISTANT
    ])
  },
  '3.0.0': {
    major: 3,
    minor: 0,
    patch: 0,
    features: new Set<string>([
      ProtocolFeature.STANDARD,
      ProtocolFeature.OUT_OF_ORDER,
      ProtocolFeature.HEADER_ENCRYPTION,  // Now mandatory
      ProtocolFeature.QUANTUM_RESISTANT,
      ProtocolFeature.SECURE_DELETION,
      ProtocolFeature.COMPROMISE_RECOVERY
    ])
  }
};

/**
 * Current protocol version - updated to 3.0.0
 */
export const CURRENT_PROTOCOL_VERSION: ProtocolVersion = PROTOCOL_VERSIONS['3.0.0'];

/**
 * Protocol version manager
 */
export class ProtocolVersionManager {
  /**
   * Serialize a protocol version to a byte array
   */
  static serializeVersion(version: ProtocolVersion): Uint8Array {
    // 4 bytes for version numbers (1 byte each for major, minor, patch)
    // 1 byte for number of features
    // Variable bytes for feature strings
    
    // Encode features as strings
    const featureArray = Array.from(version.features);
    const featureBytes: Uint8Array[] = featureArray.map(feature => {
      const encoded = new TextEncoder().encode(feature);
      const length = new Uint8Array(1);
      length[0] = encoded.length;
      return new Uint8Array([...length, ...encoded]);
    });
    
    // Calculate total length
    let totalLength = 4; // Version numbers
    for (const feature of featureBytes) {
      totalLength += feature.length;
    }
    
    // Create result array
    const result = new Uint8Array(totalLength);
    
    // Write version numbers
    result[0] = version.major;
    result[1] = version.minor;
    result[2] = version.patch;
    result[3] = featureBytes.length;
    
    // Write features
    let offset = 4;
    for (const feature of featureBytes) {
      result.set(feature, offset);
      offset += feature.length;
    }
    
    return result;
  }
  
  /**
   * Deserialize a protocol version from a byte array
   */
  static deserializeVersion(data: Uint8Array): ProtocolVersion {
    if (data.length < 4) {
      throw new Error('Invalid protocol version data');
    }
    
    // Read version numbers
    const major = data[0];
    const minor = data[1];
    const patch = data[2];
    const featureCount = data[3];
    
    // Read features
    const features = new Set<string>();
    let offset = 4;
    
    for (let i = 0; i < featureCount; i++) {
      if (offset >= data.length) {
        throw new Error('Invalid protocol version data: truncated features');
      }
      
      const featureLength = data[offset];
      offset++;
      
      if (offset + featureLength > data.length) {
        throw new Error('Invalid protocol version data: truncated feature');
      }
      
      const featureBytes = data.slice(offset, offset + featureLength);
      const feature = new TextDecoder().decode(featureBytes);
      features.add(feature);
      
      offset += featureLength;
    }
    
    return { major, minor, patch, features };
  }
  
  /**
   * Check if a protocol version is compatible with another
   */
  static isCompatible(version1: ProtocolVersion, version2: ProtocolVersion): boolean {
    // Major version must match for compatibility
    if (version1.major !== version2.major) {
      return false;
    }
    
    return true;
  }
  
  /**
   * Negotiate the highest common protocol version
   */
  static negotiateVersion(
    localVersions: ProtocolVersion[],
    remoteVersions: ProtocolVersion[]
  ): ProtocolVersion | null {
    // Find compatible versions
    const compatibleVersions: ProtocolVersion[] = [];
    
    for (const localVersion of localVersions) {
      for (const remoteVersion of remoteVersions) {
        if (this.isCompatible(localVersion, remoteVersion)) {
          // Create a merged version with intersection of features
          const mergedFeatures = new Set<string>(
            [...localVersion.features].filter(feature => 
              remoteVersion.features.has(feature)
            )
          );
          
          compatibleVersions.push({
            major: localVersion.major,
            minor: Math.min(localVersion.minor, remoteVersion.minor),
            patch: Math.min(localVersion.patch, remoteVersion.patch),
            features: mergedFeatures
          });
        }
      }
    }
    
    if (compatibleVersions.length === 0) {
      return null;
    }
    
    // Sort by version numbers (major, minor, patch)
    compatibleVersions.sort((a, b) => {
      if (a.major !== b.major) return b.major - a.major;
      if (a.minor !== b.minor) return b.minor - a.minor;
      return b.patch - a.patch;
    });
    
    return compatibleVersions[0];
  }
  
  /**
   * Check if a protocol version supports a specific feature
   */
  static supportsFeature(version: ProtocolVersion, feature: ProtocolFeature): boolean {
    return version.features.has(feature);
  }
  
  /**
   * Get supported protocol versions
   */
  static getSupportedVersions(): ProtocolVersion[] {
    return Object.values(PROTOCOL_VERSIONS);
  }
  
  /**
   * Convert a version string to a protocol version
   */
  static parseVersionString(versionStr: string): ProtocolVersion | null {
    return PROTOCOL_VERSIONS[versionStr] || null;
  }
  
  /**
   * Convert a protocol version to a string
   */
  static versionToString(version: ProtocolVersion): string {
    return `${version.major}.${version.minor}.${version.patch}`;
  }
  
  /**
   * Get the current protocol version
   */
  static getCurrentVersion(): ProtocolVersion {
    return CURRENT_PROTOCOL_VERSION;
  }
} 