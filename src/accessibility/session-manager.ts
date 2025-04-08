import { EventEmitter } from 'events';

interface SessionState {
    lastActivity: number;
    messages: Array<{
        id: string;
        content: string;
        timestamp: number;
        expiresAt?: number;
    }>;
    settings: {
        autoResume: boolean;
        messageLifetime: number | null; // null for no expiration
    };
}

export class SessionManager extends EventEmitter {
    private static readonly SESSION_KEY = 'app_session';
    private static readonly DEFAULT_SETTINGS = {
        autoResume: true,
        messageLifetime: 24 * 60 * 60 * 1000 // 24 hours
    };

    private state: SessionState;
    private activityTimeout: ReturnType<typeof setTimeout> | null;
    private cleanupInterval: ReturnType<typeof setInterval> | null;

    constructor() {
        super();
        this.state = this.loadSession();
        this.activityTimeout = null;
        this.cleanupInterval = null;
        this.initializeListeners();
        this.startCleanup();
    }

    private loadSession(): SessionState {
        try {
            const saved = localStorage.getItem(SessionManager.SESSION_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                return {
                    ...parsed,
                    settings: {
                        ...SessionManager.DEFAULT_SETTINGS,
                        ...parsed.settings
                    }
                };
            }
        } catch (error) {
            console.warn('Failed to load session:', error);
        }

        return {
            lastActivity: Date.now(),
            messages: [],
            settings: { ...SessionManager.DEFAULT_SETTINGS }
        };
    }

    private saveSession(): void {
        try {
            localStorage.setItem(SessionManager.SESSION_KEY, JSON.stringify(this.state));
        } catch (error) {
            console.warn('Failed to save session:', error);
        }
    }

    private initializeListeners(): void {
        // Track user activity
        const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll'];
        activityEvents.forEach(event => {
            window.addEventListener(event, () => this.updateActivity(), { passive: true });
        });

        // Handle visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && this.state.settings.autoResume) {
                this.resumeSession();
            }
        });
    }

    private updateActivity(): void {
        this.state.lastActivity = Date.now();
        this.saveSession();

        if (this.activityTimeout) {
            clearTimeout(this.activityTimeout);
        }

        // Reset timeout after 5 minutes of inactivity
        this.activityTimeout = setTimeout(() => {
            this.emit('inactive');
        }, 5 * 60 * 1000);
    }

    private startCleanup(): void {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }

        this.cleanupInterval = setInterval(() => {
            this.cleanupExpiredMessages();
        }, 60 * 1000); // Check every minute
    }

    private cleanupExpiredMessages(): void {
        const now = Date.now();
        const expired = this.state.messages.filter(message => 
            message.expiresAt && message.expiresAt <= now
        );

        if (expired.length > 0) {
            this.state.messages = this.state.messages.filter(message => 
                !message.expiresAt || message.expiresAt > now
            );
            this.saveSession();
            this.emit('messagesExpired', expired);
        }
    }

    public addMessage(content: string, expiresIn?: number): string {
        const message = {
            id: Math.random().toString(36).substring(2, 15),
            content,
            timestamp: Date.now(),
            expiresAt: expiresIn ? Date.now() + expiresIn : undefined
        };

        this.state.messages.push(message);
        this.saveSession();
        this.emit('messageAdded', message);
        return message.id;
    }

    public getMessages(): SessionState['messages'] {
        return [...this.state.messages];
    }

    public setAutoResume(enabled: boolean): void {
        this.state.settings.autoResume = enabled;
        this.saveSession();
    }

    public setMessageLifetime(lifetime: number | null): void {
        this.state.settings.messageLifetime = lifetime;
        this.saveSession();
    }

    public resumeSession(): void {
        this.updateActivity();
        this.emit('resumed');
    }

    public clearSession(): void {
        this.state = {
            lastActivity: Date.now(),
            messages: [],
            settings: { ...this.state.settings }
        };
        this.saveSession();
        this.emit('cleared');
    }
} 