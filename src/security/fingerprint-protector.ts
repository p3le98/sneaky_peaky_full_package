/**
 * @fileoverview Browser Fingerprint Protection Module
 * 
 * Implements techniques to prevent browser fingerprinting.
 * This module uses the tiered approach with increasing protection levels.
 * 
 * Security Controls:
 * - NIST 800-53 SC-7: Boundary Protection
 * - NIST 800-53 SC-8: Transmission Confidentiality and Integrity
 */

import { TimingProtection } from './timing-protection';

/**
 * Fingerprinting technique types
 */
export enum FingerprintingTechnique {
  CANVAS = 'canvas',
  WEBGL = 'webgl',
  AUDIO = 'audio',
  FONT = 'font',
  HARDWARE = 'hardware',
  NETWORK = 'network',
  BEHAVIOR = 'behavior'
}

/**
 * Fingerprint protection tier options
 */
export type FingerprintProtectionTier = 'essential' | 'enhanced' | 'maximum';

export interface FingerprintProtectionOptions {
  techniques: FingerprintingTechnique[];
  noiseLevel: number; // 0-1 scale
  consistentFingerprint: boolean;
  rotationInterval: number; // milliseconds
}

/**
 * Tier-specific options for fingerprint protection
 */
const FINGERPRINT_PROTECTION_OPTIONS: Record<FingerprintProtectionTier, FingerprintProtectionOptions> = {
  essential: {
    techniques: [FingerprintingTechnique.CANVAS, FingerprintingTechnique.NETWORK],
    noiseLevel: 0.1,
    consistentFingerprint: false,
    rotationInterval: 0 // No rotation
  },
  enhanced: {
    techniques: [
      FingerprintingTechnique.CANVAS,
      FingerprintingTechnique.WEBGL,
      FingerprintingTechnique.AUDIO,
      FingerprintingTechnique.NETWORK
    ],
    noiseLevel: 0.3,
    consistentFingerprint: true,
    rotationInterval: 24 * 60 * 60 * 1000 // 24 hours
  },
  maximum: {
    techniques: [
      FingerprintingTechnique.CANVAS,
      FingerprintingTechnique.WEBGL,
      FingerprintingTechnique.AUDIO,
      FingerprintingTechnique.FONT,
      FingerprintingTechnique.HARDWARE,
      FingerprintingTechnique.NETWORK,
      FingerprintingTechnique.BEHAVIOR
    ],
    noiseLevel: 0.7,
    consistentFingerprint: true,
    rotationInterval: 60 * 60 * 1000 // 1 hour
  }
};

/**
 * Browser Fingerprint Protection Implementation
 */
export class FingerprintProtector {
  private tier: FingerprintProtectionTier;
  private options: FingerprintProtectionOptions;
  private timingProtection: TimingProtection;
  private originalFunctions: Map<string, Function> = new Map();
  private rotationTimer: NodeJS.Timeout | null = null;
  private fingerprint: string | null = null;
  
  /**
   * Create a new fingerprint protector instance
   * @param tier - Security tier
   */
  constructor(tier: FingerprintProtectionTier = 'essential') {
    this.tier = tier;
    this.options = FINGERPRINT_PROTECTION_OPTIONS[tier];
    this.timingProtection = new TimingProtection(tier);
    
    if (typeof window !== 'undefined') {
      this.initialize();
    }
  }
  
  /**
   * Initialize fingerprint protection
   */
  private initialize(): void {
    // Generate a consistent fingerprint if needed
    if (this.options.consistentFingerprint) {
      this.generateFingerprint();
      
      // Set up rotation timer if needed
      if (this.options.rotationInterval > 0) {
        this.rotationTimer = setInterval(() => {
          this.generateFingerprint();
        }, this.options.rotationInterval);
      }
    }
    
    // Apply protection for each technique
    for (const technique of this.options.techniques) {
      switch (technique) {
        case FingerprintingTechnique.CANVAS:
          this.protectCanvas();
          break;
        case FingerprintingTechnique.WEBGL:
          this.protectWebGL();
          break;
        case FingerprintingTechnique.AUDIO:
          this.protectAudio();
          break;
        case FingerprintingTechnique.FONT:
          this.protectFonts();
          break;
        case FingerprintingTechnique.HARDWARE:
          this.protectHardware();
          break;
        case FingerprintingTechnique.NETWORK:
          this.protectNetwork();
          break;
        case FingerprintingTechnique.BEHAVIOR:
          this.protectBehavior();
          break;
      }
    }
  }
  
