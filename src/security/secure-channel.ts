import { SecureMessage } from './secure-message';
import { TrafficPatternGenerator, TrafficPattern } from '../obfuscation/traffic-patterns';
import { randomBytes } from 'crypto';

export class SecureChannel {
    private patternGenerator: TrafficPatternGenerator;
    private messageQueue: Map<string, SecureMessage>;
    private readonly channelId: string;
    private isActive: boolean;

    constructor(channelId: string, pattern: TrafficPattern = TrafficPattern.HTTPS_BROWSING) {
        this.channelId = channelId;
        this.patternGenerator = new TrafficPatternGenerator(pattern);
        this.messageQueue = new Map();
        this.isActive = false;
    }

    public async send(message: Buffer): Promise<void> {
        if (!this.isActive) {
            throw new Error('Channel is not active');
        }

        const secureMessage = SecureMessage.create(message);
        this.messageQueue.set(secureMessage.getMessageId(), secureMessage);

        // Generate traffic pattern
        const pattern = this.patternGenerator.generatePattern();
        
        // Add random padding
        const padding = randomBytes(pattern.padding);
        const paddedMessage = Buffer.concat([message, padding]);

        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, pattern.delay));

        // Message will be automatically cleaned up by SecureMessage
    }

    public async receive(messageId: string): Promise<Buffer> {
        if (!this.isActive) {
            throw new Error('Channel is not active');
        }

        const message = this.messageQueue.get(messageId);
        if (!message) {
            throw new Error('Message not found');
        }

        if (message.isExpired()) {
            message.destroy();
            this.messageQueue.delete(messageId);
            throw new Error('Message has expired');
        }

        const content = message.read();
        message.destroy();
        this.messageQueue.delete(messageId);
        return content;
    }

    public activate(): void {
        this.isActive = true;
        SecureMessage.startCleanupTimer();
    }

    public deactivate(): void {
        this.isActive = false;
        // Clean up all messages
        for (const [id, message] of this.messageQueue) {
            message.destroy();
            this.messageQueue.delete(id);
        }
    }

    public getChannelId(): string {
        return this.channelId;
    }

    public isChannelActive(): boolean {
        return this.isActive;
    }

    public getMessageCount(): number {
        return this.messageQueue.size;
    }
} 