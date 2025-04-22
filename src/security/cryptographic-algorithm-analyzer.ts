export class CryptographicAlgorithmAnalyzer {
  private config: {
    algorithm: string;
    keyLength: number;
    mode: string;
    padding: string;
    hash: string;
    iterations: number;
    saltLength: number;
  };

  constructor(config = {
    algorithm: 'AES-CBC',
    keyLength: 128,
    mode: 'CBC',
    padding: 'PKCS7',
    hash: 'SHA-1',
    iterations: 1000,
    saltLength: 16
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (this.config.algorithm === 'AES-CBC') {
      vulnerabilities.push('Using potentially vulnerable AES-CBC mode');
    }

    if (this.config.keyLength < 256) {
      vulnerabilities.push('Key length less than 256 bits');
    }

    if (this.config.mode === 'ECB') {
      vulnerabilities.push('Using insecure ECB mode');
    }

    if (this.config.padding === 'PKCS7') {
      vulnerabilities.push('Using potentially vulnerable PKCS7 padding');
    }

    if (this.config.hash === 'SHA-1') {
      vulnerabilities.push('Using deprecated SHA-1 hash');
    }

    if (this.config.iterations < 10000) {
      vulnerabilities.push('Insufficient key derivation iterations');
    }

    if (this.config.saltLength < 16) {
      vulnerabilities.push('Salt length less than 16 bytes');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.config.algorithm === 'AES-CBC') {
      recommendations.push('Use AES-GCM instead of AES-CBC');
    }

    if (this.config.keyLength < 256) {
      recommendations.push('Increase key length to at least 256 bits');
    }

    if (this.config.mode === 'ECB') {
      recommendations.push('Use CBC or GCM mode instead of ECB');
    }

    if (this.config.padding === 'PKCS7') {
      recommendations.push('Use OAEP padding instead of PKCS7');
    }

    if (this.config.hash === 'SHA-1') {
      recommendations.push('Use SHA-256 or SHA-512 instead of SHA-1');
    }

    if (this.config.iterations < 10000) {
      recommendations.push('Increase key derivation iterations to at least 10000');
    }

    if (this.config.saltLength < 16) {
      recommendations.push('Increase salt length to at least 16 bytes');
    }

    return recommendations;
  }
} 