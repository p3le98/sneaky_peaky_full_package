import { TorTransport } from './TorTransport';
import { ProxyTransport } from './ProxyTransport';
import { DirectTransport } from './DirectTransport';

export interface TransportOptions {
  requiresAnonymity: boolean;
  requiresReliability: boolean;
  latencySensitive: boolean;
}

export interface ConnectionMetrics {
  latency: number;
  reliability: number;
  anonymity: number;
}

export class TransportManager {
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async cleanup(): Promise<void> {
    this.initialized = false;
  }

  async selectTransport(options: TransportOptions): Promise<TorTransport | ProxyTransport | DirectTransport> {
    if (!this.initialized) {
      throw new Error('TransportManager not initialized');
    }

    if (options.requiresAnonymity) {
      return new TorTransport();
    } else if (options.latencySensitive) {
      return new DirectTransport();
    } else {
      return new ProxyTransport();
    }
  }

  async getConnectionMetrics(): Promise<ConnectionMetrics> {
    if (!this.initialized) {
      throw new Error('TransportManager not initialized');
    }

    return {
      latency: 0,
      reliability: 0,
      anonymity: 0
    };
  }
} 