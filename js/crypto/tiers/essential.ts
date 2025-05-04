import { LightweightPGP } from '../lightweight-pgp';
import { RandomGenerator } from '../random';
import { ParameterGenerator } from '../parameter-generator';
import { ParameterSecurity } from '../parameter-security';
import { KeyRotation } from '../key-rotation';

/**
 * Essential Tier Crypto Module
 * 
 * Provides core cryptographic functionality:
 * - Basic PGP encryption/decryption
 * - Key management
 * - Parameter-based key generation
 * - Basic security features
 */
export class EssentialCrypto {
  private readonly pgp: LightweightPGP;
  private readonly random: RandomGenerator;
  private readonly parameterGenerator: ParameterGenerator;
  private readonly parameterSecurity: ParameterSecurity;
  private readonly keyRotation: KeyRotation;

  constructor() {
    this.pgp = new LightweightPGP();
    this.random = new RandomGenerator();
    this.parameterGenerator = new ParameterGenerator();
    this.parameterSecurity = new ParameterSecurity();
    this.keyRotation = new KeyRotation();
  }

  /**
   * Initialize the essential crypto module
   */
  async initialize(): Promise<void> {
    await this.pgp.initialize();
    await this.parameterSecurity.initialize();
  }

  /**
   * Generate a new key pair
   */
  async generateKeyPair(options: {
    email: string;
    passphrase?: string;
  }): Promise<{
    publicKey: string;
    privateKey: string;
    revocationCertificate: string;
  }> {
    return this.pgp.generateKeyPair(options);
  }

  /**
   * Encrypt a message
   */
  async encryptMessage(options: {
    message: string;
    publicKey: string;
    armor?: boolean;
  }): Promise<string> {
    return this.pgp.encryptMessage(options);
  }

  /**
   * Decrypt a message
   */
  async decryptMessage(options: {
    message: string;
    privateKey: string;
    passphrase?: string;
  }): Promise<string> {
    return this.pgp.decryptMessage(options);
  }

  /**
   * Generate a random parameter for key exchange
   */
  async generateParameter(options?: {
    expirationDays?: number;
    metadata?: Record<string, any>;
  }): Promise<string> {
    return this.parameterGenerator.generate(options);
  }

  /**
   * Rotate keys based on schedule or on-demand
   */
  async rotateKeys(options?: {
    immediate?: boolean;
    backupOld?: boolean;
  }): Promise<void> {
    await this.keyRotation.rotate(options);
  }

  /**
   * Clean up resources
   */
  async destroy(): Promise<void> {
    await this.pgp.destroy();
  }
} 