/**
 * BSI PKI Provider Interface
 * 
 * This interface defines the contract for BSI PKI operations
 * in compliance with BSI technical guidelines.
 */
export interface BSIPKIProvider {
    /**
     * Sign data using BSI PKI
     */
    sign(data: string, type: string): Promise<string>;
    
    /**
     * Verify signature using BSI PKI
     */
    verify(data: string, signature: string, type: string): Promise<boolean>;
    
    /**
     * Generate key pair compliant with BSI requirements
     */
    generateKeyPair(type: string): Promise<{publicKey: string, privateKey: string}>;
} 