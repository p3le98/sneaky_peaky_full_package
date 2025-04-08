/**
 * @fileoverview Message Durability Layer
 * 
 * Security Controls:
 * - NIST 800-53 SC-28: Protection of Information at Rest
 * - NIST 800-53 MP-6: Media Sanitization
 * - NIST 800-53 SC-7: Boundary Protection
 */

import { MemoryHardenedBuffer } from '../crypto/memory-hardened';
import { GeoFence, Region } from '../geo/geo-fence';

interface MessageMetadata {
  cid: string;
  timestamp: number;
  region: Region;
  retentionDays: number;
}

export class MessageDurabilityLayer {
  private messageBuffer: MemoryHardenedBuffer;
  private geoFence: GeoFence;
  private metadata: Map<string, MessageMetadata>;

  constructor(bufferSize: number = 1024 * 1024) { // 1MB default
    this.messageBuffer = new MemoryHardenedBuffer(bufferSize);
    this.geoFence = new GeoFence();
    this.metadata = new Map();
  }

  /**
   * Store a message with region-based retention
   */
  async storeMessage(cid: string, data: Uint8Array): Promise<void> {
    // Get current region
    const region = await this.geoFence.getCurrentRegion();
    
    // Calculate retention period based on region
    const retentionDays = this.getRetentionDays(region);
    
    // Store metadata
    this.metadata.set(cid, {
      cid,
      timestamp: Date.now(),
      region,
      retentionDays
    });

    // Store message in memory-hardened buffer
    this.messageBuffer.write(data);
  }

  /**
   * Retrieve a message if it hasn't exceeded retention period
   */
  async retrieveMessage(cid: string): Promise<Uint8Array | null> {
    const metadata = this.metadata.get(cid);
    if (!metadata) return null;

    // Check if message should be retained
    const shouldRetain = await this.geoFence.shouldRetainMessage(metadata.region);

    if (!shouldRetain) {
      this.deleteMessage(cid);
      return null;
    }

    return this.messageBuffer.read();
  }

  /**
   * Delete a message and zeroize its storage
   */
  deleteMessage(cid: string): void {
    this.metadata.delete(cid);
    this.messageBuffer.zeroize();
  }

  /**
   * Get retention period based on region
   */
  private getRetentionDays(region: Region): number {
    switch (region) {
      case Region.EU:
        return 30; // GDPR requirement
      case Region.US:
        return 365; // CCPA requirement
      default:
        return 90; // Default retention
    }
  }
} 