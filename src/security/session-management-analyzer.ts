export class SessionManagementAnalyzer {
  private config: {
    sessionTimeout: number;
    idleTimeout: number;
    secureCookies: boolean;
    httpOnlyCookies: boolean;
    sameSitePolicy: string;
    sessionRotation: boolean;
    concurrentSessions: boolean;
  };

  constructor(config = {
    sessionTimeout: 3600000,
    idleTimeout: 900000,
    secureCookies: false,
    httpOnlyCookies: false,
    sameSitePolicy: 'None',
    sessionRotation: false,
    concurrentSessions: true
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (this.config.sessionTimeout > 86400000) {
      vulnerabilities.push('Session timeout too long (exceeds 24 hours)');
    }

    if (this.config.idleTimeout > 1800000) {
      vulnerabilities.push('Idle timeout too long (exceeds 30 minutes)');
    }

    if (!this.config.secureCookies) {
      vulnerabilities.push('Session cookies not marked as secure');
    }

    if (!this.config.httpOnlyCookies) {
      vulnerabilities.push('Session cookies not marked as HttpOnly');
    }

    if (this.config.sameSitePolicy !== 'Strict') {
      vulnerabilities.push('Session cookies SameSite policy not set to Strict');
    }

    if (!this.config.sessionRotation) {
      vulnerabilities.push('Session rotation not implemented');
    }

    if (this.config.concurrentSessions) {
      vulnerabilities.push('Concurrent sessions allowed');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.config.sessionTimeout > 86400000) {
      recommendations.push('Reduce session timeout to 24 hours or less');
    }

    if (this.config.idleTimeout > 1800000) {
      recommendations.push('Reduce idle timeout to 30 minutes or less');
    }

    if (!this.config.secureCookies) {
      recommendations.push('Mark session cookies as secure');
    }

    if (!this.config.httpOnlyCookies) {
      recommendations.push('Mark session cookies as HttpOnly');
    }

    if (this.config.sameSitePolicy !== 'Strict') {
      recommendations.push('Set session cookies SameSite policy to Strict');
    }

    if (!this.config.sessionRotation) {
      recommendations.push('Implement session rotation');
    }

    if (this.config.concurrentSessions) {
      recommendations.push('Disable concurrent sessions');
    }

    return recommendations;
  }
} 