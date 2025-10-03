/**
 * @file network-integration.ts
 * @description Implements cross-network integration for the multi-layered distribution network
 * 
 * This serves as the high-level coordinator for routing messages across multiple
 * anonymity networks in our hybrid architecture.
 */

import { EventEmitter } from 'events';
import { TorService, TorStatus } from '../tor/tor-service';
import { I2PService } from '../i2p/i2p-service';
import { I2PStatus } from '../i2p/types';
import { HybridMixnetRouter, MixnetStatus, MixnetNetworkType } from './hybrid-mixnet-router';
import { P2PTransport } from '../transport/p2p-transport';
import { SecurityLevel } from './smart-routing-manager';
import { SecureStorage } from '../crypto/secure-storage';
import { NetworkStateMonitor } from '../networks/network-state-monitor';
import { CircuitHealthMonitor } from '../networks/circuit-health-monitor';
import { SecurityAuditLogger, EventType } from '../crypto/security-audit-logger';
import { CrossNetworkBridge } from '../crypto/cross-network-bridge';

/**
 * Network integration status
 */
export enum NetworkIntegrationStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  PARTIAL = 'PARTIAL',
  ERROR = 'ERROR'
}

/**
 * Message routing statistics
 */
export interface RoutingStats {
  messagesRouted: number;
  messagesFailed: number;
  bytesSent: number;
  avgLatency: number;
  networkDistribution: Map<string, number>;
  lastUpdated: number;
}

/**
 * Network availability status
 */
export interface NetworkAvailability {
  tor: boolean;
  i2p: boolean;
  libp2p: boolean;
  bridged: boolean;
}

/**
 * Network bridge configuration
 */
export interface BridgeConfig {
  enabled: boolean;
  tor2i2p: boolean;
  i2p2tor: boolean;
  p2p2tor: boolean;
  p2p2i2p: boolean;
  useFallback: boolean;
}

/**
 * Routing protocol for messages
 */
export enum RoutingProtocol {
  TOR_ONLY = 'TOR_ONLY',
  I2P_ONLY = 'I2P_ONLY',
  P2P_ONLY = 'P2P_ONLY',
  HYBRID_TOR_I2P = 'HYBRID_TOR_I2P',
  HYBRID_TOR_P2P = 'HYBRID_TOR_P2P',
  HYBRID_I2P_P2P = 'HYBRID_I2P_P2P',
  FULL_HYBRID = 'FULL_HYBRID',
  AUTO = 'AUTO'
}

/**
 * Default bridge configuration
 */
const DEFAULT_BRIDGE_CONFIG: BridgeConfig = {
  enabled: true,
  tor2i2p: true,
  i2p2tor: true,
  p2p2tor: true,
  p2p2i2p: true,
  useFallback: true
};

/**
 * Network Integration Module
 * 
 * This class serves as the central coordinator for routing messages across 
 * different anonymity networks, handling protocol translation, network health
 * monitoring, and dynamic routing decisions.
 */
export class NetworkIntegration extends EventEmitter {
  private torService: TorService;
  private i2pService: I2PService;
  private mixnetRouter: HybridMixnetRouter;
  private p2pTransport: P2PTransport;
  private secureStorage: SecureStorage;
  private securityAuditLogger: SecurityAuditLogger;
  private status: NetworkIntegrationStatus = NetworkIntegrationStatus.DISCONNECTED;
  private bridgeConfig: BridgeConfig;
  private availableNetworks: NetworkAvailability = {
    tor: false,
    i2p: false,
    libp2p: false,
    bridged: false
  };
  private routingStats: RoutingStats = {
    messagesRouted: 0,
    messagesFailed: 0,
    bytesSent: 0,
    avgLatency: 0,
    networkDistribution: new Map(),
    lastUpdated: Date.now()
  };
  private healthMonitor: CircuitHealthMonitor;
  private networkStateMonitor: NetworkStateMonitor;
  private bridgeNodes: Map<string, any> = new Map();
  private reconnectTimers: Map<string, NodeJS.Timeout> = new Map();
  private isInitialized: boolean = false;
  private crossNetworkBridge: CrossNetworkBridge;
  
