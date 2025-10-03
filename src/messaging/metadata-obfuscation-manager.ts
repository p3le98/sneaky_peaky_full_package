/**
 * @file metadata-obfuscation-manager.ts
 * @description Manages integration of metadata obfuscation with main messaging flow
 */

import { Message, MessageMetadata } from './message-types';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { MetadataProtection } from './metadata-protection';
import { MarkovChain } from '../crypto/markov-chain';
import { MessageSplitter } from '../crypto/message-splitter';
import { PaddingGenerator } from '../crypto/padding-generator';
import { TLSFingerprint } from '../crypto/tls-fingerprint';
import { SecureStorage } from '../crypto/secure-storage';
import { EventEmitter } from 'events';

/**
 * Manages the integration of metadata obfuscation across the application
 * Provides a unified interface for all metadata protection features
 */
export class MetadataObfuscationManager extends EventEmitter {
  private readonly metadataProtection: MetadataProtection;
  private readonly markovChain: MarkovChain;
  private readonly messageSplitter: MessageSplitter;
  private readonly paddingGenerator: PaddingGenerator;
  private readonly tlsFingerprint: TLSFingerprint;
  private messageQueue: Map<SecurityLevel, Message[]> = new Map();
  private processingTimers: Map<SecurityLevel, NodeJS.Timeout> = new Map();
  private coverTrafficTimers: Map<SecurityLevel, NodeJS.Timeout> = new Map();
  private active: boolean = false;
  
  constructor(storage: SecureStorage) {
    super();
    this.metadataProtection = new MetadataProtection(storage);
    this.markovChain = new MarkovChain();
    this.messageSplitter = new MessageSplitter();
    this.paddingGenerator = new PaddingGenerator();
    this.tlsFingerprint = new TLSFingerprint();
    
    // Initialize queues for each security level
    Object.values(SecurityLevel).forEach(level => {
      this.messageQueue.set(level as SecurityLevel, []);
    });
  }
  
  /**
   * Starts the obfuscation manager
   */
  start(): void {
    if (this.active) return;
    this.active = true;
    
    // Start queue processing timers for each security level
    this.startQueueProcessing();
    
    // Start cover traffic generation for high security levels
    this.startCoverTrafficGeneration();
    
    console.log('Metadata obfuscation manager started');
  }
  
  /**
   * Stops the obfuscation manager
   */
  stop(): void {
    if (!this.active) return;
    this.active = false;
    
    // Clear all timers
    this.clearAllTimers();
    
    console.log('Metadata obfuscation manager stopped');
  }
  
  /**
   * Protects a message's metadata based on security level
   * @param message The message to protect
   * @param securityLevel Optional override for the security level
   * @returns The protected message
   */
  async protectMessage(message: Message, securityLevel?: SecurityLevel): Promise<Message> {
    const level = securityLevel || message.securityLevel;
    const pattern = await this.markovChain.generatePattern();
    
    // Apply metadata protection
    let protectedMessage = await this.metadataProtection.protectMetadata(message);
    
    // Apply message splitting if needed
    if (pattern.shouldSplit) {
      const splits = await this.messageSplitter.splitMessage(protectedMessage);
      
      // Queue each part for processing
      const queue = this.messageQueue.get(level) || [];
      splits.forEach(split => queue.push(split));
      this.messageQueue.set(level, queue);
      
      // The first part will be returned immediately, others will be sent via the queue
      protectedMessage = splits[0];
      
      // Notify that message was split
      this.emit('message-split', {
        messageId: message.id,
        parts: splits.length,
        securityLevel: level
      });
    } else {
      // Queue the message for timing normalization if appropriate for the security level
      if (level === SecurityLevel.MAXIMUM || level === SecurityLevel.HIGH) {
        const queue = this.messageQueue.get(level) || [];
        queue.push(protectedMessage);
        this.messageQueue.set(level, queue);
      }
    }
    
    return protectedMessage;
  }
  
  /**
   * Unprotects a received message's metadata
   * @param message The protected message
   * @returns The unprotected message
   */
  async unprotectMessage(message: Message): Promise<Message> {
    // Check if this is part of a split message
    if (message.metadata?.splitInfo) {
      // Store the part for reassembly
      await this.storeMessagePart(message);
      
      // Check if we have all parts
      const fullMessage = await this.tryReassembleMessage(message.metadata.splitInfo.messageId);
      if (fullMessage) {
        return await this.metadataProtection.unprotectMetadata(fullMessage);
      }
      
      // If we don't have all parts yet, return null
      return null as any;
    }
    
    // Regular unsplit message
    return await this.metadataProtection.unprotectMetadata(message);
  }
  
