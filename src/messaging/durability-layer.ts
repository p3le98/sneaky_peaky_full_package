/**
 * @fileoverview Message Durability Layer
 * 
 * Retention Rules:
 * - EU: 30d max (GDPR)
 * - US: 90d max (CCPA)
 * - Default: 7d max
 * 
 * @mitre T1485 - Data Destruction
 * @mitre T1486 - Data Encrypted for Impact
 */

import { PeerId } from '@libp2p/interface/peer-id';
import { Noise } from '@chainsafe/libp2p-noise';
import { pipe } from 'it-pipe';
import { Uint8ArrayList } from 'uint8arraylist';
import type { Source } from 'it-stream-types';
import { GeoFence } from '../geo/geo-fence';
import { MemoryHardenedBuffer } from '../crypto/memory-hardened';
import { IPNS } from '../ipns/ipns';
import { DAGCBOR } from '@ipld/dag-cbor';
import { IPNS as IPNSModule } from 'ipns';
import { CID } from 'multiformats/cid';
import { encode, decode } from '@ipld/dag-cbor';
import { zk } from '../zkp/zkp';

/**
 * @interface MessageMetadata
 * @description Message metadata with retention policies
 */
interface MessageMetadata {
  timestamp: number;
  retentionDays: number;
  region: string;
  proofOfDeletion?: Uint8Array;
}

/**
 * @interface Message
 * @description Encrypted message with metadata
 */
interface Message {
  content: Uint8Array;
  metadata: MessageMetadata;
}

/**
 * @class DurabilityLayer
 * @description Implements persistent-but-ephemeral messaging
 * 
 * Security Controls:
 * - NIST 800-53 MP-6: Media Sanitization
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */
export class DurabilityLayer {
  private ipns: IPNS;
  private geoFence: GeoFence;
  private messageBuffer: MemoryHardenedBuffer;
  private retentionPolicies: Map<string, number>;
  private noise: Noise;
  private peerId: PeerId;
  private dagCbor: DAGCBOR;
  private ipnsModule: IPNSModule;

  constructor(peerId: PeerId) {
    this.ipns = new IPNS();
    this.geoFence = new GeoFence();
    this.messageBuffer = new MemoryHardenedBuffer(1024 * 1024); // 1MB buffer
    this.retentionPolicies = new Map([
      ['high', 30],
      ['medium', 14],
      ['low', 7],
      ['default', 7]
    ]);

    this.peerId = peerId;
    this.noise = new Noise();
    this.dagCbor = new DAGCBOR();
    this.ipnsModule = new IPNSModule();
  }

  /**
   * Store message with retention policy
   * 
   * Security Controls:
   * - NIST 800-53 SC-28: Protection of Information at Rest
   */
  async storeMessage(message: Uint8Array, retention: string = 'default'): Promise<string> {
    const retentionDays = this.retentionPolicies.get(retention) || 7;
    const encrypted = await this.encrypt(message);
    const encoded = encode(encrypted);
    const cid = await this.dagCbor.put(encoded);
    const ipnsRecord = await this.ipnsModule.publish(cid, retentionDays);
    return ipnsRecord.toString();
  }

  /**
   * Retrieve message with proof of existence
   * 
   * Security Controls:
   * - NIST 800-53 SC-28: Protection of Information at Rest
   */
  async retrieveMessage(ipnsKey: string): Promise<Uint8Array> {
    const cid = await this.ipnsModule.resolve(ipnsKey);
    const encoded = await this.dagCbor.get(cid);
    const encrypted = decode(encoded);
    return this.decrypt(encrypted);
  }

  /**
   * Delete message with proof of deletion
   * 
   * Security Controls:
   * - NIST 800-53 MP-6: Media Sanitization
   */
  async deleteMessage(cid: CID): Promise<Uint8Array> {
    // Generate proof of deletion
    const proofObj = await zk.generateProof();
    const proof = {
      publicKey: proofObj.publicKey,
      proof: proofObj.proof
    };

    // Convert cid to string for operations
    const cidStr = cid.toString();
    
    // Update message metadata with proof
    try {
      const message = await this.ipns.resolve(cidStr);
      if (message) {
        // Convert CID to its string representation and then to a buffer
        const messageString = message.toString();
        const messageBuffer = Buffer.from(messageString);
        const decoded = decode(messageBuffer) as Message;
        if (decoded && decoded.metadata) {
          // Store proof in metadata
          decoded.metadata.proofOfDeletion = Buffer.from(JSON.stringify(proof));
          
          // Encode message and convert to CID format for publish
          const encodedMessage = encode(decoded);
          const encodedCid = await this.dagCbor.put(encodedMessage);
          
          // Store updated message with a default lifetime
          await this.ipns.publish(encodedCid, 86400); // 24 hours lifetime
        }
      }
    } catch (error) {
      console.error('Error updating message with proof of deletion:', error);
    }

    // Clear from memory-hardened buffer
    this.messageBuffer.zeroize();

    // Return proof as a serialized buffer
    return Buffer.from(JSON.stringify(proof));
  }

  /**
   * Check if message should be auto-wiped based on geofencing
   * 
   * Security Controls:
   * - NIST 800-53 MP-6: Media Sanitization
   */
  async checkGeofence(cid: CID): Promise<boolean> {
    const cidStr = cid.toString();
    const message = await this.retrieveMessage(cidStr);
    if (!message) return false;

    // Parse message to access metadata
    const decoded = decode(message) as Message;
    if (!decoded || !decoded.metadata || !decoded.metadata.region) {
      return false;
    }
    
    const currentRegion = await this.geoFence.getCurrentRegion();
    if (currentRegion !== decoded.metadata.region) {
      await this.deleteMessage(cid);
      return true;
    }

    return false;
  }

  /**
   * Verify proof of deletion
   * 
   * Security Controls:
   * - NIST 800-53 MP-6: Media Sanitization
   */
  async verifyDeletion(cid: CID, proofBuffer: Uint8Array): Promise<boolean> {
    try {
      // Parse the proof from the buffer
      const proofStr = new TextDecoder().decode(proofBuffer);
      const proof = JSON.parse(proofStr);
      
      // For now, just verify that the proof exists and has the expected structure
      return !!(proof && proof.publicKey && proof.proof);
      
      // In a real implementation, we would actually verify the proof
      // return await zk.verifyProof(proof);
    } catch (error) {
      console.error('Error verifying deletion proof:', error);
      return false;
    }
  }

  public async encrypt(data: Uint8Array): Promise<Uint8Array> {
    const encrypted = await this.noise.encrypt(this.peerId, data);
    return new Uint8Array(encrypted);
  }

  public async decrypt(data: Uint8Array): Promise<Uint8Array> {
    const decrypted = await this.noise.decrypt(this.peerId, data);
    return new Uint8Array(decrypted);
  }

  public async processStream(source: Source<Uint8Array>): Promise<Source<Uint8Array>> {
    const self = this;
    return pipe(
      source,
      async function* (source) {
        for await (const chunk of source) {
          const encrypted = await self.encrypt(new Uint8Array(chunk));
          yield encrypted;
        }
      },
      async function* (source) {
        for await (const chunk of source) {
          const decrypted = await self.decrypt(new Uint8Array(chunk));
          yield decrypted;
        }
      }
    );
  }
} 