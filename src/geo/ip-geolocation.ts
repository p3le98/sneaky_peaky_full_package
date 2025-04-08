/**
 * @fileoverview IP Geolocation Service
 * 
 * Security Controls:
 * - NIST 800-53 AC-20: Use of External Information Systems
 * - NIST 800-53 SC-7: Boundary Protection
 */

/**
 * @interface GeolocationResult
 * @description IP geolocation result
 */
interface GeolocationResult {
  country: string;
  region: string;
  city: string;
  latitude: number;
  longitude: number;
  timestamp: number;
}

/**
 * @class IPGeolocation
 * @description Implements IP geolocation with fallback chains
 */
export class IPGeolocation {
  private readonly API_ENDPOINTS = [
    'https://ipapi.co/json',
    'https://ipinfo.io/json',
    'https://api.ipgeolocation.io/ipgeo'
  ];
  
  private readonly API_KEYS: Map<string, string>;
  private cache: Map<string, GeolocationResult>;
  private cacheTTL: number;

  constructor(apiKeys: Map<string, string>, cacheTTL: number = 3600000) {
    this.API_KEYS = apiKeys;
    this.cache = new Map();
    this.cacheTTL = cacheTTL;
  }

  /**
   * Get geolocation for IP address
   */
  async getLocation(ip: string): Promise<GeolocationResult> {
    // Check cache first
    const cached = this.cache.get(ip);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached;
    }

    // Try each endpoint in sequence
    for (const endpoint of this.API_ENDPOINTS) {
      try {
        const result = await this.queryEndpoint(endpoint, ip);
        if (result) {
          // Cache result
          const cachedResult: GeolocationResult = {
            ...result,
            timestamp: Date.now()
          };
          this.cache.set(ip, cachedResult);
          return cachedResult;
        }
      } catch (error) {
        console.warn(`Geolocation endpoint ${endpoint} failed:`, error);
        continue;
      }
    }

    throw new Error('All geolocation endpoints failed');
  }

  /**
   * Query geolocation endpoint
   */
  private async queryEndpoint(
    endpoint: string,
    ip: string
  ): Promise<GeolocationResult | null> {
    const url = new URL(endpoint);
    const apiKey = this.API_KEYS.get(url.hostname);
    
    if (apiKey) {
      url.searchParams.set('apiKey', apiKey);
    }
    
    url.searchParams.set('ip', ip);

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }

    const data = await response.json();
    return this.normalizeResult(data);
  }

  /**
   * Normalize geolocation result
   */
  private normalizeResult(data: any): GeolocationResult {
    // Different APIs return different field names
    return {
      country: data.country || data.country_code || data.countryCode,
      region: data.region || data.region_name || data.state,
      city: data.city,
      latitude: parseFloat(data.latitude),
      longitude: parseFloat(data.longitude),
      timestamp: Date.now()
    };
  }

  /**
   * Clear geolocation cache
   */
  clearCache(): void {
    this.cache.clear();
  }
} 