import { P2PKeyExchange, QRCodeGenerator, DHTSharding } from './mocks/key-exchange';
import type { KeyPair, PeerKey } from '../js/key-exchange/types';
import { mockEnv } from './setup';
import { describe, it, expect, beforeEach, afterEach, vi, test } from 'vitest';
import type { Mock } from 'vitest';
import { createEd25519PeerId } from '@libp2p/peer-id-factory';
import type { PeerId } from '@libp2p/interface-peer-id';
import { Key } from 'interface-datastore';

// Set up mock environment
Object.assign(process.env, mockEnv);

// Initialize mock functions using vi.fn()
const mockGenerateKeyPair = vi.fn();
const mockGenerateQRCode = vi.fn();
const mockStoreKey = vi.fn();
const mockRetrieveKey = vi.fn();

describe('P2P Key Exchange System', () => {
  let keyExchange: P2PKeyExchange;
  let qrCodeGenerator: QRCodeGenerator;
  let dhtSharding: DHTSharding;

  beforeEach(async () => {
    qrCodeGenerator = new QRCodeGenerator();
    dhtSharding = new DHTSharding();
    keyExchange = new P2PKeyExchange({
      bootstrapList: ['test-bootstrap'],
      listenPort: 0
    });

    await keyExchange.start();
    await qrCodeGenerator.initialize();
    await dhtSharding.initialize();

    vi.clearAllMocks();
  });

  afterEach(async () => {
    await keyExchange.stop();
    await qrCodeGenerator.cleanup();
    vi.clearAllMocks();
  });

  it('should initialize successfully', async () => {
    expect(keyExchange).toBeDefined();
    expect(qrCodeGenerator).toBeDefined();
    expect(dhtSharding).toBeDefined();
    expect(keyExchange.isStarted()).toBe(true);
  });

  test('should perform key exchange between peers', async () => {
    const publicKey = new Uint8Array(32);
    const peerId = "peer-123"; // Use a string for peerId to avoid dependency on libp2p
    
    await keyExchange.initiateKeyExchange(peerId, publicKey);
    
    // Verify key exchange was successful
    const storedKey = keyExchange.getPeerKey(peerId);
    
    expect(storedKey).toBeDefined();
    expect(storedKey?.publicKey).toEqual(publicKey);
    expect(storedKey?.verified).toBe(false);
  });

  test('should handle QR code verification', async () => {
    const qrData = 'test-qr-data';
    const qrCode = await qrCodeGenerator.generateQRCode(qrData);
    
    expect(qrCode).toBeDefined();
    expect(typeof qrCode).toBe('string');
    expect(qrCode).toContain('data:image/png;base64,');
  });

  test('should handle DHT key storage and retrieval', async () => {
    const publicKey = "test-public-key";
    const metadata = {
      owner: 'test-owner',
      type: 'key-exchange',
      version: '1.0.0',
      capabilities: ['encryption', 'signing']
    };

    await dhtSharding.storeKey(publicKey, metadata);
    
    // Verify key was stored
    const keyHash = `hash_${publicKey}`;
    const retrievedKey = await dhtSharding.retrieveKey(keyHash);
    
    expect(retrievedKey).not.toBeNull();
    if (retrievedKey) {
      expect(retrievedKey.key).toBe(publicKey);
      expect(retrievedKey.metadata.version).toEqual(metadata.version);
    } else {
      expect.fail('Retrieved key should not be null');
    }
  });

  test('should handle concurrent key exchanges', async () => {
    const peers = ['peer1', 'peer2', 'peer3'];
    const publicKeys = peers.map(() => new Uint8Array(32));
    
    await Promise.all(
      peers.map((peerId, index) => 
        keyExchange.initiateKeyExchange(peerId, publicKeys[index])
      )
    );
    
    // Verify all keys were stored
    peers.forEach((peerId, index) => {
      const storedKey = keyExchange.getPeerKey(peerId);
      expect(storedKey).toBeDefined();
      expect(storedKey?.publicKey).toEqual(publicKeys[index]);
    });
  });
}); 