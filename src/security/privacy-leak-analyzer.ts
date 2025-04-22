export class PrivacyLeakAnalyzer {
  private config: {
    historyAccess: boolean;
    cookieAccess: boolean;
    localStorageAccess: boolean;
    sessionStorageAccess: boolean;
    indexedDBAccess: boolean;
    webSQLAccess: boolean;
    cacheStorageAccess: boolean;
    serviceWorkerAccess: boolean;
  };

  constructor(config = {
    historyAccess: false,
    cookieAccess: false,
    localStorageAccess: false,
    sessionStorageAccess: false,
    indexedDBAccess: false,
    webSQLAccess: false,
    cacheStorageAccess: false,
    serviceWorkerAccess: false
  }) {
    this.config = config;
  }

  setConfig(config: typeof this.config): void {
    this.config = config;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    if (this.config.historyAccess) {
      vulnerabilities.push('Browser history access detected');
    }

    if (this.config.cookieAccess) {
      vulnerabilities.push('Cookie access detected');
    }

    if (this.config.localStorageAccess) {
      vulnerabilities.push('LocalStorage access detected');
    }

    if (this.config.sessionStorageAccess) {
      vulnerabilities.push('SessionStorage access detected');
    }

    if (this.config.indexedDBAccess) {
      vulnerabilities.push('IndexedDB access detected');
    }

    if (this.config.webSQLAccess) {
      vulnerabilities.push('WebSQL access detected');
    }

    if (this.config.cacheStorageAccess) {
      vulnerabilities.push('CacheStorage access detected');
    }

    if (this.config.serviceWorkerAccess) {
      vulnerabilities.push('ServiceWorker access detected');
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.config.historyAccess) {
      recommendations.push('Limit browser history access to necessary operations');
    }

    if (this.config.cookieAccess) {
      recommendations.push('Implement strict cookie access controls');
    }

    if (this.config.localStorageAccess) {
      recommendations.push('Implement secure localStorage access controls');
    }

    if (this.config.sessionStorageAccess) {
      recommendations.push('Implement secure sessionStorage access controls');
    }

    if (this.config.indexedDBAccess) {
      recommendations.push('Implement secure IndexedDB access controls');
    }

    if (this.config.webSQLAccess) {
      recommendations.push('Implement secure WebSQL access controls');
    }

    if (this.config.cacheStorageAccess) {
      recommendations.push('Implement secure CacheStorage access controls');
    }

    if (this.config.serviceWorkerAccess) {
      recommendations.push('Implement secure ServiceWorker access controls');
    }

    return recommendations;
  }
} 