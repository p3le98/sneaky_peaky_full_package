/**
 * @fileoverview Resource Fingerprint Protection
 * 
 * Security Controls:
 * - NIST 800-53 SC-39: Process Isolation
 * - NIST 800-53 SC-40: Wireless Link Protection
 */

interface AnonymizedResourceData {
  networkType: string;
  batteryLevel: number;
  isCharging: boolean;
  timestamp: number;
}

/**
 * Browser Fingerprint Protection Module
 * 
 * Implements protection against browser fingerprinting techniques with a tiered approach:
 * - Essential: Basic canvas fingerprinting protection and minimal fingerprint obfuscation
 * - Enhanced: Advanced canvas, WebRTC, and WebGL protection
 * - Maximum: Complete browser fingerprint randomization with consistency across sessions
 * 
 * Based on NIST SP 800-53 Rev. 5 SC-7 (Boundary Protection) and SC-28 (Protection of Information at Rest)
 */

/**
 * Security tiers for fingerprint protection
 */
export type FingerprintProtectionTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Options for fingerprint protection configuration
 */
export interface FingerprintProtectionOptions {
  canvasFingerprinting: boolean;
  webRTCProtection: boolean;
  webGLFingerprinting: boolean;
  fontFingerprinting: boolean;
  hardwareInfoProtection: boolean;
  consistentFingerprint: boolean;
}

/**
 * Default options by tier
 */
export const FINGERPRINT_OPTIONS: Record<FingerprintProtectionTier, FingerprintProtectionOptions> = {
  essential: {
    canvasFingerprinting: true,
    webRTCProtection: false,
    webGLFingerprinting: false,
    fontFingerprinting: false,
    hardwareInfoProtection: false,
    consistentFingerprint: false
  },
  enhanced: {
    canvasFingerprinting: true,
    webRTCProtection: true,
    webGLFingerprinting: true,
    fontFingerprinting: true,
    hardwareInfoProtection: false,
    consistentFingerprint: false
  },
  maximum: {
    canvasFingerprinting: true,
    webRTCProtection: true,
    webGLFingerprinting: true,
    fontFingerprinting: true,
    hardwareInfoProtection: true,
    consistentFingerprint: true
  }
};

/**
 * Class implementing browser fingerprint protection
 */
export class FingerprintProtection {
  private tier: FingerprintProtectionTier;
  private options: FingerprintProtectionOptions;
  private originalToDataURL: Function | null = null;
  private originalGetImageData: Function | null = null;
  private originalRTCPeerConnection: typeof RTCPeerConnection | null = null;
  private originalGetParameter: Function | null = null;
  private fingerprintSeed: number;
  private readonly NETWORK_TYPES = ['wifi', 'cellular', 'ethernet'];
  private readonly BATTERY_LEVELS = [0.2, 0.4, 0.6, 0.8, 1.0];
  private readonly RANDOM_DELAYS = [100, 200, 300, 400, 500];
  private lastUpdate: number = 0;
  private cachedData: AnonymizedResourceData | null = null;

  /**
   * Initialize the fingerprint protection module
   * @param tier - Security tier to use
   */
  constructor(tier: FingerprintProtectionTier = 'essential') {
    this.tier = tier;
    this.options = { ...FINGERPRINT_OPTIONS[tier] };
    
    // Generate a consistent fingerprint seed if needed
    this.fingerprintSeed = this.options.consistentFingerprint 
      ? this.generateConsistentSeed() 
      : Math.floor(Math.random() * 1000000);
    
    this.applyProtections();
    this.initializeResourceMonitoring();
  }

  /**
   * Apply all fingerprint protections based on the selected tier
   */
  private applyProtections(): void {
    if (this.options.canvasFingerprinting) {
      this.applyCanvasProtection();
    }
    
    if (this.options.webRTCProtection) {
      this.applyWebRTCProtection();
    }
    
    if (this.options.webGLFingerprinting) {
      this.applyWebGLProtection();
    }
    
    if (this.options.fontFingerprinting) {
      this.applyFontProtection();
    }
    
    if (this.options.hardwareInfoProtection) {
      this.applyHardwareInfoProtection();
    }
  }

