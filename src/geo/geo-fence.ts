/**
 * @fileoverview Geographic Fencing Module
 * 
 * Security Controls:
 * - NIST 800-53 AC-20: Use of External Information Systems
 * - NIST 800-53 SC-7: Boundary Protection
 */

/**
 * @enum Region
 * @description Geographic regions with retention policies
 */
export enum Region {
  EU = 'EU',      // GDPR (30d)
  US = 'US',      // CCPA (90d)
  DEFAULT = 'DEFAULT' // 7d
}

/**
 * @class GeoFence
 * @description Implements geographic fencing for message retention
 */
export class GeoFence {
  private currentRegion: Region = Region.DEFAULT;

  constructor() {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject);
      });
      this.currentRegion = await this.determineRegion(position);
    } catch (error) {
      console.error('Geolocation failed:', error);
      this.currentRegion = Region.DEFAULT;
    }
  }

  /**
   * Determine region based on coordinates
   */
  private async determineRegion(position: GeolocationPosition): Promise<Region> {
    // EU boundaries
    const euBounds = {
      north: 71.0,
      south: 35.0,
      east: 40.0,
      west: -10.0
    };

    // US boundaries
    const usBounds = {
      north: 49.0,
      south: 24.0,
      east: -66.0,
      west: -125.0
    };

    const { latitude, longitude } = position.coords;

    if (
      latitude >= euBounds.south &&
      latitude <= euBounds.north &&
      longitude >= euBounds.west &&
      longitude <= euBounds.east
    ) {
      return Region.EU;
    }

    if (
      latitude >= usBounds.south &&
      latitude <= usBounds.north &&
      longitude >= usBounds.west &&
      longitude <= usBounds.east
    ) {
      return Region.US;
    }

    return Region.DEFAULT;
  }

  /**
   * Get current geographic region
   */
  async getCurrentRegion(): Promise<Region> {
    return this.currentRegion;
  }

  /**
   * Check if message should be retained in current region
   */
  async shouldRetainMessage(region: Region): Promise<boolean> {
    const currentRegion = await this.getCurrentRegion();
    return currentRegion === region;
  }
} 