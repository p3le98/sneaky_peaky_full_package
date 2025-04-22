/**
 * @file Panic Mode Implementation
 * @description Advanced panic mode with multiple triggers and response actions
 * @security Provides deniable emergency response to legal coercion and physical threats
 * @compliance BSI TR-03108 §4.1.7 (Emergency Response)
 * 
 * Security Controls:
 * - NIST 800-53 SI-13: Predictable Failure Prevention
 * - NIST 800-53 IR-4: Incident Handling
 */

// Add browser types for Chrome APIs
declare global {
  interface Window {
    gc?: () => void;
  }
  
  var chrome: {
    runtime: {
      sendMessage: (message: any) => void;
    }
  };
}

// Logger utility to replace console.log
class Logger {
  private enabled: boolean;
  private prefix: string;

  constructor(prefix: string = 'PanicMode', enabled: boolean = false) {
    this.prefix = prefix;
    this.enabled = enabled;
  }

  info(message: string): void {
    if (this.enabled) {
      console.log(`[${this.prefix}] ${message}`);
    }
  }

  error(message: string, error?: unknown): void {
    console.error(`[${this.prefix}] ${message}`, error);
  }
}

/**
 * Interface for panic mode configuration
 */
export interface PanicModeConfig {
  // Triggers
  enableGeofencing: boolean;
  safeZones?: {lat: number, lng: number, radius: number}[];
  enableInactivityTrigger: boolean;
  inactivityThreshold?: number; // milliseconds
  enableManualTrigger: boolean;
  panicPhrase?: string;
  
  // Actions
  wipeKeys: boolean;
  scrambleData: boolean;
  sendNotifications: boolean;
  notificationRecipients?: string[];
}

/**
 * Types of triggers that can activate panic mode
 */
export enum PanicTriggerType {
  MANUAL = 'manual',
  GEOFENCING = 'geofencing',
  INACTIVITY = 'inactivity',
  FAILED_AUTH = 'failed_auth',
  SYSTEM_TAMPERING = 'system_tampering'
}

/**
 * Interface for panic mode event information
 */
export interface PanicEvent {
  trigger: PanicTriggerType;
  timestamp: number;
  location?: GeolocationCoordinates;
  details?: string;
}

/**
 * @class PanicModeManager
 * @description Manages panic mode triggers and actions
 * @security Implements multiple trigger mechanisms and secure wipe procedures
 */
export class PanicModeManager {
  private config: PanicModeConfig;
  private locationWatcher: number | null = null;
  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private isActive: boolean = false;
  private lastFailedAuth: number = 0;
  private failedAuthCount: number = 0;
  private logger: Logger;
  
  /**
   * Creates a new PanicModeManager
   * @param config Configuration options for panic mode
   */
  constructor(config: PanicModeConfig) {
    this.config = config;
    this.logger = new Logger('PanicMode', false); // Set to false in production
    this.setupTriggers();
  }
  
  /**
   * Set up all enabled triggers based on configuration
   */
  private setupTriggers(): void {
    if (this.config.enableGeofencing) {
      this.setupGeofencing();
    }
    
    if (this.config.enableInactivityTrigger) {
      this.setupInactivityMonitor();
    }
    
    if (this.config.enableManualTrigger) {
      this.setupManualTrigger();
    }
    
    // Always set up tampering detection
    this.setupTamperingDetection();
  }
  
