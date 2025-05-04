import { SmartRoutingManager, Protocol, SecurityLevel, MessagePriority, RouteDecision, RouteParams } from './smart-routing-manager';
import { TorBatteryOptimizer } from '../security/tor-battery-optimizer';

interface BatteryAwareRouteParams extends RouteParams {
  batteryThresholds: {
    low: number;
    critical: number;
  };
}

export class BatteryAwareRouter extends SmartRoutingManager {
  constructor(
    torService: TorService,
    meshNetwork: MeshNetwork,
    networkMonitor: NetworkMonitor,
    batteryOptimizer: TorBatteryOptimizer,
    private batteryThresholds = {
      low: 20,
      critical: 10
    }
  ) {
    super(torService, meshNetwork, networkMonitor, batteryOptimizer);
  }

  async evaluateOptimalRoute(params: Omit<BatteryAwareRouteParams, 'networkStatus' | 'batteryStatus'>): Promise<RouteDecision> {
    const networkStatus = await this.networkMonitor.getNetworkStatus();
    const batteryStatus = await this.batteryOptimizer.getBatteryStatus();

    return this.computeBatteryAwareRoute({
      ...params,
      networkStatus,
      batteryStatus,
      batteryThresholds: this.batteryThresholds
    });
  }

  private computeBatteryAwareRoute(params: BatteryAwareRouteParams): RouteDecision {
    // First check battery status
    if (params.batteryStatus.isCritical && params.priority !== MessagePriority.URGENT) {
      return this.computeEmergencyRoute(params);
    }

    if (params.batteryStatus.isLow) {
      return this.computeLowPowerRoute(params);
    }

    // If battery is good, use standard routing
    return super.computeOptimalRoute(params);
  }

  private computeEmergencyRoute(params: BatteryAwareRouteParams): RouteDecision {
    // In critical battery, prioritize mesh network
    if (params.networkStatus.meshPeersAvailable.length > 0) {
      return {
        primaryProtocol: Protocol.MESH,
        fallbackProtocols: [],
        securityLevel: SecurityLevel.STANDARD,
        powerSavingMode: true
      };
    }

    // If no mesh peers, use Tor Light
    return {
      primaryProtocol: Protocol.TOR_LIGHT,
      fallbackProtocols: [],
      securityLevel: SecurityLevel.STANDARD,
      powerSavingMode: true
    };
  }

  private computeLowPowerRoute(params: BatteryAwareRouteParams): RouteDecision {
    const protocols: Protocol[] = [];

    // Add mesh if peers are available
    if (params.networkStatus.meshPeersAvailable.length > 0) {
      protocols.push(Protocol.MESH);
    }

    // Add Tor Light if internet is available
    if (params.networkStatus.internetAvailable) {
      protocols.push(Protocol.TOR_LIGHT);
    }

    // If no protocols available, fall back to standard Tor
    if (protocols.length === 0) {
      protocols.push(Protocol.TOR);
    }

    return {
      primaryProtocol: protocols[0],
      fallbackProtocols: protocols.slice(1),
      securityLevel: params.securityLevel,
      powerSavingMode: true
    };
  }

  private async optimizeForBattery(routeDecision: RouteDecision): Promise<RouteDecision> {
    // Apply battery optimizations to the route decision
    if (routeDecision.powerSavingMode) {
      return {
        ...routeDecision,
        primaryProtocol: this.optimizeProtocolForBattery(routeDecision.primaryProtocol),
        fallbackProtocols: routeDecision.fallbackProtocols.map(protocol => 
          this.optimizeProtocolForBattery(protocol)
        )
      };
    }

    return routeDecision;
  }

  private optimizeProtocolForBattery(protocol: Protocol): Protocol {
    switch (protocol) {
      case Protocol.TOR:
        return Protocol.TOR_LIGHT;
      case Protocol.HYBRID:
        return Protocol.MESH;
      default:
        return protocol;
    }
  }

  private async adjustBatteryThresholds(): Promise<void> {
    // Dynamically adjust battery thresholds based on usage patterns
    const usagePattern = await this.batteryOptimizer.getUsagePattern();
    
    if (usagePattern.isHeavyUsage) {
      this.batteryThresholds = {
        low: 30,
        critical: 15
      };
    } else if (usagePattern.isLightUsage) {
      this.batteryThresholds = {
        low: 15,
        critical: 5
      };
    }
  }
} 