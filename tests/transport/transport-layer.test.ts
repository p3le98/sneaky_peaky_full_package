import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TransportManager } from '../../src/transport/TransportManager';
import { TorTransport } from '../../src/transport/TorTransport';
import { ProxyTransport } from '../../src/transport/ProxyTransport';
import { DirectTransport } from '../../src/transport/DirectTransport';

describe('Transport Layer Tests', () => {
  let transportManager: TransportManager;
  const testMessage = 'Test message content';
  const testDestination = 'test-destination-id';

  beforeEach(() => {
    transportManager = new TransportManager();
  });

  afterEach(async () => {
    await transportManager.cleanup();
  });

  describe('Tor Transport', () => {
    it('should successfully establish Tor connection', async () => {
      const torTransport = new TorTransport();
      const connected = await torTransport.connect();
      expect(connected).toBe(true);
    });

    it('should send and receive messages over Tor', async () => {
      const torTransport = new TorTransport();
      await torTransport.connect();
      
      const sent = await torTransport.send(testMessage, testDestination);
      expect(sent).toBe(true);

      const received = await torTransport.receive(testDestination);
      expect(received).toBe(testMessage);
    });

    it('should handle Tor circuit rotation', async () => {
      const torTransport = new TorTransport();
      await torTransport.connect();
      
      const circuit1 = await torTransport.getCurrentCircuit();
      await torTransport.rotateCircuit();
      const circuit2 = await torTransport.getCurrentCircuit();
      
      expect(circuit1).not.toEqual(circuit2);
    });
  });

  describe('Proxy Transport', () => {
    it('should successfully establish proxy connection', async () => {
      const proxyTransport = new ProxyTransport();
      const connected = await proxyTransport.connect();
      expect(connected).toBe(true);
    });

    it('should send and receive messages over proxy', async () => {
      const proxyTransport = new ProxyTransport();
      await proxyTransport.connect();
      
      const sent = await proxyTransport.send(testMessage, testDestination);
      expect(sent).toBe(true);

      const received = await proxyTransport.receive(testDestination);
      expect(received).toBe(testMessage);
    });

    it('should handle proxy failover', async () => {
      const proxyTransport = new ProxyTransport();
      await proxyTransport.connect();
      
      const proxy1 = await proxyTransport.getCurrentProxy();
      await proxyTransport.rotateProxy();
      const proxy2 = await proxyTransport.getCurrentProxy();
      
      expect(proxy1).not.toEqual(proxy2);
    });
  });

  describe('Direct Transport', () => {
    it('should successfully establish direct connection', async () => {
      const directTransport = new DirectTransport();
      const connected = await directTransport.connect();
      expect(connected).toBe(true);
    });

    it('should send and receive messages directly', async () => {
      const directTransport = new DirectTransport();
      await directTransport.connect();
      
      const sent = await directTransport.send(testMessage, testDestination);
      expect(sent).toBe(true);

      const received = await directTransport.receive(testDestination);
      expect(received).toBe(testMessage);
    });
  });

  describe('Transport Manager', () => {
    it('should automatically select appropriate transport', async () => {
      const transport = await transportManager.selectTransport({
        requiresAnonymity: true,
        requiresReliability: true,
        latencySensitive: false
      });
      
      expect(transport).toBeInstanceOf(TorTransport);
    });

    it('should handle transport fallback', async () => {
      const transport = await transportManager.selectTransport({
        requiresAnonymity: false,
        requiresReliability: true,
        latencySensitive: true
      });
      
      expect(transport).toBeInstanceOf(DirectTransport);
    });

    it('should maintain connection quality metrics', async () => {
      await transportManager.initialize();
      const metrics = await transportManager.getConnectionMetrics();
      
      expect(metrics).toHaveProperty('latency');
      expect(metrics).toHaveProperty('reliability');
      expect(metrics).toHaveProperty('anonymity');
    });
  });
}); 