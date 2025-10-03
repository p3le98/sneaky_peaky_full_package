import { HardwareSecurityDevice } from '../hardware/hardware-security-device';
import { WebAuthnDriver } from '../hardware/driver/webauthn-driver';
import { TPMDriver } from '../hardware/driver/tpm-driver';

export interface HardwareSecurityOptions {
  useTPM?: boolean;
  useWebAuthn?: boolean;
  fallbackToSoftware?: boolean;
}

export class HardwareSecurityManager {
  private tpmDriver: TPMDriver | null = null;
  private webAuthnDriver: WebAuthnDriver | null = null;
  private activeDriver: HardwareSecurityDevice | null = null;

  constructor(private options: HardwareSecurityOptions = {}) {
    this.initializeDrivers();
  }

  private async initializeDrivers(): Promise<void> {
    if (this.options.useTPM) {
      this.tpmDriver = new TPMDriver();
      await this.tpmDriver.initialize();
    }

    if (this.options.useWebAuthn) {
      this.webAuthnDriver = new WebAuthnDriver();
      await this.webAuthnDriver.initialize();
    }

    await this.selectActiveDriver();
  }

  private async selectActiveDriver(): Promise<void> {
    // Prefer TPM if available and enabled
    if (this.tpmDriver && await this.tpmDriver.isAvailable()) {
      this.activeDriver = this.tpmDriver;
      return;
    }

    // Fall back to WebAuthn if available and enabled
    if (this.webAuthnDriver && await this.webAuthnDriver.isAvailable()) {
      this.activeDriver = this.webAuthnDriver;
      return;
    }

    // If no hardware security is available and fallback is allowed
    if (this.options.fallbackToSoftware) {
      // Use software-based security
      this.activeDriver = null;
      return;
    }

    throw new Error('No suitable hardware security device available');
  }

  async generateKey(options: {
    algorithm?: string;
    keySize?: number;
    extractable?: boolean;
  } = {}): Promise<CryptoKey> {
    if (!this.activeDriver) {
      throw new Error('No active hardware security device');
    }

    return this.activeDriver.generateKey(options);
  }

  async sign(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<ArrayBuffer> {
    if (!this.activeDriver) {
      throw new Error('No active hardware security device');
    }

    return this.activeDriver.sign(keyId, data, options);
  }

  async verify(
    keyId: string,
    data: ArrayBuffer,
    signature: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<boolean> {
    if (!this.activeDriver) {
      throw new Error('No active hardware security device');
    }

    return this.activeDriver.verify(keyId, data, signature, options);
  }

  async isHardwareSecurityAvailable(): Promise<boolean> {
    return this.activeDriver !== null;
  }

  async getActiveDriverInfo(): Promise<{
    type: string;
    capabilities: string[];
  }> {
    if (!this.activeDriver) {
      throw new Error('No active hardware security device');
    }

    return this.activeDriver.getInfo();
  }
} 