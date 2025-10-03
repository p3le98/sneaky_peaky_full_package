/**
 * @fileoverview Message Service Factory
 * Creates a configured MessageService with appropriate dependencies
 */

import { CryptoContext, initCrypto } from '../crypto/init';
import { MessageService } from './message-service';
import { ReputationSystem } from '../../js/anti-abuse/reputation-system';
import { IssuedVcStore } from '../identity/issued-vc-store';
import { P2PTransport } from '../transport/p2p-transport';
import { TransportAdapter } from './transport-adapter';
import { HybridMessageSender } from './hybrid-message-sender';
import { TorService } from '../tor/tor-service';
import { MeshNetwork } from '../networks/mesh-network';
import { DirectTransport, DirectTransportConfig } from '../transport/direct-transport';
import { SecureStorage } from '../crypto/secure-storage';
import { PersistenceManager } from '../crypto/persistence';
import { SessionMigrationManager } from './session-migration-manager';
import { SecurityLevel } from '../core/security-levels';
import { SmartRoutingManager } from '../routing/smart-routing-manager';
import { NetworkMonitorImpl } from '../performance/network-monitor';
import { MessageDeliveryManagerImpl } from '../delivery/message-delivery-manager';
import { TorBatteryOptimizer, TorBatteryOptimizerConfig } from '../security/tor-battery-optimizer';

/**
 * Creates a configured MessageService with appropriate dependencies
 */
export class MessageServiceFactory {

  /**
   * Create a MessageService with all required dependencies
   * @param userId User ID
   * @param securityLevel Security level to use
   * @returns Configured MessageService instance
   */
  static async createMessageService(
    userId: string,
    securityLevel: SecurityLevel = SecurityLevel.ENHANCED
  ): Promise<MessageService> {
    
    // Initialize crypto context
    const cryptoContext = await initCrypto({ 
      requireQuantumResistance: securityLevel === SecurityLevel.MAXIMUM,
      useHardwareSecurity: securityLevel === SecurityLevel.MAXIMUM
    });
    
    // Initialize storage and persistence
    const secureStorage = new SecureStorage();
    const persistenceManager = new PersistenceManager(secureStorage, securityLevel);
    
    // Initialize transport components
    const torService = new TorService();
    const meshNetwork = new MeshNetwork();
    
    // Create direct transport with appropriate configuration
    const directTransportConfig: DirectTransportConfig = {
      serverUrl: 'wss://direct-messaging.example.com',
      connectionTimeout: 30000,
      encryption: true,
      retry: {
        maxAttempts: 5,
        baseDelay: 1000,
        maxDelay: 30000
      }
    };
    const directTransport = new DirectTransport(directTransportConfig);
    
    // Initialize required components for HybridMessageSender
    const networkMonitor = new NetworkMonitorImpl(torService, meshNetwork);
    // Create a proper TorBatteryOptimizer instance
    const batteryOptimizer = new TorBatteryOptimizer();
    const deliveryManager = new MessageDeliveryManagerImpl();
    // SmartRoutingManager requires TorService, I2PService, and SecureStorage
    const routingManager = new SmartRoutingManager(
      torService, 
      // Mock I2P service for now
      { getStatus: () => 'DISCONNECTED', connect: async () => {} }, 
      secureStorage
    );
    
    // Create a hybrid message sender with all required dependencies
    const hybridMessageSender = new HybridMessageSender(
      routingManager,
      torService,
      meshNetwork,
      networkMonitor,
      batteryOptimizer,
      deliveryManager,
      directTransport
    );
    
    // Create transport adapter with all transports
    const transportAdapter = new TransportAdapter(
      hybridMessageSender, 
      torService, 
      meshNetwork,
      directTransport
    );
    
    // Initialize transport
    const p2pTransport = new P2PTransport();
    
    // Initialize reputation system and VC store
    const reputationSystem = new ReputationSystem();
    const issuedVcStore = new IssuedVcStore();
    
    // Create migration manager
    const migrationManager = new SessionMigrationManager(cryptoContext, persistenceManager);
    
    // Create message service
    const messageService = new MessageService(
      userId,
      reputationSystem,
      issuedVcStore,
      p2pTransport,
      transportAdapter,
      persistenceManager
    );
    
    // Connect migration manager to message service
    await messageService.setSessionMigrationManager(migrationManager);
    
    // Initialize message service
    await messageService.initialize({
      requireQuantumResistance: securityLevel === SecurityLevel.MAXIMUM,
      useHardwareSecurity: securityLevel === SecurityLevel.MAXIMUM
    });
    
    return messageService;
  }
} 