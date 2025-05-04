import { HybridMessageSender } from '../hybrid-message-sender';
import { SmartRoutingManager } from '../../routing/smart-routing-manager';
import { TorService } from '../../tor/tor-service';
import { MeshNetwork } from '../../networks/mesh-network';
import { NetworkMonitor } from '../../performance/network-monitor';
import { TorBatteryOptimizer } from '../../security/tor-battery-optimizer';
import { MessageDeliveryManager } from '../../delivery/message-delivery-manager';

describe('HybridMessageSender', () => {
  let messageSender: HybridMessageSender;
  let mockRoutingManager: jest.Mocked<SmartRoutingManager>;
  let mockTorService: jest.Mocked<TorService>;
  let mockMeshNetwork: jest.Mocked<MeshNetwork>;
  let mockNetworkMonitor: jest.Mocked<NetworkMonitor>;
  let mockBatteryOptimizer: jest.Mocked<TorBatteryOptimizer>;
  let mockDeliveryManager: jest.Mocked<MessageDeliveryManager>;

  beforeEach(() => {
    mockRoutingManager = {
      evaluateOptimalRoute: jest.fn(),
      updateRoutingStrategy: jest.fn()
    } as any;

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

    mockDeliveryManager = {
      trackMessage: jest.fn(),
      updateDeliveryStatus: jest.fn(),
      getDeliveryStatus: jest.fn()
    } as any;

    messageSender = new HybridMessageSender(
      mockRoutingManager,
      mockTorService,
      mockMeshNetwork,
      mockNetworkMonitor,
      mockBatteryOptimizer,
      mockDeliveryManager
    );
  });

  describe('sendMessage', () => {
    it('should send message through TOR when TOR is optimal', async () => {
      const message = {
        content: 'test message',
        destination: 'test-destination',
        priority: 'NORMAL',
        securityLevel: 'MAXIMUM'
      };

      mockRoutingManager.evaluateOptimalRoute.mockResolvedValue({
        primaryProtocol: 'TOR',
        fallbackProtocols: ['MESH'],
        securityLevel: 'MAXIMUM',
        powerSavingMode: false
      });

      mockTorService.sendThroughTor.mockResolvedValue({
        success: true,
        messageId: 'test-message-id'
      });

      const result = await messageSender.sendMessage(message);

      expect(result.success).toBe(true);
      expect(mockTorService.sendThroughTor).toHaveBeenCalledWith(
        expect.objectContaining({
          content: message.content,
          destination: message.destination
        })
      );
    });

    it('should fallback to MESH when TOR fails', async () => {
      const message = {
        content: 'test message',
        destination: 'test-destination',
        priority: 'NORMAL',
        securityLevel: 'STANDARD'
      };

      mockRoutingManager.evaluateOptimalRoute.mockResolvedValue({
        primaryProtocol: 'TOR',
        fallbackProtocols: ['MESH'],
        securityLevel: 'STANDARD',
        powerSavingMode: false
      });

      mockTorService.sendThroughTor.mockRejectedValue(new Error('TOR failed'));
      mockMeshNetwork.sendMessage.mockResolvedValue({
        success: true,
        messageId: 'test-message-id'
      });

      const result = await messageSender.sendMessage(message);

      expect(result.success).toBe(true);
      expect(mockMeshNetwork.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          content: message.content,
          destination: message.destination
        })
      );
    });

    it('should track message delivery status', async () => {
      const message = {
        content: 'test message',
        destination: 'test-destination',
        priority: 'NORMAL',
        securityLevel: 'STANDARD'
      };

      mockRoutingManager.evaluateOptimalRoute.mockResolvedValue({
        primaryProtocol: 'TOR',
        fallbackProtocols: ['MESH'],
        securityLevel: 'STANDARD',
        powerSavingMode: false
      });

      mockTorService.sendThroughTor.mockResolvedValue({
        success: true,
        messageId: 'test-message-id'
      });

      await messageSender.sendMessage(message);

      expect(mockDeliveryManager.trackMessage).toHaveBeenCalledWith(
        'test-message-id',
        expect.objectContaining({
          protocol: 'TOR',
          status: 'SENT'
        })
      );
    });
  });
}); 