  /**
   * Create a new Network Integration instance
   */
  constructor(
    torService: TorService,
    i2pService: I2PService,
    mixnetRouter: HybridMixnetRouter,
    p2pTransport: P2PTransport,
    secureStorage: SecureStorage,
    bridgeConfig: Partial<BridgeConfig> = {}
  ) {
    super();
    this.torService = torService;
    this.i2pService = i2pService;
    this.mixnetRouter = mixnetRouter;
    this.p2pTransport = p2pTransport;
    this.secureStorage = secureStorage;
    this.bridgeConfig = { ...DEFAULT_BRIDGE_CONFIG, ...bridgeConfig };
    this.securityAuditLogger = new SecurityAuditLogger(secureStorage);
    this.healthMonitor = new CircuitHealthMonitor(mixnetRouter);
    this.networkStateMonitor = new NetworkStateMonitor();
    
    this.setupEventListeners();
  }
  
  /**
   * Initialize the network integration
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }
    
    try {
      this.setStatus(NetworkIntegrationStatus.CONNECTING);
      
      // Initialize network services
      this.securityAuditLogger.logEvent({
        eventType: EventType.SESSION_INIT,
        metadata: {
          component: 'NetworkIntegration',
          action: 'initialize'
        }
      });
      
      // Initialize network monitors
      await this.healthMonitor.initialize();
      await this.networkStateMonitor.initialize();
      
      // Initialize bridge nodes if enabled
      if (this.bridgeConfig.enabled) {
        await this.initializeBridgeNodes();
      }
      
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('Failed to initialize network integration:', error);
      this.securityAuditLogger.logEvent({
        eventType: EventType.ERROR,
        metadata: {
          component: 'NetworkIntegration',
          action: 'initialize',
          error: error instanceof Error ? error.message : String(error)
        }
      });
      this.setStatus(NetworkIntegrationStatus.ERROR);
      return false;
    }
  }
  
  /**
   * Connect to all available networks
   */
  async connect(): Promise<boolean> {
    if (!this.isInitialized) {
      await this.initialize();
    }
    
    try {
      this.setStatus(NetworkIntegrationStatus.CONNECTING);
      
      // Start connecting to networks
      const torPromise = this.torService.connect().catch(err => {
        console.error('Tor connection failed:', err);
        return false;
      });
      
      const i2pPromise = this.i2pService.connect().catch(err => {
        console.error('I2P connection failed:', err);
        return false;
      });
      
      const p2pPromise = this.p2pTransport.initialize().then(() => true).catch(err => {
        console.error('P2P initialization failed:', err);
        return false;
      });
      
      // Wait for all networks to connect
      const [torConnected, i2pConnected, p2pConnected] = await Promise.all([
        torPromise, i2pPromise, p2pPromise
      ]);
      
      // Update network availability
      this.availableNetworks.tor = Boolean(torConnected);
      this.availableNetworks.i2p = Boolean(i2pConnected);
      this.availableNetworks.libp2p = Boolean(p2pConnected);
      
      // Connect mixnet if at least one of Tor or I2P is available
      let mixnetConnected = false;
      if (torConnected || i2pConnected) {
        mixnetConnected = await this.mixnetRouter.connect();
      }
      
      // Set up bridge connections if enabled and necessary networks are available
      if (this.bridgeConfig.enabled) {
        await this.setupBridgeConnections();
      }
      
      // Set appropriate status based on network availability
      if (torConnected && i2pConnected && p2pConnected) {
        this.setStatus(NetworkIntegrationStatus.CONNECTED);
        return true;
      } else if (torConnected || i2pConnected || p2pConnected) {
        this.setStatus(NetworkIntegrationStatus.PARTIAL);
        return true;
      } else {
        this.setStatus(NetworkIntegrationStatus.ERROR);
        return false;
      }
    } catch (error) {
      console.error('Failed to connect network integration:', error);
      this.securityAuditLogger.logEvent({
        eventType: EventType.ERROR,
        metadata: {
          component: 'NetworkIntegration',
          action: 'connect',
          error: error instanceof Error ? error.message : String(error)
        }
      });
      this.setStatus(NetworkIntegrationStatus.ERROR);
      return false;
    }
  }
  
