export class PerformanceMonitor {
  private startTime: number;
  private performanceEntries: PerformanceEntry[];

  constructor() {
    this.startTime = performance.now();
    this.performanceEntries = [];
  }

  async measureStartupTime() {
    const endTime = performance.now();
    const initializationTime = endTime - this.startTime;

    // Collect performance entries for resource loading
    const resourceEntries = performance.getEntriesByType('resource');
    const resourceLoadingTime = resourceEntries.reduce((total, entry) => total + entry.duration, 0);

    return {
      initializationTime,
      resourceLoadingTime,
      totalTime: initializationTime + resourceLoadingTime
    };
  }

  async measureBackgroundScriptStartup() {
    // Measure background script loading time
    const scriptLoadStart = performance.now();
    // Simulate background script loading
    await new Promise(resolve => setTimeout(resolve, 100));
    const scriptLoadTime = performance.now() - scriptLoadStart;

    // Measure service worker startup time
    const serviceWorkerStart = performance.now();
    // Simulate service worker startup
    await new Promise(resolve => setTimeout(resolve, 50));
    const serviceWorkerStartupTime = performance.now() - serviceWorkerStart;

    return {
      scriptLoadTime,
      serviceWorkerStartupTime,
      totalStartupTime: scriptLoadTime + serviceWorkerStartupTime
    };
  }

  async measureExtensionInitialization() {
    const metrics = {
      manifestLoadTime: 0,
      contentScriptsLoadTime: 0,
      permissionsCheckTime: 0,
      storageInitTime: 0
    };

    // Measure manifest loading time
    const manifestStart = performance.now();
    await this.simulateManifestLoading();
    metrics.manifestLoadTime = performance.now() - manifestStart;

    // Measure content scripts loading time
    const contentScriptsStart = performance.now();
    await this.simulateContentScriptsLoading();
    metrics.contentScriptsLoadTime = performance.now() - contentScriptsStart;

    // Measure permissions check time
    const permissionsStart = performance.now();
    await this.simulatePermissionsCheck();
    metrics.permissionsCheckTime = performance.now() - permissionsStart;

    // Measure storage initialization time
    const storageStart = performance.now();
    await this.simulateStorageInitialization();
    metrics.storageInitTime = performance.now() - storageStart;

    return metrics;
  }

  private async simulateManifestLoading() {
    // Simulate manifest loading delay
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  private async simulateContentScriptsLoading() {
    // Simulate content scripts loading delay
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  private async simulatePermissionsCheck() {
    // Simulate permissions check delay
    await new Promise(resolve => setTimeout(resolve, 30));
  }

  private async simulateStorageInitialization() {
    // Simulate storage initialization delay
    await new Promise(resolve => setTimeout(resolve, 70));
  }
} 