import { SecureChannel } from './secure-channel';
import { randomBytes } from 'crypto';
import { SecureMemory } from './memory-protection';

export class SecureSession {
    private static readonly SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes
    private static readonly MAX_SESSIONS = 100;
    private static activeSessions: Map<string, SecureSession> = new Map();

    private readonly sessionId: string;
    private readonly channel: SecureChannel;
    private lastActivity: number;
    private isAuthenticated: boolean;
    private ephemeralKey: Buffer;

    private constructor() {
        this.sessionId = randomBytes(16).toString('hex');
        this.channel = new SecureChannel(this.sessionId);
        this.lastActivity = Date.now();
        this.isAuthenticated = false;
        this.ephemeralKey = SecureMemory.allocateIsolated(32, `session_key_${this.sessionId}`);
        randomBytes(32).copy(this.ephemeralKey);
    }

    public static create(): SecureSession {
        if (SecureSession.activeSessions.size >= SecureSession.MAX_SESSIONS) {
            SecureSession.cleanupExpiredSessions();
        }

        const session = new SecureSession();
        SecureSession.activeSessions.set(session.sessionId, session);
        return session;
    }

    public async authenticate(challenge: Buffer, response: Buffer): Promise<boolean> {
        if (this.isAuthenticated) {
            return true;
        }

        // Simple challenge-response authentication
        // In production, use a proper authentication protocol
        const expectedResponse = Buffer.from(this.ephemeralKey);
        expectedResponse[0] ^= challenge[0];
        
        if (Buffer.compare(expectedResponse, response) === 0) {
            this.isAuthenticated = true;
            this.updateActivity();
            return true;
        }

        return false;
    }

    public getChannel(): SecureChannel {
        if (!this.isAuthenticated) {
            throw new Error('Session not authenticated');
        }
        this.updateActivity();
        return this.channel;
    }

    public getSessionId(): string {
        return this.sessionId;
    }

    public isSessionValid(): boolean {
        return this.isAuthenticated && 
               Date.now() - this.lastActivity < SecureSession.SESSION_TIMEOUT;
    }

    private updateActivity(): void {
        this.lastActivity = Date.now();
    }

    public destroy(): void {
        this.channel.deactivate();
        SecureMemory.deallocateIsolated(`session_key_${this.sessionId}`);
        SecureSession.activeSessions.delete(this.sessionId);
    }

    private static cleanupExpiredSessions(): void {
        const now = Date.now();
        for (const [id, session] of SecureSession.activeSessions) {
            if (now - session.lastActivity > SecureSession.SESSION_TIMEOUT) {
                session.destroy();
            }
        }
    }

    public static getSession(sessionId: string): SecureSession | undefined {
        const session = SecureSession.activeSessions.get(sessionId);
        if (session && session.isSessionValid()) {
            session.updateActivity();
            return session;
        }
        return undefined;
    }

    public static startCleanupTimer(): void {
        setInterval(() => {
            SecureSession.cleanupExpiredSessions();
        }, 5 * 60 * 1000); // Check every 5 minutes
    }

    public static getActiveSessions(): IterableIterator<[string, SecureSession]> {
        return SecureSession.activeSessions.entries();
    }

    public static getActiveSessionCount(): number {
        return SecureSession.activeSessions.size;
    }
} 