  /**
   * Set the security tier
   * @param tier - Security tier
   */
  setTier(tier: FingerprintProtectionTier): void {
    this.tier = tier;
    this.options = FINGERPRINT_PROTECTION_OPTIONS[tier];
    this.timingProtection.setTier(tier);
    
    // Restore original functions first
    this.restore();
    
    // Re-initialize with new tier
    this.initialize();
  }
  
  /**
   * Generate a consistent fingerprint
   */
  private generateFingerprint(): void {
    // Generate a random but consistent fingerprint
    const seed = `fp-${this.tier}-${Date.now()}`;
    this.fingerprint = this.hashString(seed);
  }
  
  /**
   * Hash a string using a simple algorithm
   * @param str - String to hash
   * @returns Hashed string
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16);
  }
  
  /**
   * Protect against canvas fingerprinting
   */
  private protectCanvas(): void {
    if (!window || !window.HTMLCanvasElement) return;
    
    // Save original functions
    this.saveOriginalFunction('HTMLCanvasElement.prototype.toDataURL', HTMLCanvasElement.prototype.toDataURL);
    this.saveOriginalFunction('HTMLCanvasElement.prototype.toBlob', HTMLCanvasElement.prototype.toBlob);
    this.saveOriginalFunction('CanvasRenderingContext2D.prototype.getImageData', CanvasRenderingContext2D.prototype.getImageData);
    
    // Override toDataURL
    HTMLCanvasElement.prototype.toDataURL = function(...args: any[]): string {
      const result = (HTMLCanvasElement.prototype as any).__original_toDataURL.apply(this, args);
      return result; // In a real implementation, we would modify the result here
    };
    (HTMLCanvasElement.prototype as any).__original_toDataURL = this.originalFunctions.get('HTMLCanvasElement.prototype.toDataURL');
    
    // Override toBlob
    HTMLCanvasElement.prototype.toBlob = function(callback: BlobCallback, ...args: any[]): void {
      const originalCallback: BlobCallback = (blob: Blob | null) => {
        // In a real implementation, we would modify the blob here
        callback(blob);
      };
      (HTMLCanvasElement.prototype as any).__original_toBlob.call(this, originalCallback, ...args);
    };
    (HTMLCanvasElement.prototype as any).__original_toBlob = this.originalFunctions.get('HTMLCanvasElement.prototype.toBlob');
    
    // Override getImageData
    CanvasRenderingContext2D.prototype.getImageData = function(...args: any[]): ImageData {
      const imageData = (CanvasRenderingContext2D.prototype as any).__original_getImageData.apply(this, args);
      
      // Add noise to the image data based on the noise level
      const data = imageData.data;
      const noiseLevel = FINGERPRINT_PROTECTION_OPTIONS.essential.noiseLevel;
      
      for (let i = 0; i < data.length; i += 4) {
        // Only modify every 10th pixel to minimize visual impact
        if (i % 40 === 0) {
          // Apply subtle noise to RGBA values
          data[i] = Math.max(0, Math.min(255, data[i] + Math.floor((Math.random() - 0.5) * 10 * noiseLevel)));
          data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + Math.floor((Math.random() - 0.5) * 10 * noiseLevel)));
          data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + Math.floor((Math.random() - 0.5) * 10 * noiseLevel)));
          // Don't modify alpha (data[i + 3]) to keep transparency intact
        }
      }
      
      return imageData;
    };
    (CanvasRenderingContext2D.prototype as any).__original_getImageData = this.originalFunctions.get('CanvasRenderingContext2D.prototype.getImageData');
  }
  
  /**
   * Protect against WebGL fingerprinting
   */
  private protectWebGL(): void {
    if (!window || !window.WebGLRenderingContext) return;
    
    // Save original functions
    this.saveOriginalFunction('WebGLRenderingContext.prototype.getParameter', WebGLRenderingContext.prototype.getParameter);
    
    // Override getParameter
    WebGLRenderingContext.prototype.getParameter = function(parameter: number): any {
      // Get the original result
      const result = (WebGLRenderingContext.prototype as any).__original_getParameter.call(this, parameter);
      
      // Mask vendor and renderer info
      if (parameter === 0x1F00 || parameter === 0x1F01 || parameter === 0x1F02) {
        // VENDOR, RENDERER, or VERSION
        return 'Intel Inc.; Intel(R) Iris(TM) Graphics';
      }
      
      return result;
    };
    (WebGLRenderingContext.prototype as any).__original_getParameter = this.originalFunctions.get('WebGLRenderingContext.prototype.getParameter');
    
    // Do the same for WebGL2RenderingContext if available
    if (window.WebGL2RenderingContext) {
      this.saveOriginalFunction('WebGL2RenderingContext.prototype.getParameter', WebGL2RenderingContext.prototype.getParameter);
      
      WebGL2RenderingContext.prototype.getParameter = WebGLRenderingContext.prototype.getParameter;
      (WebGL2RenderingContext.prototype as any).__original_getParameter = this.originalFunctions.get('WebGL2RenderingContext.prototype.getParameter');
    }
  }
  
  /**
   * Protect against audio fingerprinting
   */
  private protectAudio(): void {
    if (!window || !window.AudioContext) return;
    
    // Save original functions
    this.saveOriginalFunction('AudioContext.prototype.createOscillator', AudioContext.prototype.createOscillator);
    this.saveOriginalFunction('AudioContext.prototype.getChannelData', AudioContext.prototype.getChannelData);
    
    // Override createOscillator to add small timing variations
    AudioContext.prototype.createOscillator = function(): OscillatorNode {
      // Add a small delay to prevent timing attacks
      const start = performance.now();
      const oscillator = (AudioContext.prototype as any).__original_createOscillator.call(this);
      const delay = 5 - (performance.now() - start);
      
      if (delay > 0) {
        // Add artificial delay
        const end = performance.now() + delay;
        while (performance.now() < end) {
          // Busy-wait to avoid setTimeout which can be detected
        }
      }
      
      return oscillator;
    };
    (AudioContext.prototype as any).__original_createOscillator = this.originalFunctions.get('AudioContext.prototype.createOscillator');
    
    // Override getChannelData to add noise to the audio data
    AudioContext.prototype.getChannelData = function(channel: number): Float32Array {
      const originalData = (AudioContext.prototype as any).__original_getChannelData.call(this, channel);
      
      // Clone the data to avoid modifying the original
      const data = new Float32Array(originalData);
      
      // Add subtle noise to the audio data
      const noiseLevel = FINGERPRINT_PROTECTION_OPTIONS.essential.noiseLevel * 0.0001;
      
      for (let i = 0; i < data.length; i++) {
        // Only modify every 100th sample to minimize audible impact
        if (i % 100 === 0) {
          data[i] += (Math.random() - 0.5) * noiseLevel;
        }
      }
      
      return data;
    };
    (AudioContext.prototype as any).__original_getChannelData = this.originalFunctions.get('AudioContext.prototype.getChannelData');
  }
  
  /**
   * Protect against font fingerprinting
   */
  private protectFonts(): void {
    // Only implemented in enhanced and maximum tiers
    if (this.tier === 'essential') return;
    
    if (!window || !document) return;
    
    // Override document.fonts
    if (document.fonts) {
      this.saveOriginalFunction('document.fonts.check', document.fonts.check);
      
      document.fonts.check = function(font: string, text?: string): boolean {
        // Return consistent results for specific fonts
        const commonFonts = [
          'Arial', 'Helvetica', 'Times New Roman', 'Times', 'Courier New',
          'Courier', 'Verdana', 'Georgia', 'Palatino', 'Garamond', 'Bookman',
          'Tahoma', 'Trebuchet MS', 'Impact', 'Comic Sans MS', 'Webdings'
        ];
        
        // Extract the font family name
        const fontName = font.split(',')[0].trim().replace(/["']/g, '');
        
        // Common fonts are always available
        if (commonFonts.some(f => fontName.toLowerCase().includes(f.toLowerCase()))) {
          return true;
        }
        
        // For other fonts, return a consistent but pseudorandom result
        const hash = fontName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return hash % 3 !== 0; // 2/3 chance of returning true
      };
      (document.fonts as any).__original_check = this.originalFunctions.get('document.fonts.check');
    }
  }
  
  /**
   * Protect against hardware fingerprinting
   */
  private protectHardware(): void {
    if (!window || !navigator) return;
    
    // Protection against getting hardware info from navigator
    if (navigator.hardwareConcurrency) {
      // Override hardwareConcurrency to return a standard value
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        get: () => 4
      });
    }
    
    // Protect against deviceMemory if available
    if ('deviceMemory' in navigator) {
      Object.defineProperty(navigator, 'deviceMemory', {
        get: () => 8
      });
    }
    
    // Protect against navigator.platform
    if (navigator.platform) {
      Object.defineProperty(navigator, 'platform', {
        get: () => 'Win32'
      });
    }
  }
  
  /**
   * Protect against network fingerprinting
   */
  private protectNetwork(): void {
    if (!window || !navigator) return;
    
    // Cannot directly override connection properties, but can add protection
    // for WebRTC leaks, which is a common network fingerprinting technique
    
    // In a real implementation, this would require modifying the browser's
    // WebRTC implementation or using an extension API to modify the behavior
    
    // For this demo implementation, we'll focus on conceptual code
    if ('RTCPeerConnection' in window) {
      this.saveOriginalFunction('RTCPeerConnection.prototype.createOffer', RTCPeerConnection.prototype.createOffer);
      
      // Override createOffer to modify ICE candidate behavior
      RTCPeerConnection.prototype.createOffer = async function(...args: any[]): Promise<RTCSessionDescriptionInit> {
        // Force use of relay ICE servers to prevent IP leakage
        this.iceTransportPolicy = 'relay';
        
        // Call original function
        return await (RTCPeerConnection.prototype as any).__original_createOffer.apply(this, args);
      };
      (RTCPeerConnection.prototype as any).__original_createOffer = this.originalFunctions.get('RTCPeerConnection.prototype.createOffer');
    }
  }
  
  /**
   * Protect against behavioral fingerprinting
   */
  private protectBehavior(): void {
    // Only implemented in maximum tier
    if (this.tier !== 'maximum') return;
    
    if (!window) return;
    
    // Save original functions
    this.saveOriginalFunction('window.addEventListener', window.addEventListener);
    
    // Modify how mouse and keyboard events are tracked
    window.addEventListener = function<K extends keyof WindowEventMap>(
      type: K, 
      listener: (this: Window, ev: WindowEventMap[K]) => any, 
      options?: boolean | AddEventListenerOptions
    ): void {
      // For events that could be used for behavioral fingerprinting,
      // add slight modifications to the events
      if (type === 'mousemove' || type === 'click' || type === 'keydown' || type === 'keyup') {
        const wrappedListener = function(this: Window, ev: Event) {
          // Create a copy of the event to modify it
          let modifiedEvent = ev;
          
          if (type === 'mousemove' && ev instanceof MouseEvent) {
            // Create a new event with slightly modified coordinates
            const noise = 2; // 2px noise
            modifiedEvent = new MouseEvent('mousemove', {
              clientX: ev.clientX + (Math.random() * noise - noise/2),
              clientY: ev.clientY + (Math.random() * noise - noise/2),
              bubbles: ev.bubbles,
              cancelable: ev.cancelable,
              view: ev.view,
              detail: ev.detail,
              screenX: ev.screenX,
              screenY: ev.screenY,
              ctrlKey: ev.ctrlKey,
              altKey: ev.altKey,
              shiftKey: ev.shiftKey,
              metaKey: ev.metaKey,
              button: ev.button,
              buttons: ev.buttons,
              relatedTarget: ev.relatedTarget
            });
          }
          
          // Call the original listener with the modified event
          return listener.call(this, modifiedEvent as WindowEventMap[K]);
        };
        
        // Call the original addEventListener with our wrapped listener
        return (window as any).__original_addEventListener.call(this, type, wrappedListener, options);
      }
      
      // For other event types, pass through to the original function
      return (window as any).__original_addEventListener.call(this, type, listener, options);
    };
    (window as any).__original_addEventListener = this.originalFunctions.get('window.addEventListener');
  }
  
  /**
   * Save an original function before overriding it
   * @param name - Name of the function
   * @param fn - Original function
   */
  private saveOriginalFunction(name: string, fn: Function): void {
    if (!this.originalFunctions.has(name)) {
      this.originalFunctions.set(name, fn);
    }
  }
  
  /**
   * Restore original browser functions
   */
  public restore(): void {
    // Restore canvas functions
    if (this.originalFunctions.has('HTMLCanvasElement.prototype.toDataURL')) {
      HTMLCanvasElement.prototype.toDataURL = this.originalFunctions.get('HTMLCanvasElement.prototype.toDataURL') as any;
    }
    
    if (this.originalFunctions.has('HTMLCanvasElement.prototype.toBlob')) {
      HTMLCanvasElement.prototype.toBlob = this.originalFunctions.get('HTMLCanvasElement.prototype.toBlob') as any;
    }
    
    if (this.originalFunctions.has('CanvasRenderingContext2D.prototype.getImageData')) {
      CanvasRenderingContext2D.prototype.getImageData = this.originalFunctions.get('CanvasRenderingContext2D.prototype.getImageData') as any;
    }
    
    // Restore WebGL functions
    if (this.originalFunctions.has('WebGLRenderingContext.prototype.getParameter')) {
      WebGLRenderingContext.prototype.getParameter = this.originalFunctions.get('WebGLRenderingContext.prototype.getParameter') as any;
    }
    
    if (this.originalFunctions.has('WebGL2RenderingContext.prototype.getParameter')) {
      WebGL2RenderingContext.prototype.getParameter = this.originalFunctions.get('WebGL2RenderingContext.prototype.getParameter') as any;
    }
    
    // Restore Audio functions
    if (this.originalFunctions.has('AudioContext.prototype.createOscillator')) {
      AudioContext.prototype.createOscillator = this.originalFunctions.get('AudioContext.prototype.createOscillator') as any;
    }
    
    if (this.originalFunctions.has('AudioContext.prototype.getChannelData')) {
      AudioContext.prototype.getChannelData = this.originalFunctions.get('AudioContext.prototype.getChannelData') as any;
    }
    
    // Restore Font functions
    if (this.originalFunctions.has('document.fonts.check') && document.fonts) {
      document.fonts.check = this.originalFunctions.get('document.fonts.check') as any;
    }
    
    // Restore network functions
    if (this.originalFunctions.has('RTCPeerConnection.prototype.createOffer')) {
      RTCPeerConnection.prototype.createOffer = this.originalFunctions.get('RTCPeerConnection.prototype.createOffer') as any;
    }
    
    // Restore behavior functions
    if (this.originalFunctions.has('window.addEventListener')) {
      window.addEventListener = this.originalFunctions.get('window.addEventListener') as any;
    }
    
    // Clear the rotation timer if it exists
    if (this.rotationTimer) {
      clearInterval(this.rotationTimer);
      this.rotationTimer = null;
    }
    
    // Clear the saved functions
    this.originalFunctions.clear();
  }
  
  /**
   * Clean up resources
   */
  public cleanup(): void {
    this.restore();
    this.timingProtection.cleanup();
  }
} 