import { SmartRoutingManager, Protocol, SecurityLevel, MessagePriority } from '../smart-routing-manager';
import { TorService } from '../../tor/tor-service';
import { MeshNetwork } from '../../networks/mesh-network';
import { NetworkMonitor } from '../../performance/network-monitor';
import { TorBatteryOptimizer } from '../../security/tor-battery-optimizer';

describe('SmartRoutingManager', () => {
  let routingManager: SmartRoutingManager;
  let mockTorService: jest.Mocked<TorService>;
  let mockMeshNetwork: jest.Mocked<MeshNetwork>;
  let mockNetworkMonitor: jest.Mocked<NetworkMonitor>;
  let mockBatteryOptimizer: jest.Mocked<TorBatteryOptimizer>;

  beforeEach(() => {
    mockTorService = {
      sendThroughTor: jest.fn(),
      setConfig: jest.fn(),
      getStatus: jest.fn()
    } as any;

    mockMeshNetwork = {
      sendMessage: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
      getPeers: jest.fn()
    } as any;

    mockNetworkMonitor = {
      getNetworkStatus: jest.fn(),
      startMonitoring: jest.fn(),
      stopMonitoring: jest.fn()
    } as any;

    mockBatteryOptimizer = {
      getBatteryStatus: jest.fn(),
      optimizeForBattery: jest.fn()
    } as any;

    routingManager = new SmartRoutingManager(
      mockTorService,
      mockMeshNetwork,
      mockNetworkMonitor,
      mockBatteryOptimizer
    );
  });

  describe('evaluateOptimalRoute', () => {
    it('should return TOR protocol for maximum security level', async () => {
      const params = {
        destination: 'test-destination',
        messageSize: 1000,
        priority: MessagePriority.NORMAL,
        securityLevel: SecurityLevel.MAXIMUM
      };

      mockNetworkMonitor.getNetworkStatus.mockResolvedValue({
        internetAvailable: true,
        torAccessible: true,
        meshPeersAvailable: ['peer1'],
        latency: 100,
        bandwidth: 1000000
      });

      mockBatteryOptimizer.getBatteryStatus.mockResolvedValue({
        level: 80,
        isCharging: false,
        isLow: false,
        isCritical: false
      });

      const result = await routingManager.evaluateOptimalRoute(params);

      expect(result.primaryProtocol).toBe(Protocol.TOR);
      expect(result.securityLevel).toBe(SecurityLevel.MAXIMUM);
    });

    it('should return MESH protocol for offline scenario', async () => {
      const params = {
        destination: 'test-destination',
        messageSize: 1000,
        priority: MessagePriority.NORMAL,
        securityLevel: SecurityLevel.STANDARD
      };

      mockNetworkMonitor.getNetworkStatus.mockResolvedValue({
        internetAvailable: false,
        torAccessible: false,
        meshPeersAvailable: ['peer1'],
        latency: 0,
        bandwidth: 0
      });

      mockBatteryOptimizer.getBatteryStatus.mockResolvedValue({
        level: 80,
        isCharging: false,
        isLow: false,
        isCritical: false
      });

      const result = await routingManager.evaluateOptimalRoute(params);

      expect(result.primaryProtocol).toBe(Protocol.MESH);
      expect(result.fallbackProtocols).toHaveLength(0);
    });

    it('should return TOR_LIGHT for critical battery scenario', async () => {
      const params = {
        destination: 'test-destination',
        messageSize: 1000,
        priority: MessagePriority.LOW,
        securityLevel: SecurityLevel.STANDARD
      };

      mockNetworkMonitor.getNetworkStatus.mockResolvedValue({
        internetAvailable: true,
        torAccessible: true,
        meshPeersAvailable: ['peer1'],
        latency: 100,
        bandwidth: 1000000
      });

      mockBatteryOptimizer.getBatteryStatus.mockResolvedValue({
        level: 5,
        isCharging: false,
        isLow: true,
        isCritical: true
      });

      const result = await routingManager.evaluateOptimalRoute(params);

      expect(result.primaryProtocol).toBe(Protocol.TOR_LIGHT);
      expect(result.powerSavingMode).toBe(true);
    });
  });
}); 