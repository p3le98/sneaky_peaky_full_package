import { EssentialCrypto } from './essential';
import { ChaCha20 } from '../enhanced/chacha20';
import { X25519KeyExchange } from '../enhanced/x25519';
import { MetadataProtection } from '../enhanced/metadata-protection';
import { TimeVariance } from '../enhanced/time-variance';
import { MessageBundle } from '../message-bundle';

/**
 * Enhanced Tier Crypto Module
 * 
 * Extends Essential tier with:
 * - ChaCha20 encryption
 * - X25519 key exchange
 * - Metadata protection
 * - Time variance for message sending
 * - Enhanced message bundling
 */
export class EnhancedCrypto extends EssentialCrypto {
  private readonly chacha: ChaCha20;
  private readonly x25519: X25519KeyExchange;
  private readonly metadataProtection: MetadataProtection;
  private readonly timeVariance: TimeVariance;
  private readonly messageBundle: MessageBundle;

  constructor() {
    super();
    this.chacha = new ChaCha20();
    this.x25519 = new X25519KeyExchange();
    this.metadataProtection = new MetadataProtection();
    this.timeVariance = new TimeVariance();
    this.messageBundle = new MessageBundle();
  }

  /**
   * Initialize enhanced crypto features
   */
  async initialize(): Promise<void> {
    await super.initialize();
    await this.metadataProtection.initialize();
    await this.timeVariance.initialize();
  }

  /**
   * Encrypt a message with enhanced protection
   */
  async encryptMessageEnhanced(options: {
    message: string;
    publicKey: string;
    metadata?: Record<string, any>;
    timing?: {
      delay?: number;
      variance?: number;
    };
  }): Promise<string> {
    // Protect metadata
    const protectedMetadata = await this.metadataProtection.protect(options.metadata || {});
    
    // Apply time variance
    const timingOptions = await this.timeVariance.calculateTiming(options.timing);
    
    // Create message bundle
    const bundle = await this.messageBundle.create({
      message: options.message,
      metadata: protectedMetadata,
      timing: timingOptions
    });

    // Encrypt with ChaCha20 first
    const chachaEncrypted = await this.chacha.encrypt(bundle);
    
    // Then encrypt with PGP
    return super.encryptMessage({
      message: chachaEncrypted,
      publicKey: options.publicKey,
      armor: true
    });
  }

  /**
   * Decrypt a message with enhanced protection
   */
  async decryptMessageEnhanced(options: {
    message: string;
    privateKey: string;
    passphrase?: string;
  }): Promise<{
    message: string;
    metadata?: Record<string, any>;
    timing?: {
      sent: number;
      received: number;
      variance: number;
    };
  }> {
    // First decrypt with PGP
    const pgpDecrypted = await super.decryptMessage(options);
    
    // Then decrypt with ChaCha20
    const chachaDecrypted = await this.chacha.decrypt(pgpDecrypted);
    
    // Extract bundle
    const bundle = await this.messageBundle.extract(chachaDecrypted);
    
    // Unprotect metadata
    const metadata = await this.metadataProtection.unprotect(bundle.metadata);
    
    return {
      message: bundle.message,
      metadata,
      timing: bundle.timing
    };
  }

  /**
   * Perform X25519 key exchange
   */
  async performKeyExchange(options: {
    publicKey: string;
  }): Promise<{
    sharedSecret: Uint8Array;
    ephemeralPublicKey: string;
  }> {
    return this.x25519.performExchange(options);
  }

  /**
   * Clean up resources
   */
  async destroy(): Promise<void> {
    await super.destroy();
    await this.metadataProtection.destroy();
    await this.timeVariance.destroy();
  }
} 