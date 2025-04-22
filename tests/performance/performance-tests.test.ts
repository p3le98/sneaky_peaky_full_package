import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PerformanceMonitor } from '../../src/performance/performance-monitor';
import { ResourceMonitor } from '../../src/performance/resource-monitor';
import { NetworkMonitor } from '../../src/performance/network-monitor';
import { CryptoPerformance } from '../../src/performance/crypto-performance';
import { TorPerformance } from '../../src/performance/tor-performance';
import { WasmPerformance } from '../../src/performance/wasm-performance';

describe('Performance Tests', () => {
  let performanceMonitor: PerformanceMonitor;
  let resourceMonitor: ResourceMonitor;
  let networkMonitor: NetworkMonitor;
  let cryptoPerformance: CryptoPerformance;
  let torPerformance: TorPerformance;
  let wasmPerformance: WasmPerformance;

  beforeEach(() => {
    performanceMonitor = new PerformanceMonitor();
    resourceMonitor = new ResourceMonitor();
    networkMonitor = new NetworkMonitor();
    cryptoPerformance = new CryptoPerformance();
    torPerformance = new TorPerformance();
    wasmPerformance = new WasmPerformance();
    vi.clearAllMocks();
  });

  describe('Extension Cold Start Performance', () => {
    it('should measure extension initialization time', async () => {
      const startupMetrics = await performanceMonitor.measureStartupTime();
      expect(startupMetrics.initializationTime).toBeLessThan(1000); // Should initialize within 1 second
      expect(startupMetrics.resourceLoadingTime).toBeLessThan(500); // Resources should load within 500ms
    });

    it('should measure background script initialization time', async () => {
      const bgMetrics = await performanceMonitor.measureBackgroundScriptStartup();
      expect(bgMetrics.scriptLoadTime).toBeLessThan(300); // Background script should load within 300ms
      expect(bgMetrics.serviceWorkerStartupTime).toBeLessThan(200); // Service worker should start within 200ms
    });
  });

  describe('Encryption/Decryption Performance', () => {
    it('should measure symmetric encryption performance', async () => {
      const metrics = await cryptoPerformance.measureSymmetricEncryption();
      expect(metrics.encryptionTime).toBeLessThan(50); // Should encrypt within 50ms
      expect(metrics.decryptionTime).toBeLessThan(50); // Should decrypt within 50ms
      expect(metrics.throughput).toBeGreaterThan(1000); // Should handle at least 1000 operations per second
    });

    it('should measure asymmetric encryption performance', async () => {
      const metrics = await cryptoPerformance.measureAsymmetricEncryption();
      expect(metrics.encryptionTime).toBeLessThan(200); // Should encrypt within 200ms
      expect(metrics.decryptionTime).toBeLessThan(200); // Should decrypt within 200ms
      expect(metrics.throughput).toBeGreaterThan(100); // Should handle at least 100 operations per second
    });
  });

  describe('Memory Consumption Tests', () => {
    it('should establish memory usage baseline', async () => {
      const baseline = await resourceMonitor.measureMemoryBaseline();
      expect(baseline.initialMemory).toBeLessThan(50 * 1024 * 1024); // Should use less than 50MB initially
      expect(baseline.heapSize).toBeLessThan(30 * 1024 * 1024); // Heap should be less than 30MB
    });

    it('should monitor memory growth during operation', async () => {
      const growthMetrics = await resourceMonitor.measureMemoryGrowth();
      expect(growthMetrics.memoryIncrease).toBeLessThan(10 * 1024 * 1024); // Should not grow more than 10MB
      expect(growthMetrics.peakMemory).toBeLessThan(100 * 1024 * 1024); // Should not exceed 100MB
    });
  });

  describe('Background Process CPU Usage', () => {
    it('should measure idle CPU usage', async () => {
      const idleMetrics = await resourceMonitor.measureIdleCPUUsage();
      expect(idleMetrics.cpuUsage).toBeLessThan(1); // Should use less than 1% CPU when idle
    });

    it('should measure active CPU usage', async () => {
      const activeMetrics = await resourceMonitor.measureActiveCPUUsage();
      expect(activeMetrics.cpuUsage).toBeLessThan(10); // Should use less than 10% CPU during active operations
      expect(activeMetrics.cpuSpikes).toBeLessThan(20); // Should not spike above 20% CPU
    });
  });

  describe('Battery Impact Assessment', () => {
    it('should measure power consumption during idle state', async () => {
      const idleMetrics = await resourceMonitor.measureIdlePowerConsumption();
      expect(idleMetrics.powerUsage).toBeLessThan(0.1); // Should use less than 0.1 watts when idle
    });

    it('should measure power consumption during active state', async () => {
      const activeMetrics = await resourceMonitor.measureActivePowerConsumption();
      expect(activeMetrics.powerUsage).toBeLessThan(0.5); // Should use less than 0.5 watts during active operations
      expect(activeMetrics.powerSpikes).toBeLessThan(1.0); // Should not spike above 1.0 watts
    });
  });

  describe('Network Bandwidth Usage', () => {
    it('should measure initial connection bandwidth', async () => {
      const metrics = await networkMonitor.measureConnectionBandwidth();
      expect(metrics.downloadSpeed).toBeGreaterThan(1000); // Should achieve at least 1Mbps
      expect(metrics.uploadSpeed).toBeGreaterThan(500); // Should achieve at least 500Kbps
    });

    it('should measure data transfer efficiency', async () => {
      const metrics = await networkMonitor.measureDataTransferEfficiency();
      expect(metrics.bytesPerRequest).toBeLessThan(1024 * 1024); // Should transfer less than 1MB per request
      expect(metrics.requestsPerMinute).toBeLessThan(60); // Should make less than 60 requests per minute
    });
  });

  describe('Tor Routing Latency', () => {
    it('should measure Tor connection establishment time', async () => {
      const metrics = await torPerformance.measureConnectionTime();
      expect(metrics.connectionTime).toBeLessThan(5000); // Should connect within 5 seconds
      expect(metrics.circuitEstablishmentTime).toBeLessThan(3000); // Should establish circuit within 3 seconds
    });

    it('should measure Tor routing latency', async () => {
      const metrics = await torPerformance.measureRoutingLatency();
      expect(metrics.averageLatency).toBeLessThan(1000); // Average latency should be less than 1 second
      expect(metrics.maxLatency).toBeLessThan(3000); // Maximum latency should be less than 3 seconds
    });
  });

  describe('WebAssembly Performance', () => {
    it('should measure WASM module loading time', async () => {
      const metrics = await wasmPerformance.measureModuleLoading();
      expect(metrics.loadTime).toBeLessThan(200); // Should load within 200ms
      expect(metrics.instantiationTime).toBeLessThan(100); // Should instantiate within 100ms
    });

    it('should measure WASM execution performance', async () => {
      const metrics = await wasmPerformance.measureExecutionPerformance();
      expect(metrics.executionTime).toBeLessThan(50); // Should execute within 50ms
      expect(metrics.memoryUsage).toBeLessThan(10 * 1024 * 1024); // Should use less than 10MB memory
    });
  });
}); 