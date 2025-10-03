/**
 * Sneaky Peaky Chat Extension - Content Script
 * 
 * This content script runs in the context of web pages and handles:
 * - Anti-fingerprinting protections
 * - Secure communications with the extension background page
 * - DOM security enhancements
 * - Isolated message processing
 */

(function() {
  'use strict';

  // Constants
  const EXTENSION_ID = chrome.runtime.id;
  const MESSAGE_TYPES = {
    PAGE_INFO: 'PAGE_INFO',
    SECURE_INIT: 'SECURE_INIT',
    SECURITY_VIOLATION: 'SECURITY_VIOLATION',
    CONTENT_DETECTION: 'CONTENT_DETECTION',
    E2EE_HANDSHAKE: 'E2EE_HANDSHAKE'
  };

  // Prevent fingerprinting by overriding key browser APIs
  function applyAntiFingerprinting() {
    // Override navigator properties
    const navigatorProps = {
      hardwareConcurrency: { value: 2 },
      deviceMemory: { value: 8 },
      userAgent: { value: navigator.userAgent.replace(/\(.*?\)/, '(Windows NT 10.0; Win64; x64)') }
    };

    try {
      Object.defineProperties(navigator, navigatorProps);
      console.log('[Sneaky Peaky] Applied anti-fingerprinting protections');
    } catch (error) {
      console.error('[Sneaky Peaky] Failed to apply anti-fingerprinting:', error);
    }

    // Override Canvas fingerprinting
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      // Add subtle noise to canvas output for fingerprinting resistance
      if (arguments[0] === 'image/png' && this.width > 16 && this.height > 16) {
        const ctx = this.getContext('2d');
        if (ctx) {
          // Add subtle, deterministic noise to the canvas
          const imageData = ctx.getImageData(0, 0, 1, 1);
          if (imageData && imageData.data.length >= 4) {
            imageData.data[3] = Math.max(254, imageData.data[3]); // Subtly modify alpha
            ctx.putImageData(imageData, 0, 0);
          }
        }
      }
      return originalToDataURL.apply(this, arguments);
    };
  }

  // Detect security violations
  function monitorSecurityViolations() {
    // Monitor for eval usage
    const originalEval = window.eval;
    window.eval = function() {
      notifyExtension({
        type: MESSAGE_TYPES.SECURITY_VIOLATION,
        subtype: 'eval_detected',
        url: window.location.href
      });
      return originalEval.apply(window, arguments);
    };

    // Monitor for XSS attempts via innerHTML
    const originalInnerHTML = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML').set;
    Object.defineProperty(Element.prototype, 'innerHTML', {
      set: function(value) {
        // Check for script tags or script execution attempts
        if (typeof value === 'string' && (
          /<script\b[^>]*>([\s\S]*?)<\/script>/gi.test(value) ||
          /javascript:/gi.test(value)
        )) {
          notifyExtension({
            type: MESSAGE_TYPES.SECURITY_VIOLATION,
            subtype: 'xss_attempt',
            url: window.location.href,
            content: value.substring(0, 100) + (value.length > 100 ? '...' : '')
          });
        }
        return originalInnerHTML.call(this, value);
      },
      configurable: true
    });
  }

  // Secure communication with background page
  function notifyExtension(data) {
    try {
      chrome.runtime.sendMessage(data, response => {
        if (chrome.runtime.lastError) {
          console.error('[Sneaky Peaky] Error sending message:', chrome.runtime.lastError);
        } else if (response && response.action) {
          handleBackgroundResponse(response);
        }
      });
    } catch (error) {
      console.error('[Sneaky Peaky] Failed to send message to extension:', error);
    }
  }

  // Handle messages from the background page
  function handleBackgroundResponse(response) {
    switch (response.action) {
      case 'APPLY_CONTENT_SECURITY':
        applyContentSecurityPolicy(response.policy);
        break;
      case 'SCAN_DOM':
        scanDOMForSensitiveContent();
        break;
      case 'CLEAR_DATA':
        clearSensitivePageData();
        break;
      default:
        // Unknown action
        break;
    }
  }

  // Apply additional content security policy restrictions
  function applyContentSecurityPolicy(policy) {
    if (!policy) return;

    // Create a CSP meta tag
    const meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = policy;
    
    // Add it to the head if possible
    if (document.head) {
      document.head.appendChild(meta);
    }
  }

  // Scan DOM for sensitive content patterns
  function scanDOMForSensitiveContent() {
    // Patterns to check for
    const sensitivePatterns = [
      /password\s*=\s*["']([^"']+)["']/gi, 
      /api[_\s]*key\s*=\s*["']([^"']+)["']/gi,
      /secret\s*=\s*["']([^"']+)["']/gi,
      /token\s*=\s*["']([^"']+)["']/gi
    ];

    const pageText = document.body ? document.body.innerText : '';
    const matches = [];

    sensitivePatterns.forEach(pattern => {
      const found = pageText.match(pattern);
      if (found) {
        matches.push({
          pattern: pattern.toString(),
          count: found.length
        });
      }
    });

    if (matches.length > 0) {
      notifyExtension({
        type: MESSAGE_TYPES.CONTENT_DETECTION,
        matches: matches,
        url: window.location.href
      });
    }
  }

  // Clear sensitive data from page if needed
  function clearSensitivePageData() {
    // Clear localStorage
    try {
      localStorage.clear();
    } catch (e) {
      console.error('[Sneaky Peaky] Failed to clear localStorage:', e);
    }

    // Clear sessionStorage
    try {
      sessionStorage.clear();
    } catch (e) {
      console.error('[Sneaky Peaky] Failed to clear sessionStorage:', e);
    }

    // Clear cookies
    try {
      document.cookie.split(';').forEach(cookie => {
        const eqPos = cookie.indexOf('=');
        const name = eqPos > -1 ? cookie.substring(0, eqPos) : cookie;
        document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT';
      });
    } catch (e) {
      console.error('[Sneaky Peaky] Failed to clear cookies:', e);
    }
  }

  // Setup message listener for background communication
  function setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message && message.action) {
        // Process message from background
        handleBackgroundResponse(message);
        sendResponse({ status: 'received' });
        return true; // Required for async response
      }
    });
  }

  // Initialize content script
  function initialize() {
    // Apply anti-fingerprinting measures
    applyAntiFingerprinting();
    
    // Set up security monitoring
    monitorSecurityViolations();
    
    // Set up message listener
    setupMessageListener();
    
    // Send initialization info to background
    notifyExtension({
      type: MESSAGE_TYPES.PAGE_INFO,
      url: window.location.href,
      domain: window.location.hostname,
      protocol: window.location.protocol,
      timestamp: Date.now()
    });
    
    // Perform initial DOM scan
    setTimeout(scanDOMForSensitiveContent, 2000);
  }

  // Run initialization
  initialize();

})(); 