  /**
   * Disconnect from all networks
   */
  async disconnect(): Promise<void> {
    try {
      // Disable bridge
      if (this.crossNetworkBridge) {
        this.crossNetworkBridge.disable();
      }
      
      // Disconnect from all networks
      const torPromise = this.torService.disconnect().catch(err => {
        console.error('Tor disconnect error:', err);
      });
      
      const i2pPromise = this.i2pService.disconnect().catch(err => {
        console.error('I2P disconnect error:', err);
      });
      
      const mixnetPromise = this.mixnetRouter.disconnect().catch(err => {
        console.error('Mixnet disconnect error:', err);
      });
      
      // Wait for all networks to disconnect
      await Promise.all([torPromise, i2pPromise, mixnetPromise]);
      
      // Cancel any reconnect timers
      for (const timer of this.reconnectTimers.values()) {
        clearTimeout(timer);
      }
      this.reconnectTimers.clear();
      
      // Update state
      this.availableNetworks = {
        tor: false,
        i2p: false,
        libp2p: false,
        bridged: false
      };
      
      this.setStatus(NetworkIntegrationStatus.DISCONNECTED);
    } catch (error) {
      console.error('Error during network integration disconnect:', error);
      // Still set disconnected status even if there were errors
      this.setStatus(NetworkIntegrationStatus.DISCONNECTED);
    }
  }
  
  /**
   * Send a message using the most appropriate network
   */
  async sendMessage(
    data: Uint8Array,
    recipient: string,
    options: {
      protocol?: RoutingProtocol;
      securityLevel?: SecurityLevel;
      priority?: number;
      timeout?: number;
    } = {}
  ): Promise<{ success: boolean; messageId: string; network?: string }> {
    if (this.status !== NetworkIntegrationStatus.CONNECTED && 
        this.status !== NetworkIntegrationStatus.PARTIAL) {
      throw new Error(`Cannot send message: Network integration not connected (status: ${this.status})`);
    }
    
    const protocol = options.protocol || RoutingProtocol.AUTO;
    const securityLevel = options.securityLevel || SecurityLevel.STANDARD;
    const timeout = options.timeout || 60000; // Default 60 seconds
    
    // Generate a message ID for tracking
    const messageId = crypto.randomUUID();
    
    try {
      // Determine the best routing protocol based on settings and availability
      const routingProtocol = await this.determineBestRoutingProtocol(protocol, securityLevel);
      
      // Set up timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Message routing timed out')), timeout);
      });
      
      // Route the message based on protocol
      const routingPromise = this.routeMessageByProtocol(
        data, recipient, routingProtocol, securityLevel, messageId
      );
      
      // Wait for routing or timeout
      const result = await Promise.race([routingPromise, timeoutPromise]);
      
      // Update statistics
      this.routingStats.messagesRouted++;
      this.routingStats.bytesSent += data.length;
      
      // Update network distribution
      const network = result.network || routingProtocol;
      const currentCount = this.routingStats.networkDistribution.get(network) || 0;
      this.routingStats.networkDistribution.set(network, currentCount + 1);
      
      // Log success
      this.securityAuditLogger.logEvent({
        eventType: EventType.SESSION_INIT,
        securityLevel,
        metadata: {
          component: 'NetworkIntegration',
          action: 'send-message',
          messageId,
          protocol: routingProtocol,
          network: result.network,
          size: data.length
        }
      });
      
