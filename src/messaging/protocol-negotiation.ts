import { SecurityLevel } from '../types/message-types';
import { EventEmitter } from 'events';

/**
 * Protocol capabilities interface for negotiation
 */
export interface ProtocolCapabilities {
  supportsQuantumResistance: boolean;
  supportsOutOfOrderMessages: boolean;
  supportsHeaderEncryption: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  supportedExtensions?: string[]; // Additional protocol extensions
}

/**
 * Negotiated parameters result
 */
export interface NegotiatedParameters {
  requireQuantumResistance: boolean;
  useHeaderEncryption: boolean;
  allowOutOfOrderMessages: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  agreedExtensions: string[];
}

/**
 * Negotiation state tracking
 */
export interface NegotiationState {
  chatId: string;
  peerId: string;
  initiated: number; // timestamp
  completed: number | null;
  localCapabilities: ProtocolCapabilities;
  peerCapabilities: ProtocolCapabilities | null;
  negotiatedParameters: NegotiatedParameters | null;
  attempts: number;
  status: 'pending' | 'completed' | 'failed';
  error?: string;
}

/**
 * Protocol Negotiation
 * Handles protocol capabilities and negotiation
 */
export class ProtocolNegotiation extends EventEmitter {
  private negotiationStates: Map<string, NegotiationState> = new Map();
  private readonly MAX_NEGOTIATION_ATTEMPTS = 3;
  private readonly NEGOTIATION_RETRY_DELAY = 5000; // 5 seconds
  private readonly MAX_MESSAGE_SIZE = 100 * 1024 * 1024; // 100 MB
  private readonly PROTOCOL_VERSION = '1.0.0';

  /**
   * Initialize the protocol negotiation
   */
  async initialize(): Promise<void> {
    // Implementation to initialize protocol negotiation
  }

  /**
   * Get negotiation state for a chat
   */
  getNegotiationState(chatId: string, peerId: string): NegotiationState | null {
    return this.negotiationStates.get(this.getNegotiationKey(chatId, peerId)) || null;
  }

  /**
   * Update negotiation state
   */
  updateNegotiationState(chatId: string, peerId: string, state: Partial<NegotiationState>): void {
    const key = this.getNegotiationKey(chatId, peerId);
    const currentState = this.negotiationStates.get(key) || {
      chatId,
      peerId,
      initiated: Date.now(),
      completed: null,
      localCapabilities: this.getLocalCapabilities(),
      peerCapabilities: null,
      negotiatedParameters: null,
      attempts: 0,
      status: 'pending'
    };

    this.negotiationStates.set(key, { ...currentState, ...state });
  }

  /**
   * Get local capabilities
   */
  getLocalCapabilities(): ProtocolCapabilities {
    return {
      supportsQuantumResistance: true,
      supportsOutOfOrderMessages: true,
      supportsHeaderEncryption: true,
      maxMessageSize: this.MAX_MESSAGE_SIZE,
      protocolVersion: this.PROTOCOL_VERSION,
      supportedExtensions: this.getSupportedExtensions()
    };
  }

  /**
   * Get supported extensions
   */
  private getSupportedExtensions(): string[] {
    return [
      'message-receipts',
      'typing-indicators',
      'quantum-resistance'
    ];
  }

  /**
   * Negotiate capabilities with peer
   */
  negotiateCapabilities(
    localCapabilities: ProtocolCapabilities,
    peerCapabilities: ProtocolCapabilities
  ): NegotiatedParameters {
    // Determine compatible protocol version
    const compatibleVersion = this.determineCompatibleVersion(
      localCapabilities.protocolVersion,
      peerCapabilities.protocolVersion
    );
    
    // Find common extensions
    const agreedExtensions = this.findCommonExtensions(
      localCapabilities.supportedExtensions || [],
      peerCapabilities.supportedExtensions || []
    );
    
    return {
      // Use most secure options available to both peers
      requireQuantumResistance: peerCapabilities.supportsQuantumResistance && 
                               localCapabilities.supportsQuantumResistance,
      useHeaderEncryption: peerCapabilities.supportsHeaderEncryption && 
                          localCapabilities.supportsHeaderEncryption,
      allowOutOfOrderMessages: peerCapabilities.supportsOutOfOrderMessages && 
                              localCapabilities.supportsOutOfOrderMessages,
      // Use the smaller of the two max message sizes
      maxMessageSize: Math.min(
        peerCapabilities.maxMessageSize, 
        localCapabilities.maxMessageSize
      ),
      protocolVersion: compatibleVersion,
      agreedExtensions
    };
  }

  /**
   * Find common extensions supported by both peers
   */
  private findCommonExtensions(localExtensions: string[], peerExtensions: string[]): string[] {
    return localExtensions.filter(ext => peerExtensions.includes(ext));
  }

  /**
   * Determine compatible protocol version
   */
  private determineCompatibleVersion(localVersion: string, peerVersion: string): string {
    const local = localVersion.split('.').map(Number);
    const peer = peerVersion.split('.').map(Number);
    
    // Major version must match for compatibility
    if (local[0] !== peer[0]) {
      // Different major versions are incompatible
      // Default to the lower major version for backward compatibility
      const majorVersion = Math.min(local[0], peer[0]);
      // If we're downgrading to an older major version, use the highest
      // minor and patch versions supported by that major version
      if (majorVersion === local[0]) {
        return localVersion;
      } else {
        return peerVersion;
      }
    }
    
    // If major versions match, use the minimum of minor versions
    const minorVersion = Math.min(local[1], peer[1]);
    
    // If both major and minor match, use minimum of patch versions
    // Otherwise use the highest patch of the lower minor version
    let patchVersion;
    if (local[1] === peer[1]) {
      patchVersion = Math.min(local[2], peer[2]);
    } else if (minorVersion === local[1]) {
      patchVersion = local[2];
    } else {
      patchVersion = peer[2];
    }
    
    return `${local[0]}.${minorVersion}.${patchVersion}`;
  }

  /**
   * Get negotiation key for map storage
   */
  private getNegotiationKey(chatId: string, peerId: string): string {
    return `${chatId}:${peerId}`;
  }
} 