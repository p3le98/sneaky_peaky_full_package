export class BiometricAuthenticationAnalyzer {
  private config: {
    fallbackEnabled: boolean;
    maxAttempts: number;
    timeoutDuration: number;
    secureStorage: boolean;
    keyMaterialProtection: boolean;
  };

  constructor(config = {
    fallbackEnabled: false,
    maxAttempts: 3,
    timeoutDuration: 30000,
    secureStorage: false,
    keyMaterialProtection: false
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (!this.config.fallbackEnabled) {
      vulnerabilities.push('No fallback authentication mechanism');
    }

    if (this.config.maxAttempts > 5) {
      vulnerabilities.push('Excessive biometric authentication attempts allowed');
    }

    if (this.config.timeoutDuration < 30000) {
      vulnerabilities.push('Insufficient timeout duration between attempts');
    }

    if (!this.config.secureStorage) {
      vulnerabilities.push('Biometric data not stored securely');
    }

    if (!this.config.keyMaterialProtection) {
      vulnerabilities.push('Key material not properly protected');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (!this.config.fallbackEnabled) {
      recommendations.push('Implement fallback authentication mechanism');
    }

    if (this.config.maxAttempts > 5) {
      recommendations.push('Limit biometric authentication attempts to 5 or fewer');
    }

    if (this.config.timeoutDuration < 30000) {
      recommendations.push('Increase timeout duration to at least 30 seconds');
    }

    if (!this.config.secureStorage) {
      recommendations.push('Implement secure storage for biometric data');
    }

    if (!this.config.keyMaterialProtection) {
      recommendations.push('Implement proper key material protection');
    }

    return recommendations;
  }
} 