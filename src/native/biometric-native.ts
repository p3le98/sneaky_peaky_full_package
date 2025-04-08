import { EventEmitter } from 'events';

export interface BiometricNativeModule {
    isAvailable(): Promise<boolean>;
    authenticate(): Promise<boolean>;
    cancelAuthentication(): void;
}

export class BiometricNative extends EventEmitter implements BiometricNativeModule {
    private static instance: BiometricNative;
    private isAuthenticating: boolean = false;

    private constructor() {
        super();
    }

    public static getInstance(): BiometricNative {
        if (!BiometricNative.instance) {
            BiometricNative.instance = new BiometricNative();
        }
        return BiometricNative.instance;
    }

    public async isAvailable(): Promise<boolean> {
        try {
            // Check platform-specific biometric availability
            if (typeof window !== 'undefined') {
                // Web platform
                return 'credentials' in navigator && 'get' in navigator.credentials;
            } else if (typeof process !== 'undefined') {
                // Node.js platform
                return false;
            }
            return false;
        } catch (error) {
            console.error('Failed to check biometric availability:', error);
            return false;
        }
    }

    public async authenticate(): Promise<boolean> {
        if (this.isAuthenticating) {
            return false;
        }

        this.isAuthenticating = true;

        try {
            if (typeof window !== 'undefined') {
                // Web platform implementation
                const credential = await navigator.credentials.get({
                    publicKey: {
                        challenge: new Uint8Array(32),
                        allowCredentials: [],
                        userVerification: 'required',
                        timeout: 60000
                    }
                });
                return !!credential;
            }
            return false;
        } catch (error) {
            console.error('Biometric authentication failed:', error);
            return false;
        } finally {
            this.isAuthenticating = false;
        }
    }

    public cancelAuthentication(): void {
        // This is a no-op in the web implementation
        // Native implementations would cancel the ongoing authentication
    }
} 