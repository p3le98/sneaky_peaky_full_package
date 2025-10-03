/**
 * @file ephemeral-debug.ts
 * @description Implements ephemeral debugging capabilities
 * 
 * This provides debugging capabilities that are ephemeral and do not persist
 * across sessions or leak information that could compromise privacy.
 */

/**
 * Debug event
 */
export interface DebugEvent {
  timestamp: number;
  category: string;
  action: string;
  metadata?: Record<string, any>;
}

/**
 * Ephemeral debugger that provides temporary visibility without compromising privacy
 */
export class EphemeralDebugger {
  private isActive = false;
  private expirationTimer: NodeJS.Timeout | null = null;
  private volatileData: Map<symbol, any> = new Map();
  private readonly debugKey = Symbol('debug');
  private maxEvents: number = 1000;
  
  /**
   * Enable debugging for a specific duration
   * 
   * @param durationSeconds Duration in seconds before debug data is automatically destroyed
   * @returns Symbol key that can be used to access debug data
   */
  enableDebugging(durationSeconds: number = 60): symbol {
    this.isActive = true;
    
    // Ensure cleanup of previous timer
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
    }
    
    // Auto-expire debugging session
    this.expirationTimer = setTimeout(() => {
      this.destroyAllData();
    }, durationSeconds * 1000);
    
    // Initialize or clear events array
    this.volatileData.set(this.debugKey, []);
    
    console.log(`Debug mode enabled for ${durationSeconds} seconds`);
    return this.debugKey;
  }
  
  /**
   * Record a debug event
   * No persistent storage, only in-memory volatile storage
   * 
   * @param category Event category
   * @param action Event action
   * @param metadata Additional metadata
   */
  recordEvent(category: string, action: string, metadata?: Record<string, any>): void {
    if (!this.isActive) return;
    
    const events = this.volatileData.get(this.debugKey) || [];
    
    // Add event with timestamp
    events.push({
      timestamp: Date.now(),
      category,
      action,
      metadata
    });
    
    // Limit number of events to prevent memory issues
    if (events.length > this.maxEvents) {
      events.shift(); // Remove oldest event
    }
    
    this.volatileData.set(this.debugKey, events);
  }
  
  /**
   * Get debug events (only available during debug session)
   */
  getEvents(): DebugEvent[] {
    return this.isActive ? (this.volatileData.get(this.debugKey) || []) : [];
  }
  
  /**
   * Get statistics about events without returning raw data
   */
  getEventStatistics(): {
    totalEvents: number;
    categoryCounts: Record<string, number>;
    oldestEventTime: number;
    newestEventTime: number;
  } {
    const events = this.getEvents();
    
    if (events.length === 0) {
      return {
        totalEvents: 0,
        categoryCounts: {},
        oldestEventTime: 0,
        newestEventTime: 0
      };
    }
    
    // Calculate category counts
    const categoryCounts: Record<string, number> = {};
    events.forEach(event => {
      categoryCounts[event.category] = (categoryCounts[event.category] || 0) + 1;
    });
    
    // Find oldest and newest events
    const timestamps = events.map(e => e.timestamp);
    
    return {
      totalEvents: events.length,
      categoryCounts,
      oldestEventTime: Math.min(...timestamps),
      newestEventTime: Math.max(...timestamps)
    };
  }
  
  /**
   * Destroy all debug data
   */
  destroyAllData(): void {
    this.volatileData.clear();
    this.isActive = false;
    
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
      this.expirationTimer = null;
    }
    
    console.log('Debug data destroyed');
  }
  
  /**
   * Check if debugging is active
   */
  isDebuggingActive(): boolean {
    return this.isActive;
  }
  
  /**
   * Set maximum number of events to store
   */
  setMaxEvents(max: number): void {
    this.maxEvents = max;
  }
}

/**
 * Create debug session with automatic cleanup
 * 
 * @param callback Function to execute during debug session
 * @param durationSeconds Maximum debug session duration
 */
export async function withDebugSession<T>(
  callback: (debugInstance: EphemeralDebugger) => Promise<T>, 
  durationSeconds: number = 60
): Promise<T> {
  const debugInstance = new EphemeralDebugger();
  try {
    debugInstance.enableDebugging(durationSeconds);
    return await callback(debugInstance);
  } finally {
    debugInstance.destroyAllData();
  }
} 