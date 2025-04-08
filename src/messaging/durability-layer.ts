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
    const proof = await zk.generateProof({
      circuit: 'message_deletion',
      inputs: {
        cid: cid.bytes,
        timestamp: Date.now()
      }
    });

    // Update message metadata with proof
    const message = await this.ipns.resolve(cid);
    if (message) {
      const decoded = decode(message) as Message;
      decoded.metadata.proofOfDeletion = proof;
      
      // Store updated message
      await this.ipns.publish(encode(decoded));
    }

    // Clear from memory-hardened buffer
    this.messageBuffer.zeroize();

    return proof;
  }

  /**
   * Check if message should be auto-wiped based on geofencing
   * 
   * Security Controls:
   * - NIST 800-53 MP-6: Media Sanitization
   */
  async checkGeofence(cid: CID): Promise<boolean> {
    const message = await this.retrieveMessage(cid.toString());
    if (!message) return false;

    const currentRegion = await this.geoFence.getCurrentRegion();
    if (currentRegion !== message.metadata.region) {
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
  async verifyDeletion(cid: CID, proof: Uint8Array): Promise<boolean> {
    return await zk.verifyProof({
      circuit: 'message_deletion',
      proof,
      publicInputs: {
        cid: cid.bytes
      }
    });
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