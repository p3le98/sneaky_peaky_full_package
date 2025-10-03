import { SecureChannel } from './secure-channel';
import { randomBytes } from 'crypto';
import { SecureMemory } from './memory-protection';
import { Session, SessionOptions, SessionVerificationResult } from './session';
import { SecureStorage } from '../crypto/secure-storage';
import { createHash } from 'crypto';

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

export class SessionManager {
    private static readonly DEFAULT_SESSION_DURATION = 24 * 60 * 60 * 1000; // 24 hours
    private static readonly CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes
    private static readonly MAX_SESSIONS_PER_USER = 5;

    private sessions: Map<string, Session>;
    private secureStorage: SecureStorage;
    private cleanupTimer: NodeJS.Timeout;

    constructor(secureStorage: SecureStorage) {
        this.sessions = new Map();
        this.secureStorage = secureStorage;
        this.cleanupTimer = setInterval(() => this.cleanupExpiredSessions(), SessionManager.CLEANUP_INTERVAL);
    }

    /**
     * Create a new session for a user
     */
    async createSession(options: SessionOptions): Promise<Session> {
        // Check for existing sessions
        const existingSessions = Array.from(this.sessions.values())
            .filter(s => s.userId === options.userId);

        // Remove oldest session if limit reached
        if (existingSessions.length >= SessionManager.MAX_SESSIONS_PER_USER) {
            const oldestSession = existingSessions
                .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
            await this.destroySession(oldestSession.id);
        }

        const session: Session = {
            id: this.generateSessionId(options),
            userId: options.userId,
            deviceInfo: options.deviceInfo,
            createdAt: new Date(),
            lastActivity: new Date(),
            expiresAt: new Date(Date.now() + (options.duration || SessionManager.DEFAULT_SESSION_DURATION)),
            isAuthenticated: false,
            permissions: new Set(),
            mfaVerified: false,
            ipAddress: options.ipAddress,
            userAgent: options.userAgent
        };

        this.sessions.set(session.id, session);
        await this.persistSession(session);

        return session;
    }

    /**
     * Verify a session token and return the session if valid
     */
    async verifySession(token: string): Promise<SessionVerificationResult> {
        const session = this.sessions.get(token);
        
        if (!session) {
            return { isValid: false, reason: 'Session not found' };
        }

        if (!session.isAuthenticated) {
            return { isValid: false, reason: 'Session not authenticated' };
        }

        if (new Date() > session.expiresAt) {
            await this.destroySession(token);
            return { isValid: false, reason: 'Session expired' };
        }

        // Update last activity
        session.lastActivity = new Date();
        this.sessions.set(token, session);
        await this.persistSession(session);

        return { isValid: true, session };
    }

    /**
     * Get the active session for a user
     */
    async getActiveSession(userId: string): Promise<Session | null> {
        const userSessions = Array.from(this.sessions.values())
            .filter(s => s.userId === userId && s.isAuthenticated && new Date() <= s.expiresAt)
            .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());

        return userSessions[0] || null;
    }

    /**
     * Destroy a session
     */
    async destroySession(sessionId: string): Promise<void> {
        const session = this.sessions.get(sessionId);
        if (session) {
            this.sessions.delete(sessionId);
            await this.secureStorage.remove(`session_${sessionId}`);
        }
    }

    /**
     * Update session permissions
     */
    async updateSessionPermissions(sessionId: string, permissions: Set<string>): Promise<void> {
        const session = this.sessions.get(sessionId);
        if (session) {
            session.permissions = permissions;
            this.sessions.set(sessionId, session);
            await this.persistSession(session);
        }
    }

    /**
     * Mark session as authenticated
     */
    async authenticateSession(sessionId: string): Promise<void> {
        const session = this.sessions.get(sessionId);
        if (session) {
            session.isAuthenticated = true;
            this.sessions.set(sessionId, session);
            await this.persistSession(session);
        }
    }

    /**
     * Mark session as MFA verified
     */
    async verifyMFA(sessionId: string): Promise<void> {
        const session = this.sessions.get(sessionId);
        if (session) {
            session.mfaVerified = true;
            this.sessions.set(sessionId, session);
            await this.persistSession(session);
        }
    }

    /**
     * Clean up expired sessions
     */
    private async cleanupExpiredSessions(): Promise<void> {
        const now = new Date();
        for (const [sessionId, session] of this.sessions) {
            if (now > session.expiresAt) {
                await this.destroySession(sessionId);
            }
        }
    }

    /**
     * Generate a unique session ID
     */
    private generateSessionId(options: SessionOptions): string {
        const data = `${options.userId}-${options.deviceInfo.fingerprint}-${Date.now()}`;
        return createHash('sha256').update(data).digest('hex');
    }

    /**
     * Persist session to secure storage
     */
    private async persistSession(session: Session): Promise<void> {
        await this.secureStorage.store(`session_${session.id}`, session);
    }

    /**
     * Clean up resources
     */
    public destroy(): void {
        clearInterval(this.cleanupTimer);
        this.sessions.clear();
    }
} 