/**
 * BSI-compliant Tor mobile configuration
 */
export interface TorMobileConfig {
  /** Whether to use bridge relays */
  useBridges: boolean;
  
  /** Enable Snowflake proxy support */
  enableSnowflake: boolean;
  
  /** DNS over HTTPS provider */
  dnsOverHttps: 'bsi-doh-1' | 'bsi-doh-2';
  
  /** Bridge configuration */
  bridges?: {
    /** Custom bridge addresses */
    addresses?: string[];
    
    /** Bridge type (obfs4, meek, etc.) */
    type?: 'obfs4' | 'meek' | 'snowflake';
  };
  
  /** Connection settings */
  connection: {
    /** Maximum circuit build timeout in seconds */
    circuitBuildTimeout: number;
    
    /** Whether to use IPv6 */
    useIPv6: boolean;
    
    /** Whether to use microdescriptors */
    useMicrodescriptors: boolean;
  };
}

/**
 * Default BSI-compliant Tor configuration for mobile
 */
export const defaultTorConfig: TorMobileConfig = {
  useBridges: true,
  enableSnowflake: true,
  dnsOverHttps: 'bsi-doh-1',
  bridges: {
    type: 'obfs4',
  },
  connection: {
    circuitBuildTimeout: 60,
    useIPv6: false,
    useMicrodescriptors: true,
  },
}; 