      return {
        success: true,
        messageId,
        network: result.network
      };
    } catch (error) {
      console.error('Failed to send message:', error);
      
      // Update failure statistics
      this.routingStats.messagesFailed++;
      
      // Log failure
      this.securityAuditLogger.logEvent({
        eventType: EventType.ERROR,
        securityLevel,
        metadata: {
          component: 'NetworkIntegration',
          action: 'send-message',
          messageId,
          error: error instanceof Error ? error.message : String(error)
        }
      });
      
      // If fallback is enabled and this wasn't already a fallback attempt,
      // try to route through a different protocol
      if (this.bridgeConfig.useFallback && 
          protocol !== RoutingProtocol.AUTO &&
          this.status === NetworkIntegrationStatus.CONNECTED) {
        try {
          console.log('Attempting fallback routing...');
          return await this.sendMessage(data, recipient, {
            ...options,
            protocol: RoutingProtocol.AUTO
          });
        } catch (fallbackError) {
          console.error('Fallback routing also failed:', fallbackError);
        }
      }
      
      return {
        success: false,
        messageId
      };
    }
  }
  
  /**
   * Route a message using the specified protocol
   * @private
   */
  private async routeMessageByProtocol(
    data: Uint8Array,
    recipient: string,
    protocol: RoutingProtocol,
    securityLevel: SecurityLevel,
    messageId: string
  ): Promise<{ success: boolean; network?: string }> {
    switch (protocol) {
      case RoutingProtocol.TOR_ONLY:
        await this.routeThroughTor(data, recipient, securityLevel);
        return { success: true, network: 'tor' };
        
      case RoutingProtocol.I2P_ONLY:
        await this.routeThroughI2P(data, recipient, securityLevel);
        return { success: true, network: 'i2p' };
        
      case RoutingProtocol.P2P_ONLY:
        await this.routeThroughP2P(data, recipient, securityLevel);
        return { success: true, network: 'p2p' };
        
      case RoutingProtocol.HYBRID_TOR_I2P:
        // Use mixnet router, which already handles the hybrid routing
        await this.mixnetRouter.sendData(data, recipient, securityLevel);
        return { success: true, network: 'hybrid_tor_i2p' };
        
      case RoutingProtocol.HYBRID_TOR_P2P:
        await this.routeThroughHybridTorP2P(data, recipient, securityLevel);
        return { success: true, network: 'hybrid_tor_p2p' };
        
      case RoutingProtocol.HYBRID_I2P_P2P:
        await this.routeThroughHybridI2pP2P(data, recipient, securityLevel);
        return { success: true, network: 'hybrid_i2p_p2p' };
        
      case RoutingProtocol.FULL_HYBRID:
        await this.routeThroughFullHybrid(data, recipient, securityLevel);
        return { success: true, network: 'full_hybrid' };
        
      default:
        // Auto - we already determined the best protocol earlier
        throw new Error(`Unknown routing protocol: ${protocol}`);
    }
  }
  
  /**
   * Route data through Tor only
   * @private
   */
  private async routeThroughTor(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    if (this.torService.getStatus() !== TorStatus.READY) {
      throw new Error('Tor service is not ready');
    }
    
    // Get a Tor circuit from the mixnet router
    const torCircuit = this.healthMonitor.getBestCircuit(MixnetNetworkType.TOR, securityLevel);
    if (!torCircuit) {
      throw new Error('No suitable Tor circuit available');
    }
    
    // Send the data through Tor
    await this.mixnetRouter.sendData(data, recipient, securityLevel);
  }
  
  /**
   * Route data through I2P only
   * @private
   */
  private async routeThroughI2P(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    if (this.i2pService.getStatus() !== I2PStatus.CONNECTED) {
      throw new Error('I2P service is not connected');
    }
    
    // Get a I2P circuit from the mixnet router
    const i2pCircuit = this.healthMonitor.getBestCircuit(MixnetNetworkType.I2P, securityLevel);
    if (!i2pCircuit) {
      throw new Error('No suitable I2P circuit available');
    }
    
    // Send the data through I2P
    await this.mixnetRouter.sendData(data, recipient, securityLevel);
  }
  
  /**
   * Route data through P2P (Libp2p) only
   * @private
   */
  private async routeThroughP2P(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    if (!this.availableNetworks.libp2p) {
      throw new Error('P2P transport is not available');
    }
    
    // For P2P routing, we need to format the recipient as a libp2p address
    const p2pRecipient = this.formatP2PRecipient(recipient);
    
    // Send the data through P2P
    await this.p2pTransport.sendMessage(p2pRecipient, data);
  }
  
  /**
   * Format a recipient for P2P transport
   * @private
   */
  private formatP2PRecipient(recipient: string): string {
    // If the recipient already looks like a libp2p address, use it directly
    if (recipient.startsWith('/p2p/') || recipient.startsWith('/ip4/') || recipient.startsWith('/ip6/')) {
      return recipient;
    }
    
    // Otherwise, assume it's a peer ID and format accordingly
    return `/p2p/${recipient}`;
  }
  
  /**
   * Route data through a hybrid of Tor and P2P
   * @private
   */
  private async routeThroughHybridTorP2P(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    if (!this.availableNetworks.tor || !this.availableNetworks.libp2p) {
      throw new Error('Required networks (Tor, P2P) are not available');
    }
    
    // For hybrid routing, we split the message into parts
    // and route each part through a different network
    
    // For simplicity in this implementation, we'll route through Tor
    await this.routeThroughTor(data, recipient, securityLevel);
  }
  
  /**
   * Route data through a hybrid of I2P and P2P
   * @private
   */
  private async routeThroughHybridI2pP2P(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    if (!this.availableNetworks.i2p || !this.availableNetworks.libp2p) {
      throw new Error('Required networks (I2P, P2P) are not available');
    }
    
    // For simplicity in this implementation, we'll route through I2P
    await this.routeThroughI2P(data, recipient, securityLevel);
  }
  
  /**
   * Route data through all available networks
   * @private
   */
  private async routeThroughFullHybrid(
    data: Uint8Array,
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<void> {
    // For maximum security, we use all available networks
    // For simplicity, we'll use the mixnet router which can handle Tor and I2P
    await this.mixnetRouter.sendData(data, recipient, securityLevel);
  }
  
  /**
   * Determine the best routing protocol based on available networks
   * and security requirements
   * @private
   */
  private async determineBestRoutingProtocol(
    requested: RoutingProtocol,
    securityLevel: SecurityLevel
  ): Promise<RoutingProtocol> {
    if (requested !== RoutingProtocol.AUTO) {
      // Check if the requested protocol is available
      switch (requested) {
        case RoutingProtocol.TOR_ONLY:
          if (!this.availableNetworks.tor) {
            throw new Error('Tor network is not available');
          }
          break;
          
        case RoutingProtocol.I2P_ONLY:
          if (!this.availableNetworks.i2p) {
            throw new Error('I2P network is not available');
          }
          break;
          
        case RoutingProtocol.P2P_ONLY:
          if (!this.availableNetworks.libp2p) {
            throw new Error('P2P network is not available');
          }
          break;
          
        case RoutingProtocol.HYBRID_TOR_I2P:
          if (!this.availableNetworks.tor && !this.availableNetworks.i2p) {
            throw new Error('Neither Tor nor I2P networks are available');
          }
          break;
          
        case RoutingProtocol.HYBRID_TOR_P2P:
          if (!this.availableNetworks.tor || !this.availableNetworks.libp2p) {
            throw new Error('Required networks (Tor, P2P) are not available');
          }
          break;
          
        case RoutingProtocol.HYBRID_I2P_P2P:
          if (!this.availableNetworks.i2p || !this.availableNetworks.libp2p) {
            throw new Error('Required networks (I2P, P2P) are not available');
          }
          break;
          
        case RoutingProtocol.FULL_HYBRID:
          if (!this.availableNetworks.tor && !this.availableNetworks.i2p && !this.availableNetworks.libp2p) {
            throw new Error('No networks are available');
          }
          break;
      }
      
      return requested;
    }
    
    // AUTO mode - determine the best protocol based on security level and availability
    
    // For maximum security, use all available networks if possible
    if (securityLevel === SecurityLevel.MAXIMUM) {
      if (this.availableNetworks.tor && this.availableNetworks.i2p) {
        return RoutingProtocol.HYBRID_TOR_I2P;
      } else if (this.availableNetworks.tor) {
        return RoutingProtocol.TOR_ONLY;
      } else if (this.availableNetworks.i2p) {
        return RoutingProtocol.I2P_ONLY;
      } else if (this.availableNetworks.libp2p) {
        return RoutingProtocol.P2P_ONLY;
      }
    }
    
    // For high security, prefer Tor or I2P
    if (securityLevel === SecurityLevel.HIGH) {
      if (this.availableNetworks.tor) {
        return RoutingProtocol.TOR_ONLY;
      } else if (this.availableNetworks.i2p) {
        return RoutingProtocol.I2P_ONLY;
      } else if (this.availableNetworks.libp2p) {
        return RoutingProtocol.P2P_ONLY;
      }
    }
    
    // For standard security, use whatever is available with preference order
    if (this.availableNetworks.tor) {
      return RoutingProtocol.TOR_ONLY;
    } else if (this.availableNetworks.i2p) {
      return RoutingProtocol.I2P_ONLY;
    } else if (this.availableNetworks.libp2p) {
      return RoutingProtocol.P2P_ONLY;
    }
    
    throw new Error('No networks are available for routing');
  }
  
  /**
   * Initialize bridge nodes for cross-network routing
   * @private
   */
  private async initializeBridgeNodes(): Promise<void> {
    console.log('Initializing bridge nodes...');
    
    // Initialize the CrossNetworkBridge with appropriate security level
    this.crossNetworkBridge = new CrossNetworkBridge(
      this.torService,
      this.i2pService,
      {
        enabled: this.bridgeConfig.enabled,
        securityLevel: SecurityLevel.HIGH, // Default to high security
        useZeroKnowledgeProofs: true,
        useDeterministicRouting: false,
        enablePadding: true,
        useBlindSignatures: true,
        trafficNormalization: true,
        bridgeDelayMs: 50
      }
    );
    
    // Enable the bridge
    if (this.bridgeConfig.enabled) {
      const bridgeEnabled = this.crossNetworkBridge.enable();
      if (!bridgeEnabled) {
        console.warn('Failed to enable cross-network bridge');
      }
    }
    
    // Mark bridges as available
    this.availableNetworks.bridged = this.bridgeConfig.enabled;
    
    // Log bridge initialization
    this.securityAuditLogger.logEvent({
      eventType: EventType.SESSION_INIT,
      metadata: {
        component: 'NetworkIntegration',
        action: 'initialize-bridges',
        enabled: this.bridgeConfig.enabled
      }
    });
  }
  
  /**
   * Set up bridge connections between networks
   * @private
   */
  private async setupBridgeConnections(): Promise<void> {
    if (!this.crossNetworkBridge) {
      await this.initializeBridgeNodes();
    }
    
    // Check network availability and configure bridges
    // Connect networks through bridge nodes if needed
    if (this.bridgeConfig.tor2i2p && this.availableNetworks.tor && this.availableNetworks.i2p) {
      console.log('Setting up Tor to I2P bridge...');
      // The actual bridging happens dynamically when messages are sent
      
      // Log bridge setup
      this.securityAuditLogger.logEvent({
        eventType: EventType.SESSION_INIT,
        metadata: {
          component: 'NetworkIntegration',
          action: 'setup-bridge',
          bridge: 'tor-to-i2p'
        }
      });
    }
    
    if (this.bridgeConfig.i2p2tor && this.availableNetworks.i2p && this.availableNetworks.tor) {
      console.log('Setting up I2P to Tor bridge...');
      // The actual bridging happens dynamically when messages are sent
      
      // Log bridge setup
      this.securityAuditLogger.logEvent({
        eventType: EventType.SESSION_INIT,
        metadata: {
          component: 'NetworkIntegration',
          action: 'setup-bridge',
          bridge: 'i2p-to-tor'
        }
      });
    }
    
    if (this.bridgeConfig.p2p2tor && this.availableNetworks.libp2p && this.availableNetworks.tor) {
      console.log('Setting up P2P to Tor bridge...');
      // Placeholder for P2P to Tor bridging
    }
    
    if (this.bridgeConfig.p2p2i2p && this.availableNetworks.libp2p && this.availableNetworks.i2p) {
      console.log('Setting up P2P to I2P bridge...');
      // Placeholder for P2P to I2P bridging
    }
  }
  
  /**
   * Set up event listeners for network services
   * @private
   */
  private setupEventListeners(): void {
    // Listen for Tor status changes
    this.torService.on('status-change', (status: TorStatus) => {
      this.handleTorStatusChange(status);
    });
    
    // Listen for I2P status changes
    this.i2pService.on('status-change', (status: I2PStatus) => {
      this.handleI2PStatusChange(status);
    });
    
    // Listen for mixnet status changes
    this.mixnetRouter.on('status-change', (status: MixnetStatus) => {
      this.handleMixnetStatusChange(status);
    });
    
    // Listen for health monitor alerts
    this.healthMonitor.on('circuit-health-alert', (circuitId: string, issue: string) => {
      this.handleCircuitHealthAlert(circuitId, issue);
    });
    
    // Listen for network state changes
    this.networkStateMonitor.on('network-state-change', (state: any) => {
      this.handleNetworkStateChange(state);
    });
  }
  
  /**
   * Handle Tor status changes
   * @private
   */
  private handleTorStatusChange(status: TorStatus): void {
    console.log(`Tor status changed to: ${status}`);
    
    this.availableNetworks.tor = (status === TorStatus.READY);
    this.updateIntegrationStatus();
  }
  
  /**
   * Handle I2P status changes
   * @private
   */
  private handleI2PStatusChange(status: I2PStatus): void {
    console.log(`I2P status changed to: ${status}`);
    
    this.availableNetworks.i2p = (status === I2PStatus.CONNECTED);
    this.updateIntegrationStatus();
  }
  
  /**
   * Handle mixnet status changes
   * @private
   */
  private handleMixnetStatusChange(status: MixnetStatus): void {
    console.log(`Mixnet status changed to: ${status}`);
    
    // If mixnet becomes disconnected, check if we need to reconnect it
    if (status === MixnetStatus.DISCONNECTED && 
        (this.availableNetworks.tor || this.availableNetworks.i2p)) {
      this.reconnectMixnet();
    }
  }
  
  /**
   * Handle circuit health alerts
   * @private
   */
  private handleCircuitHealthAlert(circuitId: string, issue: string): void {
    console.log(`Circuit health alert for ${circuitId}: ${issue}`);
    
    // In a real implementation, this would take corrective action
    // For example, removing the circuit from use, creating a new circuit, etc.
  }
  
  /**
   * Handle network state changes
   * @private
   */
  private handleNetworkStateChange(state: any): void {
    console.log('Network state changed:', state);
    
    // In a real implementation, this would adjust routing strategies
    // based on network conditions
  }
  
  /**
   * Reconnect mixnet router
   * @private
   */
  private reconnectMixnet(): void {
    if (!this.reconnectTimers.has('mixnet')) {
      console.log('Scheduling mixnet reconnection...');
      
      const timer = setTimeout(async () => {
        try {
          console.log('Attempting to reconnect mixnet...');
          await this.mixnetRouter.connect();
          this.reconnectTimers.delete('mixnet');
        } catch (error) {
          console.error('Failed to reconnect mixnet:', error);
        }
      }, 5000); // Wait 5 seconds before trying to reconnect
      
      this.reconnectTimers.set('mixnet', timer);
    }
  }
  
  /**
   * Update the overall integration status based on network availability
   * @private
   */
  private updateIntegrationStatus(): void {
    if (this.availableNetworks.tor && this.availableNetworks.i2p && this.availableNetworks.libp2p) {
      this.setStatus(NetworkIntegrationStatus.CONNECTED);
    } else if (this.availableNetworks.tor || this.availableNetworks.i2p || this.availableNetworks.libp2p) {
      this.setStatus(NetworkIntegrationStatus.PARTIAL);
    } else {
      this.setStatus(NetworkIntegrationStatus.DISCONNECTED);
    }
  }
  
  /**
   * Set the integration status and emit events
   * @private
   */
  private setStatus(status: NetworkIntegrationStatus): void {
    if (this.status !== status) {
      this.status = status;
      this.emit('status-change', status);
      
      // Log status change
      this.securityAuditLogger.logEvent({
        eventType: EventType.SESSION_INIT,
        metadata: {
          component: 'NetworkIntegration',
          status,
          availableNetworks: { ...this.availableNetworks }
        }
      });
    }
  }
  
  /**
   * Get the current integration status
   */
  getStatus(): NetworkIntegrationStatus {
    return this.status;
  }
  
  /**
   * Get currently available networks
   */
  getAvailableNetworks(): NetworkAvailability {
    return { ...this.availableNetworks };
  }
  
  /**
   * Get routing statistics
   */
  getRoutingStats(): RoutingStats {
    // Update the lastUpdated timestamp
    this.routingStats.lastUpdated = Date.now();
    return { ...this.routingStats };
  }

  /**
   * Bridge a message from Tor to I2P
   * @param data Data to send
   * @param destination I2P destination
   */
  async bridgeTorToI2P(data: Uint8Array, destination: any): Promise<boolean> {
    if (!this.availableNetworks.bridged || !this.crossNetworkBridge) {
      throw new Error('Bridge not available');
    }
    
    // Log operation at system level without message correlation
    this.securityAuditLogger.logEvent({
      eventType: EventType.ENCRYPTION,
      metadata: {
        component: 'NetworkIntegration',
        action: 'bridge-tor-to-i2p',
        dataSize: data.length
      }
    });
    
    return await this.crossNetworkBridge.bridgeTorToI2P(data, destination);
  }
  
  /**
   * Bridge a message from I2P to Tor
   * @param data Data to send
   * @param torCircuitId Tor circuit ID
   * @param destination Tor destination
   */
  async bridgeI2PToTor(
    data: Uint8Array, 
    torCircuitId: string, 
    destination: string
  ): Promise<Uint8Array | null> {
    if (!this.availableNetworks.bridged || !this.crossNetworkBridge) {
      throw new Error('Bridge not available');
    }
    
    // Log operation at system level without message correlation
    this.securityAuditLogger.logEvent({
      eventType: EventType.ENCRYPTION,
      metadata: {
        component: 'NetworkIntegration',
        action: 'bridge-i2p-to-tor',
        dataSize: data.length
      }
    });
    
    return await this.crossNetworkBridge.bridgeI2PToTor(data, torCircuitId, destination);
  }
} 