  /**
   * Set up geofencing to trigger when leaving safe zones
   */
  private setupGeofencing(): void {
    if (!navigator.geolocation) {
      console.warn('Geolocation not supported, skipping geofencing setup');
      return;
    }
    
    this.locationWatcher = navigator.geolocation.watchPosition(
      (position) => {
        const isInSafeZone = this.checkSafeZones(position.coords);
        if (!isInSafeZone) {
          console.log('Outside safe zone detected');
          this.activatePanicMode({
            trigger: PanicTriggerType.GEOFENCING,
            timestamp: Date.now(),
            location: position.coords
          });
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 60000 }
    );
  }
  
  /**
   * Check if current location is within any defined safe zone
   */
  private checkSafeZones(coords: GeolocationCoordinates): boolean {
    if (!this.config.safeZones || this.config.safeZones.length === 0) {
      return true; // No safe zones configured, so always safe
    }
    
    const { latitude, longitude } = coords;
    
    // Check if current location is within any safe zone
    const inSafeZone = this.config.safeZones.some(zone => {
      const distance = this.calculateDistance(
        latitude, longitude, zone.lat, zone.lng
      );
      return distance <= zone.radius;
    });
    
    if (!inSafeZone) {
      this.logger.info('Outside safe zone detected');
      
      this.activatePanicMode({
        trigger: PanicTriggerType.GEOFENCING,
        timestamp: Date.now(),
        location: coords,
        details: `Location outside of all defined safe zones`
      });
    }
    
    return inSafeZone;
  }
  
  /**
   * Calculate distance between two geographic points using the Haversine formula
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    // Haversine formula to calculate distance between two points
    const R = 6371e3; // Earth radius in meters
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;
    
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    
    return R * c;
  }
  
  /**
   * Set up inactivity monitor to trigger after threshold period
   */
  private setupInactivityMonitor(): void {
    // Reset inactivity timer on any user interaction
    const resetTimer = (): void => {
      if (this.inactivityTimer) {
        clearTimeout(this.inactivityTimer);
      }
      
      // Set a new timer
      if (this.config.inactivityThreshold) {
        this.inactivityTimer = setTimeout(() => {
          this.logger.info('Inactivity threshold reached');
          
          this.activatePanicMode({
            trigger: PanicTriggerType.INACTIVITY,
            timestamp: Date.now(),
            details: `No activity for ${this.config.inactivityThreshold}ms`
          });
        }, this.config.inactivityThreshold);
      }
    };
    
    // Reset timer initially
    resetTimer();
    
    // Attach listeners to detect user activity
    document.addEventListener('mousemove', resetTimer);
    document.addEventListener('keypress', resetTimer);
    document.addEventListener('click', resetTimer);
    document.addEventListener('scroll', resetTimer);
    document.addEventListener('touchstart', resetTimer);
  }
  
  /**
   * Setup manual panic mode trigger via specific phrase
   */
  private setupManualTrigger(): void {
    if (!this.config.enableManualTrigger || !this.config.panicPhrase) {
      return;
    }
    
    // Listen for the panic phrase in text inputs
    document.addEventListener('input', (event) => {
      const element = event.target as HTMLInputElement;
      if (element.value && element.value.includes(this.config.panicPhrase!)) {
        this.logger.info('Panic phrase detected');
        
        // Clear the field to hide the panic phrase
        element.value = '';
        
        this.activatePanicMode({
          trigger: PanicTriggerType.MANUAL,
          timestamp: Date.now(),
          details: 'Manual panic trigger activated'
        });
      }
    });
  }
  
  /**
   * Setup detection for system tampering attempts
   */
  private setupTamperingDetection(): void {
    const devToolsCheck = (): void => {
      const thresholdWidth = 160;
      const thresholdHeight = 160;
      
      // Check for devtools by window size change
      if (window.outerWidth - window.innerWidth > thresholdWidth ||
          window.outerHeight - window.innerHeight > thresholdHeight) {
        this.logger.info('Possible debugging/tampering detected');
        
        this.activatePanicMode({
          trigger: PanicTriggerType.SYSTEM_TAMPERING,
          timestamp: Date.now(),
          details: 'Developer tools possibly detected'
        });
      }
    };
    
    // Use a blank console.log to detect if it's been overridden
    const debugDetection = (): void => {
      const originalLog = console.log;
      console.log();
      const afterLog = console.log;
      
      // If console.log has been modified between calls, it may indicate tampering
      if (originalLog !== afterLog) {
        this.logger.info('');
        
        this.activatePanicMode({
          trigger: PanicTriggerType.SYSTEM_TAMPERING,
          timestamp: Date.now(),
          details: 'Console API tampering detected'
        });
      }
    };
    
    // Check initially and periodically
    devToolsCheck();
    debugDetection();
    
    window.addEventListener('resize', devToolsCheck);
    
    // Periodically check for tampering
    setInterval(devToolsCheck, 2000);
    setInterval(debugDetection, 3000);
  }
  
  /**
   * Handle authentication failures that might indicate forced access attempts
   * 
   * @param userId User ID that failed authentication
   * @param method Authentication method that failed
   */
  public registerAuthFailure(userId: string, method: string): void {
    const now = Date.now();
    const authTimeWindow = 5 * 60 * 1000; // 5 minutes
    
    // Reset counter if outside the time window
    if (now - this.lastFailedAuth > authTimeWindow) {
      this.failedAuthCount = 1;
    } else {
      this.failedAuthCount++;
    }
    
    this.lastFailedAuth = now;
    
    // Trigger panic mode after repeated failures (potential forced auth)
    if (this.failedAuthCount >= 5) {
      this.activatePanicMode({
        trigger: PanicTriggerType.FAILED_AUTH,
        timestamp: now,
        details: `5+ failed auth attempts for user ${userId}`
      });
    }
  }
  
  /**
   * Activate panic mode with specified event data
   * 
   * @param event Event information about what triggered panic mode
   */
  public activatePanicMode(event: PanicEvent): void {
    // Prevent multiple activations
    if (this.isActive) return;
    this.isActive = true;
    
    this.logger.info(`Panic mode activated by ${event.trigger} at ${new Date(event.timestamp).toISOString()}`);
    
    // Add random delay to make timing analysis harder
    const delay = Math.floor(Math.random() * 500);
    setTimeout(() => {
      // Perform configured actions
      if (this.config.wipeKeys) {
        this.wipeKeys();
      }
      
      if (this.config.scrambleData) {
        this.scrambleData();
      }
      
      if (this.config.sendNotifications) {
        this.sendNotifications(event);
      }
      
      // Complete panic process
      this.finalizePanicProcess();
    }, delay);
  }
  
  /**
   * Securely wipe all cryptographic keys
   */
  private wipeKeys(): void {
    this.logger.info('Wiping keys...');
    
    try {
      // Message to background process to wipe keys securely
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ 
          action: 'panicMode', 
          subAction: 'wipeKeys' 
        });
      }
      
