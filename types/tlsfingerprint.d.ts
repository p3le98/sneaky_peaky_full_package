declare module 'tlsfingerprint' {
  export class TLSFingerprint {
    constructor();
    
    /**
     * Initialize TLS fingerprinting
     */
    initialize(): Promise<void>;

    /**
     * Get TLS fingerprint for a host
     * @param host - Host to fingerprint
     */
    getFingerprint(host: string): Promise<{
      version: string;
      cipherSuites: string[];
      extensions: string[];
      curves: string[];
      pointFormats: string[];
      signature: string;
    }>;

    /**
     * Compare two TLS fingerprints
     * @param fp1 - First fingerprint
     * @param fp2 - Second fingerprint
     */
    compareFingerprints(fp1: string, fp2: string): boolean;
  }
} 