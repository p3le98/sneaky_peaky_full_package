// Export all modules
export { P2PKeyExchange } from './key-exchange/p2p-key-exchange';
export { KeyStore } from './key-exchange/key-store';
export { LightweightAuth } from './key-exchange/zero-knowledge-proof';
export { QRCodeGenerator } from './key-exchange/qr-code-generator';
export { DHTSharding } from './key-exchange/dht-sharding';

// Export types
export type {
  KeyPair,
  KeyRecord,
  PeerKeyRecord,
  PeerKey,
  QRCodeOptions,
  AnimatedQRCodeOptions,
  AnimationOptions,
  DHTNode,
  KeyMetadata,
  Proof
} from './key-exchange/types';

// Export constants
export const VERSION = '0.2.0';
export const PROTOCOL_VERSION = '1.0.0';
export const DEFAULT_BOOTSTRAP_NODES = [
  '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
  '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
];

// Export utility functions
export const utils = {
  /**
   * Convert a Uint8Array to a hex string
   */
  bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  },

  /**
   * Convert a hex string to a Uint8Array
   */
  hexToBytes(hex: string): Uint8Array {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
    }
    return bytes;
  },

  /**
   * Generate a random peer ID
   */
  generatePeerId(): string {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return 'Qm' + this.bytesToHex(bytes);
  },

  /**
   * Calculate the XOR distance between two peer IDs
   */
  xorDistance(id1: string, id2: string): number {
    const bytes1 = this.hexToBytes(id1.slice(2));
    const bytes2 = this.hexToBytes(id2.slice(2));
    let distance = 0;
    for (let i = 0; i < bytes1.length; i++) {
      distance ^= bytes1[i] ^ bytes2[i];
    }
    return distance;
  }
}; 