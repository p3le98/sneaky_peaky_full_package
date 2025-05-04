/**
 * @fileoverview Message Durability Layer
 * 
 * Security Controls:
 * - NIST 800-53 SC-28: Protection of Information at Rest
 * - NIST 800-53 MP-6: Media Sanitization
 */

import { MemoryHardenedBuffer } from '../crypto/memory-hardened';

/**
 * Simple region enum for data retention policies without geolocation tracking
 */
export enum Region {
  EU = 'EU',      // GDPR (30d)
  US = 'US',      // CCPA (90d)
  DEFAULT = 'DEFAULT' // 7d
}

export class MessageDurabilityLayer {
  private messageBuffer: MemoryHardenedBuffer;

  constructor(bufferSize: number = 1024 * 1024) { // 1MB default
    this.messageBuffer = new MemoryHardenedBuffer(bufferSize);
  }

  /**
   * Store a message
   */
  async storeMessage(cid: string, data: Uint8Array): Promise<void> {
    // Store message in memory-hardened buffer
    this.messageBuffer.write(data);
  }

  /**
   * Retrieve a message
   */
  async retrieveMessage(cid: string): Promise<Uint8Array | null> {
    return this.messageBuffer.read();
  }

  /**
   * Delete a message
   */
  async deleteMessage(cid: string): Promise<void> {
    this.messageBuffer.zeroize();
  }
} 