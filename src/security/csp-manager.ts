export class CSPManager {
  private csp: Record<string, string[]>;

  constructor(csp: Record<string, string[]> = {}) {
    this.csp = csp;
  }

  setCSP(csp: Record<string, string[]>): void {
    this.csp = csp;
  }

  isSecure(): boolean {
    return this.getVulnerabilities().length === 0;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (this.csp['script-src']?.includes("'unsafe-inline'")) {
      vulnerabilities.push('Unsafe inline scripts allowed');
    }

    if (this.csp['style-src']?.includes("'unsafe-inline'")) {
      vulnerabilities.push('Unsafe inline styles allowed');
    }

    if (this.csp['img-src']?.includes('*')) {
      vulnerabilities.push('Unrestricted image sources');
    }

    if (this.csp['connect-src']?.includes('*')) {
      vulnerabilities.push('Unrestricted connect sources');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.csp['script-src']?.includes("'unsafe-inline'")) {
      recommendations.push('Remove unsafe-inline from script-src');
    }

    if (this.csp['style-src']?.includes("'unsafe-inline'")) {
      recommendations.push('Remove unsafe-inline from style-src');
    }

    if (this.csp['img-src']?.includes('*')) {
      recommendations.push('Restrict img-src to specific domains');
    }

    if (this.csp['connect-src']?.includes('*')) {
      recommendations.push('Restrict connect-src to specific domains');
    }

    return recommendations;
  }
} 