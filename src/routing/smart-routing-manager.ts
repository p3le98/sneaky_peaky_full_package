import { TorService } from '../tor/tor-service';
import { MeshNetwork } from '../networks/mesh-network';
import { NetworkMonitor } from '../performance/network-monitor';
import { TorBatteryOptimizer } from '../security/tor-battery-optimizer';

export enum Protocol {
  TOR = 'tor',
  MESH = 'mesh',
  HYBRID = 'hybrid',
  TOR_LIGHT = 'tor_light'
}

export enum SecurityLevel {
  MAXIMUM = 'maximum',
  HIGH = 'high',
  STANDARD = 'standard',
  LOW = 'low'
}

export enum MessagePriority {
  URGENT = 'urgent',
  HIGH = 'high',
  NORMAL = 'normal',
  LOW = 'low'
}

export interface RouteDecision {
  primaryProtocol: Protocol;
  fallbackProtocols: Protocol[];
  securityLevel: SecurityLevel;
  powerSavingMode: boolean;
}

export interface RouteParams {
  destination: string;
  messageSize: number;
  priority: MessagePriority;
  securityLevel: SecurityLevel;
  networkStatus: NetworkStatus;
  batteryStatus: BatteryStatus;
}

interface NetworkStatus {
  internetAvailable: boolean;
  torAccessible: boolean;
  meshPeersAvailable: string[];
  latency: number;
  bandwidth: number;
}

interface BatteryStatus {
  level: number;
  isCharging: boolean;
  isLow: boolean;
  isCritical: boolean;
}

export class SmartRoutingManager {
  constructor(
    private torService: TorService,
    private meshNetwork: MeshNetwork,
    private networkMonitor: NetworkMonitor,
    private batteryOptimizer: TorBatteryOptimizer
  ) {}

  async evaluateOptimalRoute(params: Omit<RouteParams, 'networkStatus' | 'batteryStatus'>): Promise<RouteDecision> {
    const networkStatus = await this.networkMonitor.getNetworkStatus();
    const batteryStatus = await this.batteryOptimizer.getBatteryStatus();

    return this.computeOptimalRoute({
      ...params,
      networkStatus,
      batteryStatus
    });
  }

  private computeOptimalRoute(params: RouteParams): RouteDecision {
    // Base decision on security level first
    if (params.securityLevel === SecurityLevel.MAXIMUM) {
      return this.computeMaximumSecurityRoute(params);
    }

    // Then consider battery status
    if (params.batteryStatus.isCritical && params.priority !== MessagePriority.URGENT) {
      return this.computeEmergencyRoute(params);
    }

    // Then network conditions
    if (!params.networkStatus.internetAvailable) {
      return this.computeOfflineRoute(params);
    }

    // Default to hybrid approach
    return this.computeHybridRoute(params);
  }

  private computeMaximumSecurityRoute(params: RouteParams): RouteDecision {
    return {
      primaryProtocol: Protocol.TOR,
      fallbackProtocols: [Protocol.MESH],
      securityLevel: SecurityLevel.MAXIMUM,
      powerSavingMode: false
    };
  }

  private computeEmergencyRoute(params: RouteParams): RouteDecision {
    return {
      primaryProtocol: Protocol.MESH,
      fallbackProtocols: [Protocol.TOR_LIGHT],
      securityLevel: SecurityLevel.STANDARD,
      powerSavingMode: true
    };
  }

  private computeOfflineRoute(params: RouteParams): RouteDecision {
    return {
      primaryProtocol: Protocol.MESH,
      fallbackProtocols: [],
      securityLevel: params.securityLevel,
      powerSavingMode: true
    };
  }

  private computeHybridRoute(params: RouteParams): RouteDecision {
    const protocols: Protocol[] = [];
    
    // Add Tor if available and not in critical battery
    if (params.networkStatus.torAccessible && !params.batteryStatus.isCritical) {
      protocols.push(Protocol.TOR);
    }
    
    // Add mesh if peers are available
    if (params.networkStatus.meshPeersAvailable.length > 0) {
      protocols.push(Protocol.MESH);
    }

    return {
      primaryProtocol: protocols[0] || Protocol.TOR_LIGHT,
      fallbackProtocols: protocols.slice(1),
      securityLevel: params.securityLevel,
      powerSavingMode: params.batteryStatus.isLow
    };
  }
} 