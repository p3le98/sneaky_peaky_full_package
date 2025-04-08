declare module '../biometric-auth' {
  export class BiometricAuth {
    constructor(config?: any, webAuthnConfig?: any);
    isWebAuthnAvailable(): Promise<boolean>;
    isBiometricAvailable(): Promise<boolean>;
    registerWebAuthn(username: string): Promise<PublicKeyCredential>;
    authenticateWebAuthn(): Promise<boolean>;
    registerBiometric(username: string, password: string): Promise<boolean>;
    authenticateBiometric(): Promise<boolean>;
    registerPin(pin: string): Promise<boolean>;
    authenticatePin(pin: string): Promise<boolean>;
    resetPinAttempts(): void;
  }
} 