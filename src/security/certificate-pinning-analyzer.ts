export class CertificatePinningAnalyzer {
  private config: {
    publicKeyPinning: boolean;
    certificatePinning: boolean;
    pinningExpiration: number;
    backupPins: boolean;
    reportOnly: boolean;
    includeSubdomains: boolean;
  };

  constructor(config = {
    publicKeyPinning: false,
    certificatePinning: false,
    pinningExpiration: 0,
    backupPins: false,
    reportOnly: false,
    includeSubdomains: false
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (!this.config.publicKeyPinning && !this.config.certificatePinning) {
      vulnerabilities.push('No certificate pinning implemented');
    }

    if (this.config.pinningExpiration === 0) {
      vulnerabilities.push('No pinning expiration set');
    } else if (this.config.pinningExpiration > 31536000) {
      vulnerabilities.push('Pinning expiration too long (exceeds 1 year)');
    }

    if (!this.config.backupPins) {
      vulnerabilities.push('No backup pins configured');
    }

    if (this.config.reportOnly) {
      vulnerabilities.push('Certificate pinning in report-only mode');
    }

    if (!this.config.includeSubdomains) {
      vulnerabilities.push('Certificate pinning not applied to subdomains');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (!this.config.publicKeyPinning && !this.config.certificatePinning) {
      recommendations.push('Implement certificate or public key pinning');
    }

    if (this.config.pinningExpiration === 0) {
      recommendations.push('Set appropriate pinning expiration');
    } else if (this.config.pinningExpiration > 31536000) {
      recommendations.push('Reduce pinning expiration to 1 year or less');
    }

    if (!this.config.backupPins) {
      recommendations.push('Configure backup pins');
    }

    if (this.config.reportOnly) {
      recommendations.push('Enable enforcement mode for certificate pinning');
    }

    if (!this.config.includeSubdomains) {
      recommendations.push('Apply certificate pinning to subdomains');
    }

    return recommendations;
  }
} 