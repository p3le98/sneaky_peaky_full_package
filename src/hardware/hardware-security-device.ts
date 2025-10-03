export interface HardwareSecurityDevice {
  initialize(): Promise<void>;
  isAvailable(): Promise<boolean>;
  generateKey(options: {
    algorithm?: string;
    keySize?: number;
    extractable?: boolean;
  }): Promise<CryptoKey>;
  sign(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<ArrayBuffer>;
  verify(
    keyId: string,
    data: ArrayBuffer,
    signature: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<boolean>;
  getInfo(): Promise<{
    type: string;
    capabilities: string[];
  }>;
} 