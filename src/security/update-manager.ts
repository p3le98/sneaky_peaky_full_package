export class UpdateManager {
  private updateUrl: string;
  private signatureVerification: boolean;
  private rollbackProtection: boolean;

  constructor(
    updateUrl: string = '',
    signatureVerification: boolean = false,
    rollbackProtection: boolean = false
  ) {
    this.updateUrl = updateUrl;
    this.signatureVerification = signatureVerification;
    this.rollbackProtection = rollbackProtection;
  }

  setUpdateConfig(
    updateUrl: string,
    signatureVerification: boolean,
    rollbackProtection: boolean
  ): void {
    this.updateUrl = updateUrl;
    this.signatureVerification = signatureVerification;
    this.rollbackProtection = rollbackProtection;
  }

  isSecure(): boolean {
    return this.getVulnerabilities().length === 0;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (!this.updateUrl.startsWith('https://')) {
      vulnerabilities.push('Insecure update URL');
    }

    if (!this.signatureVerification) {
      vulnerabilities.push('Missing signature verification');
    }

    if (!this.rollbackProtection) {
      vulnerabilities.push('Missing rollback protection');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (!this.updateUrl.startsWith('https://')) {
      recommendations.push('Use HTTPS for update URL');
    }

    if (!this.signatureVerification) {
      recommendations.push('Implement signature verification');
    }

    if (!this.rollbackProtection) {
      recommendations.push('Implement rollback protection');
    }

    return recommendations;
  }
} 