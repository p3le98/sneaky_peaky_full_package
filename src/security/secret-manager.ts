export class SecretManager {
  private secrets: Record<string, string>;

  constructor(secrets: Record<string, string> = {}) {
    this.secrets = secrets;
  }

  setSecrets(secrets: Record<string, string>): void {
    this.secrets = secrets;
  }

  isSecure(): boolean {
    return this.getVulnerabilities().length === 0;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    for (const [key, value] of Object.entries(this.secrets)) {
      if (value.includes('key') || value.includes('token') || value.includes('password')) {
        vulnerabilities.push(`Hardcoded ${key}`);
      }
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    for (const [key] of Object.entries(this.secrets)) {
      if (this.getVulnerabilities().includes(`Hardcoded ${key}`)) {
        recommendations.push(`Move ${key} to secure storage`);
      }
    }

    return recommendations;
  }
} 