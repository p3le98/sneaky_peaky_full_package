/**
 * QR Code Generator Module
 * 
 * Generates secure QR codes for key exchange verification with advanced features.
 */

import { createCanvas } from 'canvas';
import { ReedSolomon } from './reed-solomon';
import { VisualHash } from './visual-hash';
import QRCode from 'qrcode';

export class QRCodeGenerator {
  private initialized = false;
  private rs: ReedSolomon;
  private vh: VisualHash;
  private readonly MAX_PAYLOAD_PER_FRAME = 1024; // 1KB per frame
  private readonly ERROR_CORRECTION_LEVEL = 'H'; // High error correction
  private readonly FRAME_DELAY = 100; // ms between frames

  constructor() {
    this.rs = new ReedSolomon(8); // GF(2^8)
    this.vh = new VisualHash();
  }

  async initialize(): Promise<void> {
    await this.rs.initialize();
    await this.vh.initialize();
    this.initialized = true;
    console.log('QR code generator initialized');
  }

  async generateQRCode(data: string): Promise<string> {
    if (!this.initialized) {
      throw new Error('QRCodeGenerator not initialized');
    }

    try {
      return await QRCode.toDataURL(data);
    } catch (error) {
      console.error('Failed to generate QR code:', error);
      throw error;
    }
  }

  async generateAnimatedQRCode(data: string): Promise<string[]> {
    if (!this.initialized) {
      throw new Error('QRCodeGenerator not initialized');
    }

    // Split data into frames if needed
    const frames = this.splitIntoFrames(data);
    const qrCodes: string[] = [];

    for (const frame of frames) {
      const qrCode = await this.generateQRCode(frame);
      qrCodes.push(qrCode);
    }

    return qrCodes;
  }

  private splitIntoFrames(data: string): string[] {
    const frames: string[] = [];
    const chunks = Math.ceil(data.length / this.MAX_PAYLOAD_PER_FRAME);

    for (let i = 0; i < chunks; i++) {
      const start = i * this.MAX_PAYLOAD_PER_FRAME;
      const end = Math.min(start + this.MAX_PAYLOAD_PER_FRAME, data.length);
      const frame = data.slice(start, end);
      frames.push(frame);
    }

    return frames;
  }

  async cleanup(): Promise<void> {
    await this.rs.cleanup();
    await this.vh.cleanup();
    this.initialized = false;
  }
} 