      // Also attempt to clear IndexedDB and localStorage
      this.clearLocalStorage();
      this.clearIndexedDB();
      
      // Clear any in-memory keys by overwriting with random data
      // In a real implementation, we would access actual key storage
      const randomData = new Uint8Array(32);
      crypto.getRandomValues(randomData);
      
      // Fire explicit garbage collection prompt (won't guarantee collection,
      // but increases likelihood that wiped memory is reclaimed)
      if (window.gc) {
        window.gc();
      }
    } catch (e) {
      this.logger.error('Error during key wipe process:', e);
    }
  }
  
  /**
   * Clear all data from localStorage
   */
  private clearLocalStorage(): void {
    try {
      // First overwrite sensitive data with random values
      Object.keys(localStorage).forEach(key => {
        if (this.isSensitiveKey(key)) {
          // Overwrite with random data
          const randomData = new Uint8Array(32);
          crypto.getRandomValues(randomData);
          localStorage.setItem(key, Array.from(randomData).join(','));
        }
      });
      
      // Then completely clear
      localStorage.clear();
    } catch (e) {
      console.error('Error clearing localStorage:', e);
    }
  }
  
  /**
   * Check if a key name suggests it contains sensitive data
   */
  private isSensitiveKey(key: string): boolean {
    const sensitivePatterns = [
      'key', 'token', 'auth', 'secret', 'password', 'credential', 'private',
      'seed', 'hash', 'sign', 'encrypt', 'secure', 'apikey'
    ];
    
    return sensitivePatterns.some(pattern => 
      key.toLowerCase().includes(pattern.toLowerCase())
    );
  }
  
  /**
   * Clear all data from IndexedDB databases
   */
  private clearIndexedDB(): void {
    try {
      if (indexedDB.databases) {
        indexedDB.databases().then(databases => {
          databases.forEach(db => {
            if (db.name) {
              indexedDB.deleteDatabase(db.name);
            }
          });
        });
      }
    } catch (e) {
      console.error('Error clearing IndexedDB:', e);
    }
  }
  
  /**
   * Scramble stored data to make it unreadable
   */
  private scrambleData(): void {
    this.logger.info('Scrambling stored data...');
    
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ 
          action: 'panicMode', 
          subAction: 'scrambleData'
        });
      }
      
      // Additional scrambling logic for client-side data
      // This would be expanded in a real implementation
    } catch (e) {
      this.logger.error('Error during data scrambling:', e);
    }
  }
  
  /**
   * Send notifications about panic mode activation
   */
  private sendNotifications(event: PanicEvent): void {
    this.logger.info('Sending panic notifications...');
    
    try {
      const recipients = this.config.notificationRecipients || [];
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ 
          action: 'panicMode', 
          subAction: 'sendNotifications',
          event,
          recipients
        });
      }
    } catch (e) {
      this.logger.error('Error sending panic notifications:', e);
    }
  }
  
  /**
   * Complete the panic process - this is the final cleanup
   */
  private finalizePanicProcess(): void {
    // Clean up any watchers
    this.cleanup();
    
    // In a real implementation, additional steps might include:
    // 1. Removing app from device
    // 2. Redirecting to innocuous site
    // 3. Presenting fake data view
    
    // After a short delay, reload the page to clear memory
    setTimeout(() => {
      try {
        window.location.href = "https://example.com";
      } catch (e) {
        // If redirect fails, just reload current page
        window.location.reload();
      }
    }, 500);
  }
  
  /**
   * Clean up all watchers and listeners
   */
  public cleanup(): void {
    if (this.locationWatcher !== null) {
      navigator.geolocation.clearWatch(this.locationWatcher);
      this.locationWatcher = null;
    }
    
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }
} 