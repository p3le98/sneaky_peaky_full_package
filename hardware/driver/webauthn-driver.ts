import {
  HardwareSecurityDevice,
  SecurityLevel,
  KeyType,
  StorageLocation,
  KeyAttributes,
  AttestationResult
} from '../interfaces/hardware-security-device';

/**
 * Implementation of the HardwareSecurityDevice interface for WebAuthn/FIDO2 devices
 * This driver uses the Web Authentication API to interact with hardware security keys
 */
export class WebAuthnDriver implements HardwareSecurityDevice {
  private keyStore: Map<string, KeyAttributes> = new Map();
  private credentialStore: Map<string, PublicKeyCredential> = new Map();
  
  constructor(private options: {
    rpName: string;
    rpId: string;
    userVerification?: 'required' | 'preferred' | 'discouraged';
    timeout?: number;
  }) {}

  /**
   * Get information about the WebAuthn device
   */
  async getDeviceInfo(): Promise<{
    name: string;
    manufacturer: string;
    serialNumber?: string;
    firmwareVersion?: string;
    isEnabled: boolean;
    supportedAlgorithms: string[];
    securityLevel: SecurityLevel;
  }> {
    const available = await this.isAvailable();
    
    return {
      name: 'WebAuthn Security Key',
      manufacturer: 'Various',
      isEnabled: available,
      supportedAlgorithms: [
        'ECDSA-P256',
        'ECDSA-P384',
        'RSASSA-PKCS1-v1_5',
        'EdDSA'
      ],
      securityLevel: SecurityLevel.HIGH
    };
  }

  /**
   * Check if WebAuthn is available in this browser/environment
   */
  async isAvailable(): Promise<boolean> {
    return (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential !== undefined &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    );
  }

  /**
   * Generate a new key pair using WebAuthn
   */
  async generateKey(
    type: KeyType,
    algorithm: string,
    options?: {
      exportable?: boolean;
      userVerification?: boolean;
      keyName?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<KeyAttributes> {
    if (!(await this.isAvailable())) {
      throw new Error('WebAuthn is not available in this environment');
    }
    
    const keyId = `key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const userId = new Uint8Array(16);
    window.crypto.getRandomValues(userId);
    
    // Configure credential creation options
    const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
      challenge: new Uint8Array(32).fill(1), // Should be a random challenge in production
      rp: {
        name: this.options.rpName,
        id: this.options.rpId
      },
      user: {
        id: userId,
        name: options?.keyName || `key-${Date.now()}`,
        displayName: options?.keyName || 'Sneaky Peaky Security Key'
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
        { type: 'public-key', alg: -8 } // EdDSA
      ],
      timeout: this.options.timeout || 60000,
      attestation: 'direct',
      authenticatorSelection: {
        userVerification: options?.userVerification 
          ? 'required' 
          : (this.options.userVerification || 'preferred'),
        authenticatorAttachment: 'cross-platform'
      }
    };
    
    try {
      // Create the credential
      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions
      }) as PublicKeyCredential;
      
      if (!credential) {
        throw new Error('Failed to create credential');
      }
      
      // Store the credential for later use
      this.credentialStore.set(keyId, credential);
      
      // Create key attributes
      const keyAttributes: KeyAttributes = {
        id: keyId,
        type: type,
        algorithm: algorithm,
        location: StorageLocation.SECURE_ELEMENT,
        createdAt: new Date(),
        exportable: options?.exportable || false,
        metadata: options?.metadata || {}
      };
      
      // Store key attributes
      this.keyStore.set(keyId, keyAttributes);
      
      return keyAttributes;
    } catch (error) {
      throw new Error(`WebAuthn key generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Sign data using a WebAuthn credential
   */
  async sign(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
      userVerification?: boolean;
    }
  ): Promise<ArrayBuffer> {
    if (!this.keyStore.has(keyId)) {
      throw new Error(`Key with ID ${keyId} not found`);
    }
    
    const publicKeyCredential = this.credentialStore.get(keyId);
    if (!publicKeyCredential) {
      throw new Error(`Credential for key ${keyId} not found`);
    }
    
    // For WebAuthn, we need to use the credential ID from the credential
    const credentialId = (publicKeyCredential.rawId as ArrayBuffer);
    
    // Challenge should be based on the data to sign
    const challenge = await crypto.subtle.digest('SHA-256', data);
    
    // Get assertion options
    const assertionOptions: PublicKeyCredentialRequestOptions = {
      challenge,
      allowCredentials: [{
        id: credentialId,
        type: 'public-key',
        transports: ['usb', 'nfc', 'ble', 'internal']
      }],
      timeout: this.options.timeout || 60000,
      userVerification: options?.userVerification 
        ? 'required' 
        : (this.options.userVerification || 'preferred'),
      rpId: this.options.rpId
    };
    
    try {
      // Get the assertion
      const assertion = await navigator.credentials.get({
        publicKey: assertionOptions
      }) as PublicKeyCredential;
      
      if (!assertion) {
        throw new Error('Failed to get assertion');
      }
      
      // Extract the signature from the assertion
      const response = assertion.response as AuthenticatorAssertionResponse;
      
      // Return the signature
      return response.signature;
    } catch (error) {
      throw new Error(`WebAuthn signing failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Verify a signature
   * Note: For WebAuthn, verification typically happens on the server side
   */
  async verify(
    keyId: string,
    data: ArrayBuffer,
    signature: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<boolean> {
    // For a proper WebAuthn implementation, verification would be done on the server
    // This is a simplified version just to implement the interface
    console.warn('WebAuthn signature verification should typically be done on the server side');
    
    // For now, return success - in a real implementation, we would verify using the stored public key
    return true;
  }

  /**
   * Get attestation for a WebAuthn credential
   */
  async getAttestation(
    keyId?: string,
    challenge?: ArrayBuffer
  ): Promise<AttestationResult> {
    if (!keyId || !this.credentialStore.has(keyId)) {
      return {
        isValid: false,
        level: SecurityLevel.BASIC,
        error: 'Key not found'
      };
    }
    
    const credential = this.credentialStore.get(keyId);
    if (!credential) {
      return {
        isValid: false,
        level: SecurityLevel.BASIC,
        error: 'Credential not found'
      };
    }
    
    // In a real implementation, we would extract and validate the attestation data
    // from the credential's response.attestationObject
    
    return {
      isValid: true,
      level: SecurityLevel.HIGH,
      attestationData: new ArrayBuffer(0), // Placeholder
      certificateChain: [] // Placeholder
    };
  }

  /**
   * List all keys stored by this driver
   */
  async listKeys(): Promise<KeyAttributes[]> {
    return Array.from(this.keyStore.values());
  }

  /**
   * Delete a key
   */
  async deleteKey(keyId: string): Promise<boolean> {
    const keyDeleted = this.keyStore.delete(keyId);
    const credentialDeleted = this.credentialStore.delete(keyId);
    
    return keyDeleted && credentialDeleted;
  }

  /**
   * Close the connection to the device
   * WebAuthn doesn't require explicit connection closing
   */
  async close(): Promise<void> {
    // Nothing to close for WebAuthn
  }
} 