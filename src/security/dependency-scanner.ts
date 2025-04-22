export class DependencyScanner {
  private dependencies: Record<string, string>;

  constructor(dependencies: Record<string, string> = {}) {
    this.dependencies = dependencies;
  }

  setDependencies(dependencies: Record<string, string>): void {
    this.dependencies = dependencies;
  }

  getVulnerablePackages(): string[] {
    const vulnerablePackages: string[] = [];

    for (const [pkg, version] of Object.entries(this.dependencies)) {
      // In a real implementation, this would check against a vulnerability database
      if (version.startsWith('0.') || version.startsWith('1.')) {
        vulnerablePackages.push(pkg);
      }
    }

    return vulnerablePackages;
  }

  getSecurityScore(): number {
    const vulnerablePackages = this.getVulnerablePackages();
    return 100 - (vulnerablePackages.length * 20);
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    for (const pkg of this.getVulnerablePackages()) {
      recommendations.push(`Update ${pkg} to latest version`);
    }

    return recommendations;
  }
} 