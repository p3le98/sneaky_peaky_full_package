import { P2PKeyExchange, QRCodeGenerator, DHTSharding, utils } from '../js';
import type { KeyPair, PeerKey, Proof } from '../js/key-exchange/types';
import mockEnv from './setup';
import './jest.d.ts';

// Set up mock environment
Object.assign(process.env, mockEnv);

describe('P2P Key Exchange System', () => {
  let keyExchange: P2PKeyExchange;
  let qrGenerator: QRCodeGenerator;
  let dht: DHTSharding;

  beforeEach(async () => {
    // Initialize components
    keyExchange = new P2PKeyExchange();
    await keyExchange.initialize({
      bootstrapNodes: [
        '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
        '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
      ]
    });

    qrGenerator = new QRCodeGenerator();
    await qrGenerator.initialize();

    dht = new DHTSharding();
    await dht.initialize({
      bootstrapNodes: [
        '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
        '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
      ]
    });
  });

  afterEach(async () => {
    // Clean up
    await keyExchange.cleanup();
    await qrGenerator.cleanup();
    await dht.cleanup();
  });

  test('should initialize successfully', () => {
    expect(keyExchange).toBeDefined();
    expect(qrGenerator).toBeDefined();
    expect(dht).toBeDefined();
  });

  test('should generate and verify key exchange', async () => {
    // Generate a test peer ID
    const peerId = utils.generatePeerId();

    // Initiate key exchange
    const result = await keyExchange.initiateKeyExchange(peerId);
    const { publicKey, proof } = result;

    // Verify the key exchange
    const verificationResult = await keyExchange.verifyKeyExchange(
      peerId,
      publicKey,
      proof
    );

    expect(verificationResult).toBe(true);
  });

  test('should generate and verify QR codes', async () => {
    // Generate test data
    const data = 'Test QR Code Data';
    const options = {
      size: 256,
      margin: 4,
      errorCorrectionLevel: 'H' as const,
      color: '#000000',
      background: '#ffffff'
    };

    // Generate static QR code
    const staticQR = await qrGenerator.generateQRCode(data, options);
    expect(staticQR).toBeDefined();

    // Generate animated QR code
    const animatedQR = await qrGenerator.generateAnimatedQRCode(data, {
      ...options,
      frameCount: 10,
      frameDelay: 100,
      loop: true
    });
    expect(animatedQR).toBeDefined();
  });

  test('should store and retrieve keys from DHT', async () => {
    // Generate test data
    const peerId = utils.generatePeerId();
    const publicKey = new Uint8Array(32);
    crypto.getRandomValues(publicKey);

    const metadata = {
      algorithm: 'Ed25519',
      keySize: 256,
      purpose: ['encryption', 'signing'],
      version: '1.0.0'
    };

    // Store key in DHT
    await dht.storeKey(peerId, publicKey, metadata);

    // Retrieve key from DHT
    const retrievedKey = await dht.retrieveKey(peerId);

    expect(retrievedKey).toBeDefined();
    expect(retrievedKey.peerId).toBe(peerId);
    expect(retrievedKey.publicKey).toEqual(publicKey);
    expect(retrievedKey.metadata).toEqual(metadata);
  });

  test('should handle key expiration', async () => {
    // Generate a key with short expiration
    const peerId = utils.generatePeerId();
    const result = await keyExchange.initiateKeyExchange(peerId, {
      expiresIn: 1000 // 1 second
    });
    const { publicKey, proof } = result;

    // Verify key is valid
    const initialVerification = await keyExchange.verifyKeyExchange(
      peerId,
      publicKey,
      proof
    );
    expect(initialVerification).toBe(true);

    // Wait for key to expire
    await new Promise(resolve => setTimeout(resolve, 1100));

    // Verify key is no longer valid
    const expiredVerification = await keyExchange.verifyKeyExchange(
      peerId,
      publicKey,
      proof
    );
    expect(expiredVerification).toBe(false);
  });

  test('should handle concurrent key exchanges', async () => {
    // Generate multiple peer IDs
    const peerIds = Array.from({ length: 5 }, () => utils.generatePeerId());

    // Initiate concurrent key exchanges
    const keyExchanges = await Promise.all(
      peerIds.map(peerId => keyExchange.initiateKeyExchange(peerId))
    );

    // Verify all key exchanges
    const verifications = await Promise.all(
      keyExchanges.map((result, index) => {
        const { publicKey, proof } = result;
        return keyExchange.verifyKeyExchange(peerIds[index], publicKey, proof);
      })
    );

    expect(verifications.every(result => result === true)).toBe(true);
  });
}); 