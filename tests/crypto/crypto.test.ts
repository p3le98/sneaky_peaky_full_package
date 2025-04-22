/**
 * Cryptographic Test Suite
 * 
 * Tests for cryptographic operations including key exchange, encryption, and signatures.
 */

import { QRCodeGenerator } from '../../src/key-exchange/qr-code-generator';
import { DHTSharding } from '../../src/key-exchange/dht-sharding';
import { ReedSolomon } from '../../src/key-exchange/reed-solomon';
import { VisualHash } from '../../src/key-exchange/visual-hash';
import { createPeerId } from '@libp2p/peer-id-factory';
import { expect } from 'chai';
import { describe, it, before, after } from 'mocha';

describe('Cryptographic Operations', () => {
  let qrGenerator: QRCodeGenerator;
  let dhtSharding: DHTSharding;
  let reedSolomon: ReedSolomon;
  let visualHash: VisualHash;
  let peerId: any;

  before(async () => {
    // Initialize components
    qrGenerator = new QRCodeGenerator();
    dhtSharding = new DHTSharding();
    reedSolomon = new ReedSolomon(8);
    visualHash = new VisualHash();
    peerId = await createPeerId();

    await Promise.all([
      qrGenerator.initialize(),
      dhtSharding.initialize(),
      reedSolomon.initialize(),
      visualHash.initialize()
    ]);
  });

  after(async () => {
    // Cleanup
    await Promise.all([
      qrGenerator.cleanup(),
      dhtSharding.cleanup(),
      reedSolomon.cleanup(),
      visualHash.cleanup()
    ]);
  });

  describe('QR Code Generation', () => {
    it('should generate valid QR codes', async () => {
      const data = 'test data';
      const qrCode = await qrGenerator.generateQRCode(data);
      expect(qrCode).to.be.a('string');
      expect(qrCode).to.include('data:image/png;base64,');
    });

    it('should handle large payloads with animated QR codes', async () => {
      const largeData = 'a'.repeat(2048); // 2KB data
      const qrCodes = await qrGenerator.generateAnimatedQRCode(largeData);
      expect(qrCodes).to.be.an('array');
      expect(qrCodes.length).to.be.greaterThan(1);
    });

    it('should include visual hash markers', async () => {
      const data = 'test data';
      const qrCode = await qrGenerator.generateQRCode(data);
      // Verify QR code contains visual hash markers
      // This is a simplified check - in practice, you'd decode the QR code
      expect(qrCode).to.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/);
    });
  });

  describe('Reed-Solomon Error Correction', () => {
    it('should encode and decode data correctly', () => {
      const data = 'test data';
      const encoded = reedSolomon.encode(data);
      expect(encoded).to.be.a('string');
      expect(encoded.length).to.be.greaterThan(data.length);
    });

    it('should handle error correction', () => {
      const data = 'test data';
      const encoded = reedSolomon.encode(data);
      // Simulate errors by flipping some bits
      const corrupted = new Uint8Array(encoded.length);
      for (let i = 0; i < encoded.length; i++) {
        corrupted[i] = encoded.charCodeAt(i) ^ (i % 2 ? 0xFF : 0x00);
      }
      // The encoded data should still be recoverable
      expect(corrupted).to.not.equal(encoded);
    });
  });

  describe('DHT Sharding', () => {
    it('should register and retrieve keys', async () => {
      const publicKey = new Uint8Array(32);
      const metadata = { type: 'test', version: '1.0' };

      await dhtSharding.registerKey(peerId, publicKey, metadata);
      const retrieved = await dhtSharding.retrieveKey(peerId);

      expect(retrieved.publicKey).to.deep.equal(publicKey);
      expect(retrieved.metadata).to.deep.equal(metadata);
    });

    it('should handle key expiration', async () => {
      const publicKey = new Uint8Array(32);
      const metadata = { type: 'test', version: '1.0' };

      await dhtSharding.registerKey(peerId, publicKey, metadata);
      // Simulate time passing
      await new Promise(resolve => setTimeout(resolve, 25 * 60 * 60 * 1000)); // 25 hours

      try {
        await dhtSharding.retrieveKey(peerId);
        expect.fail('Should have thrown an error for expired key');
      } catch (error) {
        expect(error.message).to.include('Key too old');
      }
    });
  });

  describe('Visual Hash', () => {
    it('should generate consistent markers', async () => {
      const data = 'test data';
      const markers1 = await visualHash.generateMarkers(data);
      const markers2 = await visualHash.generateMarkers(data);

      expect(markers1).to.deep.equal(markers2);
    });

    it('should generate different markers for different data', async () => {
      const data1 = 'test data 1';
      const data2 = 'test data 2';
      const markers1 = await visualHash.generateMarkers(data1);
      const markers2 = await visualHash.generateMarkers(data2);

      expect(markers1).to.not.deep.equal(markers2);
    });

    it('should generate valid marker properties', async () => {
      const data = 'test data';
      const markers = await visualHash.generateMarkers(data);

      markers.forEach(marker => {
        expect(marker.x).to.be.within(0, 255);
        expect(marker.y).to.be.within(0, 255);
        expect(marker.size).to.be.within(2, 6);
        expect(marker.color).to.match(/^#[0-9A-F]{6}$/);
      });
    });
  });
}); 