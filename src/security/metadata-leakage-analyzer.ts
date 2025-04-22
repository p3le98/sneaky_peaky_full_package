export class MetadataLeakageAnalyzer {
  private config: {
    fileMetadata: boolean;
    imageMetadata: boolean;
    documentMetadata: boolean;
    networkMetadata: boolean;
    systemMetadata: boolean;
    userMetadata: boolean;
    locationMetadata: boolean;
    deviceMetadata: boolean;
  };

  constructor(config = {
    fileMetadata: false,
    imageMetadata: false,
    documentMetadata: false,
    networkMetadata: false,
    systemMetadata: false,
    userMetadata: false,
    locationMetadata: false,
    deviceMetadata: false
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (this.config.fileMetadata) {
      vulnerabilities.push('File metadata not stripped');
    }

    if (this.config.imageMetadata) {
      vulnerabilities.push('Image metadata not stripped');
    }

    if (this.config.documentMetadata) {
      vulnerabilities.push('Document metadata not stripped');
    }

    if (this.config.networkMetadata) {
      vulnerabilities.push('Network metadata not stripped');
    }

    if (this.config.systemMetadata) {
      vulnerabilities.push('System metadata not stripped');
    }

    if (this.config.userMetadata) {
      vulnerabilities.push('User metadata not stripped');
    }

    if (this.config.locationMetadata) {
      vulnerabilities.push('Location metadata not stripped');
    }

    if (this.config.deviceMetadata) {
      vulnerabilities.push('Device metadata not stripped');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.config.fileMetadata) {
      recommendations.push('Implement file metadata stripping');
    }

    if (this.config.imageMetadata) {
      recommendations.push('Implement image metadata stripping');
    }

    if (this.config.documentMetadata) {
      recommendations.push('Implement document metadata stripping');
    }

    if (this.config.networkMetadata) {
      recommendations.push('Implement network metadata stripping');
    }

    if (this.config.systemMetadata) {
      recommendations.push('Implement system metadata stripping');
    }

    if (this.config.userMetadata) {
      recommendations.push('Implement user metadata stripping');
    }

    if (this.config.locationMetadata) {
      recommendations.push('Implement location metadata stripping');
    }

    if (this.config.deviceMetadata) {
      recommendations.push('Implement device metadata stripping');
    }

    return recommendations;
  }
} 