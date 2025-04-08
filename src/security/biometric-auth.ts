import { SecureStorage } from './secure-storage';
import { MemoryProtection } from '../memory_protection';

export class BiometricAuth {
    private secureStorage: SecureStorage;
    private isAuthenticating: boolean = false;

    constructor() {
        this.secureStorage = new SecureStorage();
    }

    public async initialize(): Promise<void> {
        await this.secureStorage.initialize();
    }

    public async authenticate(): Promise<boolean> {
        if (this.isAuthenticating) {
            return false;
        }

        this.isAuthenticating = true;

        try {
            // Check if biometric authentication is available
            if (!this.isBiometricAvailable()) {
                throw new Error('Biometric authentication not available');
            }

            // Lock memory during authentication
            const memoryProtection = MemoryProtection.getInstance();
            await memoryProtection.initialize();

            // Perform platform-specific biometric authentication
            const success = await this.performBiometricAuth();

            if (success) {
                await this.secureStorage.resetFailedAttempts();
                return true;
            } else {
                await this.secureStorage.recordFailedAttempt();
                return false;
            }
        } catch (error) {
            console.error('Biometric authentication failed:', error);
            await this.secureStorage.recordFailedAttempt();
            return false;
        } finally {
            this.isAuthenticating = false;
        }
    }

    private isBiometricAvailable(): boolean {
        // Check platform-specific biometric availability
        if (typeof window !== 'undefined') {
            // Web platform
            return 'credentials' in navigator && 'get' in navigator.credentials;
        } else if (typeof process !== 'undefined') {
            // Node.js platform
            return false; // Biometric not available in Node.js
        }
        return false;
    }

    private async performBiometricAuth(): Promise<boolean> {
        if (typeof window !== 'undefined') {
            // Web platform implementation
            try {
                const credential = await navigator.credentials.get({
                    publicKey: {
                        challenge: new Uint8Array(32),
                        allowCredentials: [],
                        userVerification: 'required',
                        timeout: 60000
                    }
                });
                return !!credential;
            } catch (error) {
                console.error('WebAuthn authentication failed:', error);
                return false;
            }
        }
        return false;
    }

    public getFailedAttempts(): number {
        return this.secureStorage.getFailedAttempts();
    }

    public getAuditLog(): string[] {
        return this.secureStorage.getAuditLog();
    }
} 