export class ExtensionStoreComplianceAnalyzer {
  private config: {
    privacyPolicy: boolean;
    termsOfService: boolean;
    dataCollection: boolean;
    permissions: boolean;
    contentScripts: boolean;
    backgroundScripts: boolean;
    manifest: boolean;
    icons: boolean;
  };

  constructor(config = {
    privacyPolicy: false,
    termsOfService: false,
    dataCollection: false,
    permissions: false,
    contentScripts: false,
    backgroundScripts: false,
    manifest: false,
    icons: false
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (!this.config.privacyPolicy) {
      vulnerabilities.push('No privacy policy provided');
    }

    if (!this.config.termsOfService) {
      vulnerabilities.push('No terms of service provided');
    }

    if (!this.config.dataCollection) {
      vulnerabilities.push('No data collection disclosure');
    }

    if (!this.config.permissions) {
      vulnerabilities.push('No permission justification');
    }

    if (!this.config.contentScripts) {
      vulnerabilities.push('No content script documentation');
    }

    if (!this.config.backgroundScripts) {
      vulnerabilities.push('No background script documentation');
    }

    if (!this.config.manifest) {
      vulnerabilities.push('No manifest validation');
    }

    if (!this.config.icons) {
      vulnerabilities.push('No icon requirements met');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (!this.config.privacyPolicy) {
      recommendations.push('Provide a privacy policy');
    }

    if (!this.config.termsOfService) {
      recommendations.push('Provide terms of service');
    }

    if (!this.config.dataCollection) {
      recommendations.push('Disclose data collection practices');
    }

    if (!this.config.permissions) {
      recommendations.push('Justify all requested permissions');
    }

    if (!this.config.contentScripts) {
      recommendations.push('Document content script usage');
    }

    if (!this.config.backgroundScripts) {
      recommendations.push('Document background script usage');
    }

    if (!this.config.manifest) {
      recommendations.push('Validate manifest requirements');
    }

    if (!this.config.icons) {
      recommendations.push('Meet icon requirements');
    }

    return recommendations;
  }
} 