import { createHash } from 'crypto';
import { EventEmitter } from 'events';
import { MemoryProtection } from '../memory-protection/index';

export class SunsetMechanism extends EventEmitter {
    private static readonly DEFAULT_INTERVAL = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
    private static readonly SHA3_256 = 'sha3-256';
    private static readonly HEARTBEAT_KEY = 'sunset_heartbeat';
    private static readonly SUNSET_KEY = 'sunset_authorization';

    private interval: number;
    private lastHeartbeat: number;
    private memoryProtection: MemoryProtection;
    private isActive: boolean;
    private authorizationKey: Buffer | null;
    private heartbeatInterval: NodeJS.Timeout | null;

    constructor(interval: number = SunsetMechanism.DEFAULT_INTERVAL) {
        super();
        this.interval = interval;
        this.lastHeartbeat = Date.now();
        this.memoryProtection = new MemoryProtection();
        this.isActive = true;
        this.authorizationKey = null;
        this.heartbeatInterval = null;
    }

    public async initialize(): Promise<void> {
        this.startHeartbeatMonitor();
    }

    private startHeartbeatMonitor(): void {
        this.heartbeatInterval = setInterval(() => this.checkHeartbeat(), this.interval);
    }

    private async checkHeartbeat(): Promise<void> {
        const now = Date.now();
        const timeSinceLastHeartbeat = now - this.lastHeartbeat;

        if (timeSinceLastHeartbeat > this.interval) {
            await this.triggerSunset();
        }
    }

    public async sendHeartbeat(): Promise<void> {
        this.lastHeartbeat = Date.now();
        localStorage.setItem(SunsetMechanism.HEARTBEAT_KEY, this.lastHeartbeat.toString());
        
        // Protect the heartbeat timestamp
        const heartbeatBuffer = Buffer.from(this.lastHeartbeat.toString());
        await this.memoryProtection.protect(heartbeatBuffer);
    }

    public async authorizeSunset(secret: string): Promise<Buffer> {
        // Derive authorization key using SHA3-256
        const hash = createHash(SunsetMechanism.SHA3_256);
        hash.update(secret);
        this.authorizationKey = hash.digest();

        // Store the authorization key securely
        await this.memoryProtection.protect(this.authorizationKey);
        localStorage.setItem(SunsetMechanism.SUNSET_KEY, this.authorizationKey.toString('hex'));

        return this.authorizationKey;
    }

    public async verifySunsetAuthorization(key: Buffer): Promise<boolean> {
        if (!this.authorizationKey) {
            return false;
        }

        // Compare the provided key with the stored authorization key
        return key.equals(this.authorizationKey);
    }

    private async triggerSunset(): Promise<void> {
        if (!this.isActive) {
            return;
        }

        this.isActive = false;
        
        // Emit sunset event
        this.emit('sunset', {
            timestamp: Date.now(),
            reason: 'heartbeat_timeout'
        });

        // Zero all protected memory
        this.memoryProtection.zeroize();

        // Clear stored data
        localStorage.removeItem(SunsetMechanism.HEARTBEAT_KEY);
        localStorage.removeItem(SunsetMechanism.SUNSET_KEY);
    }

    public async initiateSunset(authorizationKey: Buffer): Promise<boolean> {
        if (!await this.verifySunsetAuthorization(authorizationKey)) {
            return false;
        }

        await this.triggerSunset();
        return true;
    }

    public getStatus(): {
        isActive: boolean;
        timeSinceLastHeartbeat: number;
        interval: number;
    } {
        return {
            isActive: this.isActive,
            timeSinceLastHeartbeat: Date.now() - this.lastHeartbeat,
            interval: this.interval
        };
    }

    async initializeSunsetProtection(): Promise<void> {
        // Initialize other security components
        // ... existing code ...
    }

    async startHeartbeat(): Promise<void> {
        try {
            // Check if sunset mechanism is already running
            if (this.heartbeatInterval) {
                return;
            }

            // ... existing code ...

            this.emit('heartbeat:started');
        } catch (error) {
            this.emit('error', error);
            throw error;
        }
    }
} 