  /**
   * Starts processing message queues at appropriate intervals based on security level
   * @private
   */
  private startQueueProcessing(): void {
    // Maximum security - process every 1 second exactly
    this.processingTimers.set(
      SecurityLevel.MAXIMUM,
      setInterval(() => this.processQueue(SecurityLevel.MAXIMUM), 1000)
    );
    
    // High security - process every 500ms
    this.processingTimers.set(
      SecurityLevel.HIGH,
      setInterval(() => this.processQueue(SecurityLevel.HIGH), 500)
    );
    
    // Other security levels don't use queue processing
  }
  
  /**
   * Processes the queue for a specific security level
   * @private
   */
  private processQueue(level: SecurityLevel): void {
    const queue = this.messageQueue.get(level) || [];
    if (queue.length === 0) return;
    
    // Take next message from queue
    const message = queue.shift();
    this.messageQueue.set(level, queue);
    
    if (message) {
      // Emit the message for sending
      this.emit('message-ready', {
        message,
        securityLevel: level,
        queuedDuration: Date.now() - (message.metadata?.queuedTimestamp || Date.now())
      });
    }
  }
  
  /**
   * Starts generating cover traffic for high security levels
   * @private
   */
  private startCoverTrafficGeneration(): void {
    // Generate cover traffic for maximum security every 2 minutes
    this.coverTrafficTimers.set(
      SecurityLevel.MAXIMUM,
      setInterval(() => this.generateCoverTraffic(SecurityLevel.MAXIMUM), 120000)
    );
    
    // Generate less frequent cover traffic for high security
    this.coverTrafficTimers.set(
      SecurityLevel.HIGH,
      setInterval(() => this.generateCoverTraffic(SecurityLevel.HIGH), 300000)
    );
  }
  
  /**
   * Generates cover traffic to obscure communication patterns
   * @private
   */
  private generateCoverTraffic(level: SecurityLevel): void {
    if (!this.active) return;
    
    // Generate dummy message with padding
    const coverMessage: Message = {
      id: crypto.randomUUID(),
      content: '',
      metadata: {
        isCoverTraffic: true,
        timestamp: new Date().toISOString(),
        padding: Array.from(this.paddingGenerator.generatePadding(1024 + Math.floor(Math.random() * 1024))),
        noiseData: Array.from(crypto.getRandomValues(new Uint8Array(512)))
      },
      securityLevel: level,
      timestamp: new Date().toISOString()
    };
    
    // Add to queue
    const queue = this.messageQueue.get(level) || [];
    queue.push(coverMessage);
    this.messageQueue.set(level, queue);
    
    // Log cover traffic generation
    console.debug(`Generated cover traffic for security level ${level}`);
  }
  
  /**
   * Stores a message part for later reassembly
   * @private
   */
  private async storeMessagePart(message: Message): Promise<void> {
    // In a real implementation, this would store the part in a message store
    // For now, we'll just emit an event
    this.emit('message-part-received', {
      messageId: message.metadata?.splitInfo?.messageId,
      partIndex: message.metadata?.splitInfo?.index,
      totalParts: message.metadata?.splitInfo?.total
    });
  }
  
  /**
   * Attempts to reassemble a split message if all parts are available
   * @private
   */
  private async tryReassembleMessage(messageId: string): Promise<Message | null> {
    // In a real implementation, this would check if all parts are available and reassemble
    // For now, we'll just return null
    return null;
  }
  
  /**
   * Clears all active timers
   * @private
   */
  private clearAllTimers(): void {
    // Clear processing timers
    this.processingTimers.forEach(timer => clearInterval(timer));
    this.processingTimers.clear();
    
    // Clear cover traffic timers
    this.coverTrafficTimers.forEach(timer => clearInterval(timer));
    this.coverTrafficTimers.clear();
  }
  
  /**
   * Gets the TLS fingerprint for use with network connections
   */
  getTLSFingerprint(): Uint8Array {
    return this.tlsFingerprint.generateRandomizedFingerprint();
  }
  
  /**
   * Gets the traffic pattern configuration for a security level
   */
  getTrafficPatternConfig(securityLevel: SecurityLevel): any {
    return {
      useCoverTraffic: securityLevel === SecurityLevel.MAXIMUM || securityLevel === SecurityLevel.HIGH,
      useMessageSplitting: securityLevel === SecurityLevel.MAXIMUM || securityLevel === SecurityLevel.HIGH,
      normalizeMessageTiming: securityLevel === SecurityLevel.MAXIMUM || securityLevel === SecurityLevel.HIGH,
      minimumPadding: securityLevel === SecurityLevel.MAXIMUM ? 4096 : 
                      securityLevel === SecurityLevel.HIGH ? 2048 : 
                      securityLevel === SecurityLevel.STANDARD ? 1024 : 0
    };
  }
} 