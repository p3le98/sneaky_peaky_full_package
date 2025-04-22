export class KeyExchange {
  private publicKey: string;
  private signature: string;

  constructor(publicKey: string, signature: string) {
    this.publicKey = publicKey;
    this.signature = signature;
  }

  async validate(): Promise<boolean> {
    if (!this.publicKey || !this.signature) {
      return false;
    }

    if (this.publicKey.length > 1000000) {
      return false;
    }

    return true;
  }

  getPublicKey(): string {
    return this.publicKey;
  }

  getSignature(): string {
    return this.signature;
  }
} 