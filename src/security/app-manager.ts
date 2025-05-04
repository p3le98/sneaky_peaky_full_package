import { SecureSession } from './session-manager';
import { SecureRouter } from './message-router';
import { SecureMemory } from './memory-protection';
import { randomBytes } from 'crypto';

export class SecureApp {
    private static isInitialized = false;

    public static initialize(): void {
        if (SecureApp.isInitialized) {
            return;
        }

        // Initialize cleanup timers
        SecureSession.startCleanupTimer();
        SecureRouter.startCleanupTimer();

        // Register process exit handler
        process.on('exit', () => {
            SecureApp.cleanup();
        });

        // Register signal handlers
        process.on('SIGINT', () => {
            SecureApp.cleanup();
            process.exit(0);
        });

        process.on('SIGTERM', () => {
            SecureApp.cleanup();
            process.exit(0);
        });

        SecureApp.isInitialized = true;
    }

    public static async createSession(): Promise<{
        sessionId: string;
        challenge: Buffer;
    }> {
        if (!SecureApp.isInitialized) {
            throw new Error('SecureApp not initialized');
        }

        const session = SecureSession.create();
        const challenge = randomBytes(32);
        
        return {
            sessionId: session.getSessionId(),
            challenge
        };
    }

    public static async authenticateSession(
        sessionId: string,
        response: Buffer
    ): Promise<boolean> {
        if (!SecureApp.isInitialized) {
            throw new Error('SecureApp not initialized');
        }

        const session = SecureSession.getSession(sessionId);
        if (!session) {
            return false;
        }

        const challenge = randomBytes(32);
        return await session.authenticate(challenge, response);
    }

    public static async sendMessage(
        senderSessionId: string,
        recipientSessionId: string,
        content: Buffer
    ): Promise<string> {
        if (!SecureApp.isInitialized) {
            throw new Error('SecureApp not initialized');
        }

        return await SecureRouter.routeMessage(
            senderSessionId,
            recipientSessionId,
            content
        );
    }

    public static async receiveMessage(
        sessionId: string,
        messageId: string
    ): Promise<Buffer> {
        if (!SecureApp.isInitialized) {
            throw new Error('SecureApp not initialized');
        }

        return await SecureRouter.retrieveMessage(sessionId, messageId);
    }

    public static cleanup(): void {
        // Clear all memory pools
        SecureMemory.clearAllPools();
        SecureMemory.clearAllIsolated();

        // Clear all sessions
        for (const [_, session] of SecureSession.getActiveSessions()) {
            session.destroy();
        }

        // Clear message queue
        SecureRouter.clearMessageQueue();

        SecureApp.isInitialized = false;
    }

    public static getStatus(): {
        isInitialized: boolean;
        activeSessions: number;
        queuedMessages: number;
        totalMemory: number;
    } {
        return {
            isInitialized: SecureApp.isInitialized,
            activeSessions: SecureSession.getActiveSessionCount(),
            queuedMessages: SecureRouter.getQueueSize(),
            totalMemory: SecureMemory.getTotalAllocatedMemory()
        };
    }
} 