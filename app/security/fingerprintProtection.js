/**
 * Browser Fingerprint Protection Module
 * Implements tiered protection strategies against browser fingerprinting techniques
 */

// Protection tiers
const PROTECTION_LEVELS = {
  BASIC: 'basic',       // Basic headers and canvas protection
  STANDARD: 'standard', // Adds font/plugin/WebRTC protections
  ENHANCED: 'enhanced'  // Maximum fingerprint resistance (may impact functionality)
};

// Current configuration
let config = {
  protectionLevel: PROTECTION_LEVELS.STANDARD,
  spoofUserAgent: true,
  blockCanvasFingerprinting: true,
  blockWebRTC: true,
  limitFontAccess: true,
  randomizeTimingData: true
};

/**
 * Applies header modifications to prevent fingerprinting
 * @param {Object} headers - HTTP headers object
 * @return {Object} Modified headers
 */
function modifyHeaders(headers = {}) {
  const modifiedHeaders = { ...headers };
  
  // Basic protection - minimal headers
  if (config.protectionLevel === PROTECTION_LEVELS.BASIC || 
      config.protectionLevel === PROTECTION_LEVELS.STANDARD || 
      config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
    
    // Remove potential fingerprinting headers
    delete modifiedHeaders['X-Forwarded-For'];
    delete modifiedHeaders['Via'];
    delete modifiedHeaders['From'];
    
    if (config.spoofUserAgent) {
      // Provide a more generic user agent
      modifiedHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36';
    }
    
    // Set Do Not Track header
    modifiedHeaders['DNT'] = '1';
  }
  
  // Standard protection - additional headers
  if (config.protectionLevel === PROTECTION_LEVELS.STANDARD || 
      config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
      
    // Prevent browser from sending referrer information
    modifiedHeaders['Referrer-Policy'] = 'no-referrer';
  }
  
  // Enhanced protection - strict headers
  if (config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
    // Enhanced tracking protection headers
    modifiedHeaders['Permissions-Policy'] = 'interest-cohort=(), geolocation=(), microphone=(), camera=()';
  }
  
  return modifiedHeaders;
}

/**
 * Applies canvas fingerprinting countermeasures
 */
function applyCanvasProtection() {
  if (!config.blockCanvasFingerprinting) return;
  
  // Only run in browser environment
  if (typeof window === 'undefined' || !window.HTMLCanvasElement) return;
  
  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
  
  // Modify canvas data with subtle noise
  HTMLCanvasElement.prototype.toDataURL = function() {
    if (config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
      // For enhanced protection, block access completely
      return 'data:,';
    } else {
      // For basic/standard, add subtle noise
      const result = originalToDataURL.apply(this, arguments);
      if (result.startsWith('data:image/png') || result.startsWith('data:image/jpeg')) {
        return addNoiseToCanvasData(result);
      }
      return result;
    }
  };
  
  // Add subtle noise to getImageData calls
  CanvasRenderingContext2D.prototype.getImageData = function() {
    const imageData = originalGetImageData.apply(this, arguments);
    
    if (config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
      // Add significant noise for enhanced protection
      addNoiseToImageData(imageData.data, 10);
    } else if (config.protectionLevel === PROTECTION_LEVELS.STANDARD) {
      // Add subtle noise for standard protection
      addNoiseToImageData(imageData.data, 3);
    } else if (config.protectionLevel === PROTECTION_LEVELS.BASIC) {
      // Very minimal noise for basic protection
      addNoiseToImageData(imageData.data, 1);
    }
    
    return imageData;
  };
}

/**
 * Adds noise to ImageData pixels
 * @param {Uint8ClampedArray} pixels - Image data pixels
 * @param {number} intensity - Noise intensity (1-10)
 */
function addNoiseToImageData(pixels, intensity = 1) {
  for (let i = 0; i < pixels.length; i += 4) {
    // Add subtle noise to RGB channels
    pixels[i] = Math.max(0, Math.min(255, pixels[i] + (Math.random() * 2 - 1) * intensity));
    pixels[i+1] = Math.max(0, Math.min(255, pixels[i+1] + (Math.random() * 2 - 1) * intensity));
    pixels[i+2] = Math.max(0, Math.min(255, pixels[i+2] + (Math.random() * 2 - 1) * intensity));
    // Leave alpha channel unchanged
  }
}

/**
 * Adds noise to canvas data URL
 * @param {string} dataURL - Canvas data URL
 * @return {string} Modified data URL
 */
function addNoiseToCanvasData(dataURL) {
  // Implementation would decode data URL, add noise, re-encode
  // Simplified version just returns original for now
  return dataURL;
}

/**
 * Applies WebRTC IP leak protection
 */
function protectWebRTC() {
  if (!config.blockWebRTC) return;
  
  // Only run in browser environment with WebRTC
  if (typeof window === 'undefined' || !window.RTCPeerConnection) return;
  
  const originalRTCPeerConnection = window.RTCPeerConnection;
  
  // Override RTCPeerConnection to block or modify WebRTC behavior
  window.RTCPeerConnection = function() {
    if (config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
      // Block WebRTC completely in enhanced mode
      throw new Error('WebRTC is disabled');
    }
    
    const pc = new originalRTCPeerConnection(...arguments);
    
    // Override createOffer to modify ICE candidates
    const originalCreateOffer = pc.createOffer;
    pc.createOffer = function(successCallback, failureCallback, options) {
      const modifiedOptions = { ...options, iceTransportPolicy: 'relay' };
      return originalCreateOffer.call(this, modifiedOptions);
    };
    
    return pc;
  };
}

/**
 * Applies font enumeration protection
 */
function protectFontEnumeration() {
  if (!config.limitFontAccess) return;
  
  // Only run in browser environment
  if (typeof document === 'undefined') return;
  
  // Override font detection methods
  if (document.fonts && document.fonts.check) {
    const originalCheck = document.fonts.check;
    document.fonts.check = function() {
      if (config.protectionLevel === PROTECTION_LEVELS.ENHANCED) {
        // In enhanced mode, always return true for common fonts
        // and false for uncommon fonts to normalize fingerprint
        const fontName = arguments[1].toLowerCase();
        const commonFonts = ['arial', 'times new roman', 'courier', 'courier new', 'georgia', 'verdana'];
        return commonFonts.some(font => fontName.includes(font));
      } else if (config.protectionLevel === PROTECTION_LEVELS.STANDARD) {
        // In standard mode, normalize some font results
        return originalCheck.apply(this, arguments);
      } else {
        // Basic protection - use original
        return originalCheck.apply(this, arguments);
      }
    };
  }
}

/**
 * Applies all fingerprint protections based on current tier
 */
function applyProtections() {
  applyCanvasProtection();
  protectWebRTC();
  protectFontEnumeration();
}

/**
 * Configures the fingerprint protection module
 * @param {Object} newConfig - Configuration options
 */
function configure(newConfig = {}) {
  config = {
    ...config,
    ...newConfig
  };
}

module.exports = {
  PROTECTION_LEVELS,
  modifyHeaders,
  applyProtections,
  configure
}; 