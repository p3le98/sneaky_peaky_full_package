import { SecureMemory } from './memory-protection';
import { randomBytes } from 'crypto';

export class SecureMessage {
    private static readonly MESSAGE_POOL = 'secure_messages';
    private static readonly MAX_MESSAGE_AGE = 5 * 60 * 1000; // 5 minutes
    private static readonly CLEANUP_INTERVAL = 60 * 1000; // 1 minute

    private messageBuffer: Buffer;
    private timestamp: number;
    private isRead: boolean;
    private messageId: string;

    private constructor(content: Buffer) {
        this.messageId = randomBytes(16).toString('hex');
        this.messageBuffer = SecureMemory.allocateIsolated(content.length, this.messageId);
        content.copy(this.messageBuffer);
        this.timestamp = Date.now();
        this.isRead = false;
    }

    public static create(content: Buffer): SecureMessage {
        return new SecureMessage(content);
    }

    public read(): Buffer {
        if (this.isRead) {
            throw new Error('Message has already been read');
        }
        this.isRead = true;
        return Buffer.from(this.messageBuffer);
    }

    public destroy(): void {
        SecureMemory.deallocateIsolated(this.messageId);
    }

    public getMessageId(): string {
        return this.messageId;
    }

    public isExpired(): boolean {
        return Date.now() - this.timestamp > SecureMessage.MAX_MESSAGE_AGE;
    }

    public static cleanup(): void {
        const now = Date.now();
        for (const [id, _] of SecureMemory.getIsolatedMemoryEntries()) {
            if (id.startsWith('secure_message_')) {
                const timestamp = parseInt(id.split('_')[2]);
                if (now - timestamp > SecureMessage.MAX_MESSAGE_AGE) {
                    SecureMemory.deallocateIsolated(id);
                }
            }
        }
    }

    public static startCleanupTimer(): void {
        setInterval(() => {
            SecureMessage.cleanup();
        }, SecureMessage.CLEANUP_INTERVAL);
    }
} 