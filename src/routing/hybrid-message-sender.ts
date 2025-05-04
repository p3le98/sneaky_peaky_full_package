import { SmartRoutingManager, Protocol, SecurityLevel, MessagePriority } from './smart-routing-manager';
import { TorService } from '../tor/tor-service';
import { MeshNetwork } from '../networks/mesh-network';

interface Message {
  id: string;
  content: string;
  recipient: string;
  priority: MessagePriority;
  securityLevel: SecurityLevel;
  size: number;
}

interface SendResult {
  success: boolean;
  protocolUsed: Protocol;
  fallbackUsed?: Protocol;
  error?: string;
  timestamp: number;
}

export class HybridMessageSender {
  constructor(
    private routingManager: SmartRoutingManager,
    private torService: TorService,
    private meshNetwork: MeshNetwork
  ) {}

  async sendMessage(message: Message): Promise<SendResult> {
    try {
      const routeDecision = await this.routingManager.evaluateOptimalRoute({
        destination: message.recipient,
        messageSize: message.size,
        priority: message.priority,
        securityLevel: message.securityLevel
      });

      return await this.sendViaProtocol(message, routeDecision);
    } catch (error) {
      return {
        success: false,
        protocolUsed: Protocol.TOR,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  private async sendViaProtocol(message: Message, routeDecision: RouteDecision): Promise<SendResult> {
    const startTime = Date.now();
    
    try {
      // Try primary protocol first
      const result = await this.sendViaPrimaryProtocol(message, routeDecision.primaryProtocol);
      
      if (result.success) {
        return {
          ...result,
          timestamp: startTime
        };
      }

      // If primary fails, try fallback protocols
      for (const protocol of routeDecision.fallbackProtocols) {
        const fallbackResult = await this.sendViaProtocol(message, {
          ...routeDecision,
          primaryProtocol: protocol
        });
        
        if (fallbackResult.success) {
          return {
            ...fallbackResult,
            fallbackUsed: protocol,
            timestamp: startTime
          };
        }
      }

      throw new Error('All protocols failed');
    } catch (error) {
      return {
        success: false,
        protocolUsed: routeDecision.primaryProtocol,
        error: error.message,
        timestamp: startTime
      };
    }
  }

  private async sendViaPrimaryProtocol(message: Message, protocol: Protocol): Promise<SendResult> {
    switch (protocol) {
      case Protocol.TOR:
        return this.sendViaTor(message);
      case Protocol.MESH:
        return this.sendViaMesh(message);
      case Protocol.TOR_LIGHT:
        return this.sendViaTorLight(message);
      case Protocol.HYBRID:
        return this.sendViaMultipleProtocols(message);
      default:
        throw new Error(`Unsupported protocol: ${protocol}`);
    }
  }

  private async sendViaTor(message: Message): Promise<SendResult> {
    try {
      await this.torService.sendThroughTor(message.content);
      return {
        success: true,
        protocolUsed: Protocol.TOR,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Tor send failed: ${error.message}`);
    }
  }

  private async sendViaMesh(message: Message): Promise<SendResult> {
    try {
      await this.meshNetwork.sendMessage(message.content);
      return {
        success: true,
        protocolUsed: Protocol.MESH,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Mesh send failed: ${error.message}`);
    }
  }

  private async sendViaTorLight(message: Message): Promise<SendResult> {
    try {
      // Implement light version of Tor with reduced security
      await this.torService.sendThroughTor(message.content, { lightMode: true });
      return {
        success: true,
        protocolUsed: Protocol.TOR_LIGHT,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Tor Light send failed: ${error.message}`);
    }
  }

  private async sendViaMultipleProtocols(message: Message): Promise<SendResult> {
    // Implement parallel sending through multiple protocols
    const results = await Promise.allSettled([
      this.sendViaTor(message),
      this.sendViaMesh(message)
    ]);

    const successfulResult = results.find(result => 
      result.status === 'fulfilled' && result.value.success
    );

    if (successfulResult && successfulResult.status === 'fulfilled') {
      return {
        ...successfulResult.value,
        protocolUsed: Protocol.HYBRID
      };
    }

    throw new Error('Hybrid send failed');
  }
} 