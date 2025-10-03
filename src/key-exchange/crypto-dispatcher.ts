export enum CryptoSuite {
  RSA_4096_X25519 = 'rsa-4096-x25519',
  CRYSTALS_KYBER = 'crystals-kyber',
  FALCON_1024_X448 = 'falcon-1024-x448'
}

export interface KeyExchangeResult {
  publicKey: Uint8Array;
  sharedKey: Uint8Array;
  signature: Uint8Array;
  proof: Uint8Array;
  sessionKeys: {
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  };
}

interface CryptoConfig {
  suite: CryptoSuite;
  rotationDate: Date;
  deprecationDate: Date;
  wasmModule: WebAssembly.Module;
}

export class CryptoDispatcher {
  private wasmInstance: any;
  private readonly config: CryptoConfig;

  constructor(config: CryptoConfig) {
    this.config = config;
    this.wasmInstance = null;
  }

  async initialize(): Promise<void> {
    try {
      // Initialize WASM module
      const instance = await WebAssembly.instantiate(this.config.wasmModule);
      this.wasmInstance = instance;
      
      // Check if current suite is deprecated
      if (this.isDeprecated()) {
        console.warn(`Crypto suite ${this.config.suite} is deprecated. Please upgrade.`);
      }
      
      console.log('Crypto dispatcher initialized');
    } catch (error) {
      console.error('Failed to initialize crypto dispatcher:', error);
      throw error;
    }
  }

  async performKeyExchange(publicKey: Uint8Array): Promise<KeyExchangeResult> {
    if (!this.wasmInstance) {
      throw new Error('Crypto dispatcher not initialized');
    }

    try {
      // Generate ephemeral key pair
      const ephemeralKeyPair = await this.wasmInstance.exports.generateKeyPair();
      
      // Compute shared secret
      const sharedSecret = await this.wasmInstance.exports.computeSharedSecret(
        ephemeralKeyPair.privateKey,
        publicKey
      );
      
      // Generate session keys using HKDF
      const sessionKeys = await this.deriveSessionKeys(sharedSecret);
      
      // Sign the shared secret
      const signature = await this.wasmInstance.exports.sign(
        ephemeralKeyPair.privateKey,
        sharedSecret
      );
      
      // Generate proof
      const proof = await this.wasmInstance.exports.generateProof(
        ephemeralKeyPair.publicKey,
        publicKey,
        sharedSecret
      );

      return {
        publicKey: ephemeralKeyPair.publicKey,
        sharedKey: sharedSecret,
        signature,
        proof,
        sessionKeys
      };
    } catch (error) {
      console.error('Key exchange failed:', error);
      throw error;
    }
  }

  private async deriveSessionKeys(sharedSecret: Uint8Array): Promise<{
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  }> {
    const keyMaterial = await this.wasmInstance.exports.deriveKeys(sharedSecret);
    
    return {
      encryptionKey: keyMaterial.subarray(0, 32),
      authenticationKey: keyMaterial.subarray(32, 64),
      headerKey: keyMaterial.subarray(64, 96)
    };
  }

  getCurrentSuite(): CryptoSuite {
    return this.config.suite;
  }

  private isDeprecated(): boolean {
    return Date.now() > this.config.deprecationDate.getTime();
  }

  isRotationNeeded(): boolean {
    return Date.now() > this.config.rotationDate.getTime();
  }
} 