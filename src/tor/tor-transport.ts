/**
 * @file tor-transport.ts
 * @description Implements privacy-preserving Tor network transport
 * 
 * This file provides actual network communication through Tor without persistent
 * message tracking or identifiers that could correlate communications.
 */

import { SocksProxyAgent } from 'socks-proxy-agent';
import { TorCircuit } from './tor-circuit';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { Agent } from 'http';

// Network response interface
interface TorResponse {
  success: boolean;
  data?: Uint8Array;
  error?: string;
}

/**
 * Options for Tor transport
 */
export interface TorTransportOptions {
  proxyHost: string;
  proxyPort: number;
  connectionTimeout: number;
  useAuthentication: boolean;
  username?: string;
  password?: string;
  enableTrafficNormalization: boolean;
  securityLevel: SecurityLevel;
}

/**
 * Default transport options
 */
const DEFAULT_OPTIONS: TorTransportOptions = {
  proxyHost: '127.0.0.1',
  proxyPort: 9050,
  connectionTimeout: 60000,
  useAuthentication: false,
  enableTrafficNormalization: true,
  securityLevel: SecurityLevel.STANDARD
};

/**
 * Tor transport implementation
 * Provides privacy-preserving communication over Tor
 */
export class TorTransport {
  private options: TorTransportOptions;
  private trafficNormalizer: TrafficNormalizer;
  
  /**
   * Create a new Tor transport
   * @param options Transport options
   */
  constructor(options: Partial<TorTransportOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    
    // Initialize traffic normalizer
    this.trafficNormalizer = new TrafficNormalizer({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: this.options.enableTrafficNormalization,
      generateCoverTraffic: this.options.enableTrafficNormalization && 
                         this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      fragmentMessages: this.options.enableTrafficNormalization && 
                     this.options.securityLevel !== SecurityLevel.STANDARD &&
                     this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      addPadding: this.options.enableTrafficNormalization
    });
  }
  
  /**
   * Send data through a Tor circuit to a destination
   * Privacy-preserving implementation that doesn't track message IDs
   * 
   * @param data Data to send
   * @param circuit Circuit to use
   * @param destination Destination URL
   * @returns Response from the destination
   */
  async sendData(
    data: Uint8Array, 
    circuit: TorCircuit, 
    destination: string
  ): Promise<TorResponse> {
    try {
      // Apply traffic normalization if enabled
      let processedData = data;
      if (this.options.enableTrafficNormalization) {
        processedData = await this.trafficNormalizer.normalizeMessage(
          data, 
          this.options.securityLevel
        );
      }
      
      // Create SOCKS proxy agent for Tor
      const socksAgentOptions = {
        hostname: this.options.proxyHost,
        port: this.options.proxyPort,
        timeout: this.options.connectionTimeout
      };
      
      // Add authentication if configured
      if (this.options.useAuthentication && this.options.username && this.options.password) {
        Object.assign(socksAgentOptions, {
          username: this.options.username,
          password: this.options.password
        });
      }
      
      const agent = new SocksProxyAgent(`socks5h://${this.options.proxyHost}:${this.options.proxyPort}`);
      
      // Send request through Tor
      const response = await fetch(destination, {
        method: 'POST',
        body: processedData,
        headers: {
          'Content-Type': 'application/octet-stream'
        },
        // Type assertion for fetch to accept the agent
        ...{ agent } as { agent: Agent },
        signal: AbortSignal.timeout(this.options.connectionTimeout)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status} ${response.statusText}`);
      }
      
      // Update circuit stats
      circuit.incrementMessageCount();
      circuit.addBytesSent(processedData.length);
      
      // Return response data
      return {
        success: true,
        data: new Uint8Array(await response.arrayBuffer())
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // No global message tracking - errors tracked per circuit, not per message
      console.error(`Error sending data through Tor circuit ${circuit.id}:`, errorMessage);
      
      // Mark circuit as potentially unhealthy after repeated errors
      circuit.recordError();
      
      // Return error response
      return {
        success: false,
        error: errorMessage
      };
    }
  }
  
  /**
   * Check if Tor transport is available
   * @returns Whether Tor transport is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const agent = new SocksProxyAgent(`socks5h://${this.options.proxyHost}:${this.options.proxyPort}`);
      
      // Try to connect to a known onion service to verify Tor connectivity
      // Using DuckDuckGo's onion service as a test
      const response = await fetch('https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/', {
        // Type assertion for fetch to accept the agent
        ...{ agent } as { agent: Agent },
        signal: AbortSignal.timeout(10000) // 10-second timeout
      });
      
      return response.ok;
    } catch (error) {
      console.error('Tor connectivity check failed:', error);
      return false;
    }
  }
  
  /**
   * Update transport options
   * @param options Options to update
   */
  updateOptions(options: Partial<TorTransportOptions>): void {
    this.options = { ...this.options, ...options };
    
    // Update traffic normalizer if security settings changed
    if (options.securityLevel !== undefined || options.enableTrafficNormalization !== undefined) {
      this.trafficNormalizer.updateOptions({
        securityLevel: this.options.securityLevel,
        applyTimingNormalization: this.options.enableTrafficNormalization,
        generateCoverTraffic: this.options.enableTrafficNormalization && 
                           this.options.securityLevel !== SecurityLevel.PERFORMANCE,
        fragmentMessages: this.options.enableTrafficNormalization && 
                       this.options.securityLevel !== SecurityLevel.STANDARD &&
                       this.options.securityLevel !== SecurityLevel.PERFORMANCE,
        addPadding: this.options.enableTrafficNormalization
      });
    }
  }
} 