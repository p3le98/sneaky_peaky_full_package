import { EventEmitter } from 'events';

export interface NotificationOptions {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
    requireInteraction?: boolean;
}

export class HeartbeatNotifier extends EventEmitter {
    private static readonly WARNING_THRESHOLD = 0.75; // 75% of interval
    private static readonly CRITICAL_THRESHOLD = 0.9; // 90% of interval
    private static readonly CHECK_INTERVAL = 60 * 1000; // 1 minute

    private interval: number;
    private lastHeartbeat: number;
    private notificationPermission: boolean;
    private checkTimer: ReturnType<typeof setInterval> | null;

    constructor(interval: number) {
        super();
        this.interval = interval;
        this.lastHeartbeat = Date.now();
        this.notificationPermission = false;
        this.checkTimer = null;
    }

    public async initialize(): Promise<void> {
        // Request notification permission
        if (typeof window !== 'undefined' && 'Notification' in window) {
            try {
                const permission = await Notification.requestPermission();
                this.notificationPermission = permission === 'granted';
            } catch (error) {
                console.error('Failed to request notification permission:', error);
                this.notificationPermission = false;
            }
        }

        // Start checking for heartbeat status
        this.startChecking();
    }

    private startChecking(): void {
        if (this.checkTimer) {
            clearInterval(this.checkTimer);
        }

        this.checkTimer = setInterval(() => this.checkStatus(), HeartbeatNotifier.CHECK_INTERVAL);
    }

    public updateHeartbeat(): void {
        this.lastHeartbeat = Date.now();
        this.emit('heartbeat', { timestamp: this.lastHeartbeat });
    }

    private async checkStatus(): Promise<void> {
        const now = Date.now();
        const timeSinceLastHeartbeat = now - this.lastHeartbeat;
        const timeRatio = timeSinceLastHeartbeat / this.interval;

        if (timeRatio >= HeartbeatNotifier.CRITICAL_THRESHOLD) {
            await this.showNotification({
                title: 'CRITICAL: Heartbeat Required',
                body: 'Protocol will sunset soon without heartbeat!',
                requireInteraction: true,
                tag: 'heartbeat-critical'
            });
            this.emit('critical', { timeSinceLastHeartbeat });
        } else if (timeRatio >= HeartbeatNotifier.WARNING_THRESHOLD) {
            await this.showNotification({
                title: 'Warning: Heartbeat Needed',
                body: 'Please send a heartbeat soon to prevent protocol sunset.',
                tag: 'heartbeat-warning'
            });
            this.emit('warning', { timeSinceLastHeartbeat });
        }
    }

    private async showNotification(options: NotificationOptions): Promise<void> {
        if (!this.notificationPermission) {
            return;
        }

        try {
            const notification = new Notification(options.title, {
                body: options.body,
                icon: options.icon,
                tag: options.tag,
                requireInteraction: options.requireInteraction
            });

            notification.onclick = () => {
                this.emit('notificationClick', options);
                notification.close();
            };
        } catch (error) {
            console.error('Failed to show notification:', error);
        }
    }

    public stop(): void {
        if (this.checkTimer) {
            clearInterval(this.checkTimer);
            this.checkTimer = null;
        }
    }

    public getStatus(): {
        timeSinceLastHeartbeat: number;
        timeUntilWarning: number;
        timeUntilCritical: number;
    } {
        const timeSinceLastHeartbeat = Date.now() - this.lastHeartbeat;
        return {
            timeSinceLastHeartbeat,
            timeUntilWarning: this.interval * HeartbeatNotifier.WARNING_THRESHOLD - timeSinceLastHeartbeat,
            timeUntilCritical: this.interval * HeartbeatNotifier.CRITICAL_THRESHOLD - timeSinceLastHeartbeat
        };
    }
} 