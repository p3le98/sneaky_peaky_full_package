import { SimSecureElement } from './sim-secure-element';
import { EmojiHash } from './emoji-hash';

export class SmsEncryption {
    private simSecureElement: SimSecureElement;
    private emojiHash: EmojiHash;

    constructor() {
        this.simSecureElement = new SimSecureElement();
        this.emojiHash = new EmojiHash();
    }

    public async initialize(): Promise<void> {
        await this.simSecureElement.initialize();
    }

    public async encryptMessage(message: string): Promise<string> {
        try {
            // Try to use SIM secure element first
            return await this.simSecureElement.encrypt(message);
        } catch (error) {
            // Fall back to emoji hash if SIM secure element fails
            return this.emojiHash.encrypt(message);
        }
    }

    public async decryptMessage(encryptedMessage: string): Promise<string> {
        try {
            // Try to decrypt with SIM secure element first
            return await this.simSecureElement.decrypt(encryptedMessage);
        } catch (error) {
            // If that fails, try emoji hash
            return this.emojiHash.decrypt(encryptedMessage);
        }
    }
} 