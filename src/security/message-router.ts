import { SecureSession } from './session-manager';
import { SecureMessage } from './secure-message';
import { randomBytes } from 'crypto';

export class SecureRouter {
    private static readonly MESSAGE_TIMEOUT = 2 * 60 * 1000; // 2 minutes
    private static readonly MAX_QUEUE_SIZE = 1000;
    private static messageQueue: Map<string, {
        message: SecureMessage;
        timestamp: number;
        recipientSessionId: string;
    }> = new Map();

    public static async routeMessage(
        senderSessionId: string,
        recipientSessionId: string,
        content: Buffer
    ): Promise<string> {
        if (SecureRouter.messageQueue.size >= SecureRouter.MAX_QUEUE_SIZE) {
            SecureRouter.cleanupExpiredMessages();
        }

        const senderSession = SecureSession.getSession(senderSessionId);
        const recipientSession = SecureSession.getSession(recipientSessionId);

        if (!senderSession || !recipientSession) {
            throw new Error('Invalid session');
        }

        const message = SecureMessage.create(content);
        const messageId = message.getMessageId();

        SecureRouter.messageQueue.set(messageId, {
            message,
            timestamp: Date.now(),
            recipientSessionId
        });

        return messageId;
    }

    public static async retrieveMessage(
        sessionId: string,
        messageId: string
    ): Promise<Buffer> {
        const messageData = SecureRouter.messageQueue.get(messageId);
        if (!messageData) {
            throw new Error('Message not found');
        }

        if (messageData.recipientSessionId !== sessionId) {
            throw new Error('Unauthorized access');
        }

        if (Date.now() - messageData.timestamp > SecureRouter.MESSAGE_TIMEOUT) {
            messageData.message.destroy();
            SecureRouter.messageQueue.delete(messageId);
            throw new Error('Message has expired');
        }

        const content = messageData.message.read();
        messageData.message.destroy();
        SecureRouter.messageQueue.delete(messageId);
        return content;
    }

    private static cleanupExpiredMessages(): void {
        const now = Date.now();
        for (const [id, data] of SecureRouter.messageQueue) {
            if (now - data.timestamp > SecureRouter.MESSAGE_TIMEOUT) {
                data.message.destroy();
                SecureRouter.messageQueue.delete(id);
            }
        }
    }

    public static startCleanupTimer(): void {
        setInterval(() => {
            SecureRouter.cleanupExpiredMessages();
        }, 30 * 1000); // Check every 30 seconds
    }

    public static getQueueSize(): number {
        return SecureRouter.messageQueue.size;
    }

    public static getMessageCountForSession(sessionId: string): number {
        let count = 0;
        for (const data of SecureRouter.messageQueue.values()) {
            if (data.recipientSessionId === sessionId) {
                count++;
            }
        }
        return count;
    }

    public static getMessageQueue(): IterableIterator<[string, {
        message: SecureMessage;
        timestamp: number;
        recipientSessionId: string;
    }]> {
        return SecureRouter.messageQueue.entries();
    }

    public static clearMessageQueue(): void {
        for (const [id, data] of SecureRouter.messageQueue) {
            data.message.destroy();
            SecureRouter.messageQueue.delete(id);
        }
    }
} 