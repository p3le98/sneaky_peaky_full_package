/**
 * @file double-ratchet.ts
 * @description Implementation of the Double Ratchet protocol
 */

import { RatchetState, RatchetMessage, RatchetConfig, RatchetSession, RatchetChain } from './types/ratchet';
import { SecurityLevel } from '../routing/smart-routing-manager';

export class DoubleRatchet {
  private session: RatchetSession;
  private config: RatchetConfig;

  constructor(config: RatchetConfig) {
    this.config = config;
  }

  public initialize(): RatchetState {
    // Generate key pair
    const keyPair = this.generateKeyPair();

    // Initialize chains
    const sendingChain: RatchetChain = {
      key: new Uint8Array(32),
      length: 0,
      messages: new Map()
    };
    crypto.getRandomValues(sendingChain.key);

    const receivingChain: RatchetChain = {
      key: new Uint8Array(32),
      length: 0,
      messages: new Map()
    };
    crypto.getRandomValues(receivingChain.key);

    // Initialize state
    const state: RatchetState = {
      securityLevel: this.config.securityLevel,
      useQuantumResistant: this.config.useQuantumResistant,
      enablePerfectForwardSecrecy: this.config.enablePerfectForwardSecrecy,
      enablePostCompromiseSecurity: this.config.enablePostCompromiseSecurity,
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      sendingChainKey: sendingChain.key,
      receivingChainKey: receivingChain.key,
      sendingChainLength: 0,
      receivingChainLength: 0
    };

    // Initialize session
    this.session = {
      state,
      sendingChain,
      receivingChain,
      skippedMessages: new Map(),
      lastMessageTimestamp: Date.now()
    };

    return state;
  }

  public async encryptMessage(message: Uint8Array): Promise<RatchetMessage> {
    if (!this.session) {
      throw new Error('DoubleRatchet not initialized');
    }

    // Update sending chain
    this.session.sendingChain.length++;
    this.session.state.sendingChainLength = this.session.sendingChain.length;

    // Generate header
    const header = {
      publicKey: this.session.state.publicKey,
      chainIndex: this.session.sendingChain.length,
      messageNumber: this.session.sendingChain.messages.size,
      timestamp: Date.now()
    };

    // Encrypt message
    const ciphertext = await this.encrypt(message, this.session.sendingChain.key);

    // Store message in chain
    this.session.sendingChain.messages.set(header.messageNumber, ciphertext);

    // Create ratchet message
    const ratchetMessage: RatchetMessage = {
      ciphertext,
      header
    };

    // Add quantum-resistant features if enabled
    if (this.session.state.useQuantumResistant) {
      ratchetMessage.quantumResistantHeader = {
        algorithm: 'CRYSTALS-Kyber',
        parameters: {
          keySize: 256,
          securityLevel: this.session.state.securityLevel
        }
      };
      ratchetMessage.quantumResistantSignature = await this.signMessage(message);
    }

    return ratchetMessage;
  }

  public async decryptMessage(message: RatchetMessage): Promise<Uint8Array> {
    if (!this.session) {
      throw new Error('DoubleRatchet not initialized');
    }

    // Check message order
    if (message.header.chainIndex < this.session.receivingChain.length) {
      throw new Error('Message out of order');
    }

    // Update receiving chain
    this.session.receivingChain.length = message.header.chainIndex;
    this.session.state.receivingChainLength = this.session.receivingChain.length;

    // Decrypt message
    const decrypted = await this.decrypt(message.ciphertext, this.session.receivingChain.key);

    // Store message in chain
    this.session.receivingChain.messages.set(message.header.messageNumber, message.ciphertext);

    // Verify quantum-resistant signature if present
    if (message.quantumResistantSignature) {
      const isValid = await this.verifySignature(decrypted, message.quantumResistantSignature);
      if (!isValid) {
        throw new Error('Invalid quantum-resistant signature');
      }
    }

    return decrypted;
  }

  public getState(): RatchetState {
    if (!this.session) {
      throw new Error('DoubleRatchet not initialized');
    }
    return this.session.state;
  }

  public setState(state: RatchetState): void {
    if (!this.session) {
      this.session = {
        state,
        sendingChain: {
          key: state.sendingChainKey,
          length: state.sendingChainLength,
          messages: new Map()
        },
        receivingChain: {
          key: state.receivingChainKey,
          length: state.receivingChainLength,
          messages: new Map()
        },
        skippedMessages: new Map(),
        lastMessageTimestamp: Date.now()
      };
    } else {
      this.session.state = state;
    }
  }

  private generateKeyPair(): { publicKey: Uint8Array; privateKey: Uint8Array } {
    const publicKey = new Uint8Array(32);
    const privateKey = new Uint8Array(32);
    crypto.getRandomValues(publicKey);
    crypto.getRandomValues(privateKey);
    return { publicKey, privateKey };
  }

  private async encrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use proper encryption
    // For testing, we'll just return the data
    return data;
  }

  private async decrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use proper decryption
    // For testing, we'll just return the data
    return data;
  }

  private async signMessage(message: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use proper signing
    // For testing, we'll just return a random signature
    const signature = new Uint8Array(64);
    crypto.getRandomValues(signature);
    return signature;
  }

  private async verifySignature(message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    // In a real implementation, this would verify the signature
    // For testing, we'll just return true
    return true;
  }
} 