/**
 * Security levels for message encryption
 */
export enum SecurityLevel {
  STANDARD = 'standard',
  ENHANCED = 'enhanced',
  MAXIMUM = 'maximum'
}

/**
 * Transport protocols for message delivery
 */
export enum Protocol {
  DIRECT = 'direct',
  P2P = 'p2p',
  TOR = 'tor'
}

/**
 * Message metadata interface
 */
export interface MessageMetadata {
  securityLevel: SecurityLevel;
  transportInfo?: {
    protocol: Protocol;
  };
  priority: string;
  timestamp: number;
  [key: string]: any;
}

/**
 * Transport options interface
 */
export interface TransportOptions {
  protocol: Protocol;
  metadata: MessageMetadata;
} 