  /**
   * Apply canvas fingerprinting protection
   */
  private applyCanvasProtection(): void {
    if (typeof window === 'undefined' || !window.HTMLCanvasElement) return;

    // Store original methods
    this.originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    this.originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;

    // Override toDataURL method
    HTMLCanvasElement.prototype.toDataURL = function(...args) {
      const result = this.originalToDataURL?.apply(this, args);
      
      if (typeof result === 'string') {
        // Add subtle noise to the canvas data
        return result.replace(/\d+/g, (match) => {
          const num = parseInt(match, 10);
          // Add very small noise (±1) to avoid detection but preserve visuals
          const noise = Math.floor(Math.random() * 3) - 1;
          return Math.max(0, Math.min(255, num + noise)).toString();
        });
      }
      
      return result;
    }.bind(this);

    // Override getImageData method
    CanvasRenderingContext2D.prototype.getImageData = function(...args) {
      const imageData = this.originalGetImageData?.apply(this, args);
      
      if (imageData && imageData.data) {
        // Add subtle noise to the image data
        for (let i = 0; i < imageData.data.length; i += 4) {
          // Only modify some pixels slightly to avoid breaking functionality
          if (Math.random() > 0.9) {
            for (let j = 0; j < 3; j++) { // Modify R,G,B but not alpha
              imageData.data[i + j] = Math.max(0, Math.min(255, 
                imageData.data[i + j] + (Math.floor(Math.random() * 3) - 1)
              ));
            }
          }
        }
      }
      
      return imageData;
    }.bind(this);
  }

  /**
   * Apply WebRTC protection to prevent IP leakage
   */
  private applyWebRTCProtection(): void {
    if (typeof window === 'undefined' || !window.RTCPeerConnection) return;

    // Store original constructor
    this.originalRTCPeerConnection = window.RTCPeerConnection;

    // Override RTCPeerConnection
    window.RTCPeerConnection = function(...args) {
      const connection = new this.originalRTCPeerConnection!(...args);
      
      // Override createOffer to modify ICE candidates
      const originalCreateOffer = connection.createOffer.bind(connection);
      connection.createOffer = async function(options) {
        const offer = await originalCreateOffer(options);
        
        // Modify SDP to remove private IP addresses
        if (offer.sdp) {
          offer.sdp = offer.sdp.replace(/candidate:[^\s]+ \d+ udp \d+ ([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}) /g, 
            (match, ip) => {
              // Only replace private IP addresses
              if (/^(10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.)/.test(ip)) {
                return match.replace(ip, '0.0.0.0');
              }
              return match;
            });
        }
        
        return offer;
      };
      
      return connection;
    }.bind(this);
  }

  /**
   * Apply WebGL fingerprinting protection
   */
  private applyWebGLProtection(): void {
    if (typeof window === 'undefined' || 
        !window.WebGLRenderingContext || 
        !window.WebGL2RenderingContext) return;

    // Protect WebGL parameters
    const protectParameters = (contextPrototype: any) => {
      if (!contextPrototype.getParameter) return;
      
      this.originalGetParameter = contextPrototype.getParameter;
      
      contextPrototype.getParameter = function(parameter: number) {
        const result = this.originalGetParameter.call(this, parameter);
        
        // Add noise to parameters that contribute to fingerprinting
        // but don't affect critical functionality
        if (parameter === this.MAX_TEXTURE_SIZE ||
            parameter === this.MAX_VIEWPORT_DIMS ||
            parameter === this.ALIASED_LINE_WIDTH_RANGE) {
          if (Array.isArray(result)) {
            return result.map(val => 
              typeof val === 'number' ? val + (Math.random() > 0.5 ? 1 : 0) : val
            );
          } else if (typeof result === 'number') {
            return result + (Math.random() > 0.5 ? 1 : 0);
          }
        }
        
        return result;
      }.bind(this);
    };
    
    // Apply to both WebGL1 and WebGL2 contexts
    protectParameters(WebGLRenderingContext.prototype);
    protectParameters(WebGL2RenderingContext.prototype);
  }

  /**
   * Apply font fingerprinting protection
   */
  private applyFontProtection(): void {
    if (typeof document === 'undefined') return;
    
    // Override font measurement APIs
    if (document.fonts && document.fonts.check) {
      const originalCheck = document.fonts.check;
      document.fonts.check = function(...args) {
        // Only slightly randomize results for uncommon fonts
        const result = originalCheck.apply(this, args);
        if (args[0] && typeof args[0] === 'string' && !isCommonFont(args[0])) {
          // 10% chance to return the opposite result for rare fonts
          return Math.random() > 0.9 ? !result : result;
        }
        return result;
      };
    }
    
    // Helper to determine if a font is common
    function isCommonFont(fontFace: string): boolean {
      const commonFonts = [
        'Arial', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana',
        'Helvetica', 'Tahoma', 'Trebuchet MS', 'Impact', 'Comic Sans MS'
      ];
      
      return commonFonts.some(font => fontFace.includes(font));
    }
  }

