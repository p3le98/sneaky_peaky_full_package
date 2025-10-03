import { CryptoManager } from './CryptoManager';
import { KeyManager } from './key-manager';

export interface MessageMetadata {
  timestamp: number;
  priority: string;
  routing: string;
}

export interface EncryptedMessage {
  encrypted: string;
  metadata: MessageMetadata;
}

export class MessageEncryption {
  private cryptoManager: CryptoManager;
  private keyManager: KeyManager;

  constructor(cryptoManager: CryptoManager, keyManager: KeyManager) {
    this.cryptoManager = cryptoManager;
    this.keyManager = keyManager;
  }

  async encrypt(message: string, metadata: MessageMetadata): Promise<EncryptedMessage> {
    const key = await this.keyManager.getCurrentKey();
    const encrypted = await this.cryptoManager.encrypt(message, key);
    
    return {
      encrypted,
      metadata: {
        ...metadata,
        timestamp: Date.now(),
        priority: this.obfuscatePriority(metadata.priority)
      }
    };
  }

  async decrypt(encrypted: string, metadata: MessageMetadata): Promise<string> {
    const key = await this.keyManager.getCurrentKey();
    const decrypted = await this.cryptoManager.decrypt(encrypted, key);
    
    if (!await this.cryptoManager.verifyIntegrity(decrypted, metadata.timestamp.toString())) {
      throw new Error('Message integrity check failed');
    }
    
    return decrypted;
  }

  private obfuscatePriority(priority: string): string {
    const priorities = ['low', 'medium', 'high'];
    return priorities[Math.floor(Math.random() * priorities.length)];
  }
} 