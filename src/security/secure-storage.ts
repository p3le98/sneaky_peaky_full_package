import { MemoryProtection } from '../memory_protection';
import { createHash } from 'crypto';

export class SecureStorage {
    private static readonly MAX_FAILED_ATTEMPTS = 3;
    private static readonly STORAGE_KEY = 'secure_storage';
    private static readonly ATTEMPTS_KEY = 'failed_attempts';
    private static readonly AUDIT_LOG_KEY = 'audit_log';
    
    private memoryProtection: MemoryProtection;
    private failedAttempts: number = 0;
    private auditLog: string[] = [];

    constructor() {
        this.memoryProtection = MemoryProtection.getInstance();
    }

    public async initialize(): Promise<void> {
        await this.memoryProtection.initialize();
        await this.loadState();
    }

    private async loadState(): Promise<void> {
        try {
            const storedData = localStorage.getItem(SecureStorage.STORAGE_KEY);
            if (storedData) {
                const data = JSON.parse(storedData);
                this.failedAttempts = data[SecureStorage.ATTEMPTS_KEY] || 0;
                this.auditLog = data[SecureStorage.AUDIT_LOG_KEY] || [];
            }
        } catch (error) {
            console.error('Failed to load secure storage state:', error);
            this.failedAttempts = 0;
            this.auditLog = [];
        }
    }

    private async saveState(): Promise<void> {
        try {
            const data = {
                [SecureStorage.ATTEMPTS_KEY]: this.failedAttempts,
                [SecureStorage.AUDIT_LOG_KEY]: this.auditLog
            };
            localStorage.setItem(SecureStorage.STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
            console.error('Failed to save secure storage state:', error);
        }
    }

    public async recordFailedAttempt(): Promise<void> {
        this.failedAttempts++;
        await this.saveState();
        
        if (this.failedAttempts >= SecureStorage.MAX_FAILED_ATTEMPTS) {
            await this.wipeAllKeys();
        }
    }

    public async resetFailedAttempts(): Promise<void> {
        this.failedAttempts = 0;
        await this.saveState();
    }

    public async wipeAllKeys(): Promise<void> {
        // Log the wipe event
        this.auditLog.push(`WIPE_EVENT: ${new Date().toISOString()} - Too many failed attempts`);
        
        // Clear all sensitive data
        localStorage.clear();
        sessionStorage.clear();
        
        // Zeroize memory
        await this.memoryProtection.zeroizeAll();
        
        // Reset state
        this.failedAttempts = 0;
        this.auditLog = [];
        
        // Save final state
        await this.saveState();
    }

    public getAuditLog(): string[] {
        return [...this.auditLog];
    }

    public getFailedAttempts(): number {
        return this.failedAttempts;
    }
} 