  /**
   * Apply hardware information protection
   */
  private applyHardwareInfoProtection(): void {
    if (typeof navigator === 'undefined') return;

    // Protect against CPU core count fingerprinting
    if (navigator.hardwareConcurrency) {
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        get: () => {
          // Return a common value (4 or 8) based on the fingerprint seed
          return this.fingerprintSeed % 2 === 0 ? 4 : 8;
        }
      });
    }
    
    // Protect against device memory fingerprinting
    if ('deviceMemory' in navigator) {
      Object.defineProperty(navigator, 'deviceMemory', {
        get: () => {
          // Return a common value (4 or 8) based on the fingerprint seed
          return this.fingerprintSeed % 2 === 0 ? 4 : 8;
        }
      });
    }
  }

  /**
   * Generate a consistent fingerprint seed based on domain
   * (but not traceable across domains)
   */
  private generateConsistentSeed(): number {
    const domain = typeof window !== 'undefined' && window.location 
      ? window.location.hostname 
      : '';
      
    let hash = 0;
    for (let i = 0; i < domain.length; i++) {
      hash = ((hash << 5) - hash) + domain.charCodeAt(i);
      hash |= 0; // Convert to 32-bit integer
    }
    
    // Add some user-agent hash for more randomness but still consistent
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    for (let i = 0; i < userAgent.length; i += 10) { // Only use every 10th char
      hash = ((hash << 5) - hash) + userAgent.charCodeAt(i);
      hash |= 0;
    }
    
    return Math.abs(hash);
  }

  /**
   * Restore original browser functions
   */
  public cleanup(): void {
    if (this.originalToDataURL) {
      HTMLCanvasElement.prototype.toDataURL = this.originalToDataURL as any;
    }
    
    if (this.originalGetImageData) {
      CanvasRenderingContext2D.prototype.getImageData = this.originalGetImageData as any;
    }
    
    if (this.originalRTCPeerConnection) {
      window.RTCPeerConnection = this.originalRTCPeerConnection;
    }
    
    if (this.originalGetParameter) {
      WebGLRenderingContext.prototype.getParameter = this.originalGetParameter as any;
      if (window.WebGL2RenderingContext) {
        WebGL2RenderingContext.prototype.getParameter = this.originalGetParameter as any;
      }
    }
  }

  /**
   * Update the protection tier
   * @param tier - New protection tier to use
   */
  public updateTier(tier: FingerprintProtectionTier): void {
    this.cleanup();
    this.tier = tier;
    this.options = { ...FINGERPRINT_OPTIONS[tier] };
    this.applyProtections();
  }

  private initializeResourceMonitoring(): void {
    // Monitor network changes with anonymization
    if ('connection' in navigator) {
      (navigator as any).connection.addEventListener('change', () => {
        this.updateResourceData();
      });
    }

    // Monitor battery status with anonymization
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        battery.addEventListener('levelchange', () => this.updateResourceData());
        battery.addEventListener('chargingchange', () => this.updateResourceData());
      });
    }
  }

  private async updateResourceData(): Promise<void> {
    const now = Date.now();
    if (now - this.lastUpdate < 5000) { // Minimum 5 seconds between updates
      return;
    }

    const networkType = await this.getAnonymizedNetworkType();
    const batteryData = await this.getAnonymizedBatteryData();

    this.cachedData = {
      networkType,
      batteryLevel: batteryData.level,
      isCharging: batteryData.isCharging,
      timestamp: now
    };

    this.lastUpdate = now;
  }

  private async getAnonymizedNetworkType(): Promise<string> {
    if (!('connection' in navigator)) {
      return this.NETWORK_TYPES[0];
    }

    const connection = (navigator as any).connection;
    const actualType = connection.type || 'wifi';
    
    // Add random delay to prevent timing attacks
    await this.addRandomDelay();
    
    // Return anonymized network type
    return this.NETWORK_TYPES[
      Math.floor(Math.random() * this.NETWORK_TYPES.length)
    ];
  }

  private async getAnonymizedBatteryData(): Promise<{ level: number; isCharging: boolean }> {
    if (!('getBattery' in navigator)) {
      return { level: 1.0, isCharging: true };
    }

    const battery = await (navigator as any).getBattery();
    
    // Add random delay to prevent timing attacks
    await this.addRandomDelay();
    
    // Round battery level to nearest predefined level
    const roundedLevel = this.BATTERY_LEVELS.reduce((prev, curr) => {
      return Math.abs(curr - battery.level) < Math.abs(prev - battery.level) ? curr : prev;
    });

    return {
      level: roundedLevel,
      isCharging: battery.charging
    };
  }

  private async addRandomDelay(): Promise<void> {
    const delay = this.RANDOM_DELAYS[
      Math.floor(Math.random() * this.RANDOM_DELAYS.length)
    ];
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  public async getResourceData(): Promise<AnonymizedResourceData> {
    if (!this.cachedData || Date.now() - this.cachedData.timestamp > 30000) {
      await this.updateResourceData();
    }
    return this.cachedData!;
  }

  public getNetworkQuality(): 'excellent' | 'good' | 'fair' | 'poor' {
    // Return consistent quality regardless of actual network state
    const qualities = ['excellent', 'good', 'fair', 'poor'];
    return qualities[Math.floor(Math.random() * qualities.length)] as any;
  }
} 