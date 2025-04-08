/**
 * Decentralized Certificate Transparency System
 * 
 * This module provides a complete implementation of a decentralized
 * Certificate Transparency system using blockchain-anchored CT logs,
 * Merkle mountain range proofs, a gossip protocol, and hardware-backed
 * attestation.
 */

import { CeloCT, CeloCTConfig } from './blockchain/celo-ct';
import { SparseMerkle, SparseMerkleConfig } from './merkle/sparse_merkle';
import { GossipProtocol, GossipConfig } from './gossip/gossip';
import { WebAuthnAttestation, WebAuthnConfig } from './webauthn/attestation';

/**
 * Configuration options for the decentralized CT system
 */
export interface DecentralizedCTConfig {
  /** Celo CT configuration */
  celoCT: CeloCTConfig;
  /** Sparse Merkle tree configuration */
  merkleTree: SparseMerkleConfig;
  /** Gossip protocol configuration */
  gossip: GossipConfig;
  /** WebAuthn configuration */
  webauthn: WebAuthnConfig;
}

/**
 * Decentralized CT System class
 */
export class DecentralizedCT {
  private celoCT: CeloCT;
  private merkleTree: SparseMerkle;
  private gossip: GossipProtocol;
  private webauthn: WebAuthnAttestation;
  private config: DecentralizedCTConfig;

  /**
   * Initialize the decentralized CT system
   * 
   * @param config Configuration options
   */
  constructor(config: DecentralizedCTConfig) {
    this.config = config;
    this.celoCT = new CeloCT(config.celoCT);
    this.merkleTree = new SparseMerkle(config.merkleTree);
    this.gossip = new GossipProtocol(
      config.gossip,
      this.merkleTree,
      this.celoCT
    );
    this.webauthn = new WebAuthnAttestation(config.webauthn);
  }

  /**
   * Initialize the system
   * 
   * @returns Promise that resolves when initialized
   */
  async initialize(): Promise<void> {
    try {
      // Initialize the Celo CT integration
      await this.celoCT.connect();
      
      // Initialize the sparse Merkle tree
      await this.merkleTree.initialize();
      
      // Start the gossip protocol
      this.gossip.start();
      
      // Check if WebAuthn is supported
      if (WebAuthnAttestation.isSupported()) {
        console.log('WebAuthn is supported');
      } else {
        console.warn('WebAuthn is not supported');
      }
    } catch (error) {
      console.error('Failed to initialize decentralized CT system:', error);
      throw error;
    }
  }

  /**
   * Add a new entry to the CT log
   * 
   * @param data Data to add to the log
   * @returns Promise that resolves with the entry index
   */
  async addEntry(data: Uint8Array): Promise<number> {
    try {
      // Add the data to the Merkle tree
      const index = this.merkleTree.addLeaf(data);
      
      // Get the Merkle root
      const root = this.merkleTree.getRoot();
      
      // Create an attestation
      const attestation = await this.webauthn.createAttestation();
      
      // Add the entry to the blockchain
      await this.celoCT.addEntry(
        Buffer.from(root).toString('hex'),
        Date.now(),
        Buffer.from(attestation.certificate).toString('hex')
      );
      
      return index;
    } catch (error) {
      console.error('Failed to add entry:', error);
      throw error;
    }
  }

  /**
   * Get a Merkle proof for an entry
   * 
   * @param index Index of the entry
   * @returns Tuple containing the leaf hash and proof hashes
   */
  getProof(index: number): [Uint8Array, Uint8Array[]] {
    return this.merkleTree.getProof(index);
  }

  /**
   * Verify a Merkle proof
   * 
   * @param leaf Leaf hash
   * @param proof Proof hashes
   * @param index Index of the leaf
   * @returns True if the proof is valid
   */
  verifyProof(leaf: Uint8Array, proof: Uint8Array[], index: number): boolean {
    return this.merkleTree.verifyProof(leaf, proof, index);
  }

  /**
   * Add a peer to the network
   * 
   * @param id Peer ID
   * @param address Peer address
   */
  addPeer(id: string, address: string): void {
    this.gossip.addPeer(id, address);
  }

  /**
   * Remove a peer from the network
   * 
   * @param id Peer ID
   */
  removePeer(id: string): void {
    this.gossip.removePeer(id);
  }

  /**
   * Get the Merkle root
   * 
   * @returns Merkle root
   */
  getRoot(): Uint8Array {
    return this.merkleTree.getRoot();
  }

  /**
   * Get the size of the CT log
   * 
   * @returns Number of entries in the log
   */
  getSize(): number {
    return this.merkleTree.getSize();
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.gossip.cleanup();
    this.merkleTree.cleanup();
    this.webauthn.cleanup();
  }
}

export { BlockchainService } from './blockchain';
export { MerkleMountainRange } from './merkle';
export { GossipService } from './gossip';
export { WebAuthnService } from './webauthn';
export { ContractService, LogEntry } from './contracts';

/**
 * @module @sneaky-peaky/decentralized-ct
 * A decentralized Certificate Transparency implementation with post-quantum cryptography.
 * 
 * Features:
 * - Blockchain-anchored CT logs using Celo
 * - Merkle Mountain Range for efficient append-only logging
 * - P2P gossip protocol for log distribution
 * - Hardware-backed attestation using WebAuthn
 * - Post-quantum cryptographic operations
 */ 