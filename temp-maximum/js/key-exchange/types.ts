/**
 * Key pair interface for cryptographic keys
 */
export interface KeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  algorithm: string;
  createdAt: number;
  expiresAt?: number;
}

/**
 * Key record interface for stored keys
 */
export interface KeyRecord {
  id: string;
  keyPair: KeyPair;
  metadata: KeyMetadata;
  createdAt: number;
  updatedAt: number;
  expiresAt?: number;
}

/**
 * Peer key record interface for remote peer keys
 */
export interface PeerKeyRecord {
  peerId: string;
  publicKey: Uint8Array;
  metadata: KeyMetadata;
  proof?: Proof;
  createdAt: number;
  updatedAt: number;
  expiresAt?: number;
}

/**
 * Peer key interface for simplified peer key access
 */
export interface PeerKey {
  peerId: string;
  publicKey: Uint8Array;
  metadata: KeyMetadata;
}

/**
 * QR code options interface
 */
export interface QRCodeOptions {
  size?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  color?: string;
  background?: string;
}

/**
 * Animated QR code options interface
 */
export interface AnimatedQRCodeOptions extends QRCodeOptions {
  frameCount?: number;
  frameDelay?: number;
  loop?: boolean;
}

/**
 * Animation options interface
 */
export interface AnimationOptions {
  frameCount: number;
  frameDelay: number;
  loop: boolean;
}

/**
 * DHT node interface
 */
export interface DHTNode {
  id: string;
  address: string;
  port: number;
  protocol: string;
  metadata: Record<string, unknown>;
}

/**
 * Key metadata interface
 */
export interface KeyMetadata {
  algorithm: string;
  keySize: number;
  purpose: string[];
  tags?: string[];
  description?: string;
  version: string;
}

/**
 * Zero-knowledge proof interface
 */
export interface Proof {
  commitment: Uint8Array;
  challenge: Uint8Array;
  response: Uint8Array;
  salt: Uint8Array;
  metadata: {
    algorithm: string;
    timestamp: number;
    nonce: Uint8Array;
  };
} 