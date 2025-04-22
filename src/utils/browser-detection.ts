/**
 * Browser Detection Utilities
 * 
 * This module provides functionality for detecting browser types,
 * versions, and feature support for cross-browser compatibility.
 */

/**
 * Browser information including name, version, and feature support
 */
export interface BrowserInfo {
  name: string;
  version: string;
  isChrome: boolean;
  isFirefox: boolean;
  isSafari: boolean;
  isEdge: boolean;
  isOpera: boolean;
  supportsRequiredFeatures: boolean;
  supportsWebLocks: boolean;
  supportsWebCrypto: boolean;
  supportsWebAssembly: boolean;
  supportsServiceWorker: boolean;
}

/**
 * Class for detecting browser information
 */
export class BrowserDetector {
  /**
   * Detects the current browser and its capabilities
   * 
   * @returns Browser information
   */
  detectBrowser(): BrowserInfo {
    const userAgent = navigator.userAgent;
    let name = 'unknown';
    let version = 'unknown';
    
    // Detect browser name and version
    if (userAgent.includes('Chrome/') && !userAgent.includes('Edg/')) {
      name = 'chrome';
      const match = userAgent.match(/Chrome\/(\d+\.\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('Firefox/')) {
      name = 'firefox';
      const match = userAgent.match(/Firefox\/(\d+\.\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('Safari/') && !userAgent.includes('Chrome/')) {
      name = 'safari';
      const match = userAgent.match(/Version\/(\d+\.\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('Edg/')) {
      name = 'edge';
      const match = userAgent.match(/Edg\/(\d+\.\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('OPR/')) {
      name = 'opera';
      const match = userAgent.match(/OPR\/(\d+\.\d+)/);
      version = match ? match[1] : 'unknown';
    }
    
    // Detect feature support
    const supportsWebLocks = 'locks' in navigator;
    const supportsWebCrypto = 'crypto' in window && 'subtle' in window.crypto;
    const supportsWebAssembly = typeof WebAssembly === 'object';
    const supportsServiceWorker = 'serviceWorker' in navigator;
    
    // All required features for the extension to work properly
    const supportsRequiredFeatures = (
      supportsWebCrypto &&
      supportsWebAssembly
    );
    
    return {
      name,
      version,
      isChrome: name === 'chrome',
      isFirefox: name === 'firefox',
      isSafari: name === 'safari',
      isEdge: name === 'edge',
      isOpera: name === 'opera',
      supportsRequiredFeatures,
      supportsWebLocks,
      supportsWebCrypto,
      supportsWebAssembly,
      supportsServiceWorker
    };
  }
  
  /**
   * Checks if the current browser is supported
   * 
   * @returns True if the browser is supported
   */
  isBrowserSupported(): boolean {
    const info = this.detectBrowser();
    
    // Define minimum required versions for each supported browser
    const minimumVersions: Record<string, number> = {
      chrome: 80,
      firefox: 74,
      safari: 14,
      edge: 80,
      opera: 67
    };
    
    // Check if the browser is in the supported list
    if (!(info.name in minimumVersions)) {
      return false;
    }
    
    // Parse the version number
    const versionNumber = parseFloat(info.version);
    if (isNaN(versionNumber)) {
      return false;
    }
    
    // Check against minimum version
    return (
      versionNumber >= minimumVersions[info.name] &&
      info.supportsRequiredFeatures
    );
  }
  
  /**
   * Gets recommendations for unsupported browsers
   * 
   * @returns Array of recommendations if the browser isn't supported
   */
  getCompatibilityRecommendations(): string[] {
    const info = this.detectBrowser();
    const recommendations: string[] = [];
    
    if (!info.supportsRequiredFeatures) {
      if (!info.supportsWebCrypto) {
        recommendations.push('Your browser does not support the Web Crypto API, which is required for secure operations.');
      }
      
      if (!info.supportsWebAssembly) {
        recommendations.push('Your browser does not support WebAssembly, which is required for optimal performance.');
      }
      
      recommendations.push('We recommend upgrading to the latest version of Chrome, Firefox, or Edge.');
    }
    
    if (info.isSafari && parseFloat(info.version) < 14) {
      recommendations.push('You are using an older version of Safari. Please upgrade to Safari 14 or later.');
    }
    
    return recommendations;
  }
  
  /**
   * Detects the manifest version based on browser
   * 
   * @returns Manifest version (2 or 3)
   */
  detectManifestVersion(): number {
    const info = this.detectBrowser();
    
    // Chrome or Edge 88+ support Manifest V3
    if ((info.isChrome || info.isEdge) && parseFloat(info.version) >= 88) {
      return 3;
    }
    
    // For all other browsers, use Manifest V2 for compatibility
    return 2;
  }
} 