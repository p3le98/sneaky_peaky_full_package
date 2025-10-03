import { NetworkStatus } from '../types/messaging';
import { TorService } from '../tor/tor-service';
import { MeshNetwork } from '../networks/mesh-network';

/**
 * Network monitoring interface for tracking connection status
 */
export interface NetworkMonitor {
  /**
   * Gets the current network status
   * @returns Promise resolving to network status
   */
  getNetworkStatus(): Promise<NetworkStatus>;
  
  /**
   * Starts monitoring network conditions
   */
  startMonitoring(): void;
  
  /**
   * Stops monitoring network conditions
   */
  stopMonitoring(): void;
  
  /**
   * Registers a callback for network status changes
   * @param callback Function to call when network status changes
   * @returns Function to unregister the callback
   */
  onNetworkStatusChange(callback: (status: NetworkStatus) => void): () => void;
}

export class NetworkMonitorImpl implements NetworkMonitor {
  private status: NetworkStatus = {
    isOnline: true,
    connectionType: 'unknown',
    latency: 100,
    bandwidth: 1000,
    torAvailable: false,
    meshAvailable: false
  };
  
  private listeners: ((status: NetworkStatus) => void)[] = [];
  private monitoringInterval: ReturnType<typeof setInterval> | null = null;
  private torService: TorService;
  private meshNetwork: MeshNetwork;
  
  constructor(torService: TorService, meshNetwork: MeshNetwork) {
    this.torService = torService;
    this.meshNetwork = meshNetwork;
    this.updateStatus();
  }
  
  /**
   * Gets the current network status
   */
  async getNetworkStatus(): Promise<NetworkStatus> {
    return { ...this.status };
  }
  
  /**
   * Starts continuous network monitoring
   */
  startMonitoring(): void {
    if (this.monitoringInterval) return;
    
    this.monitoringInterval = setInterval(() => {
      this.updateStatus();
    }, 30000); // Check every 30 seconds
  }
  
  /**
   * Stops network monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }
  
  /**
   * Register for network status change notifications
   */
  onNetworkStatusChange(callback: (status: NetworkStatus) => void): () => void {
    this.listeners.push(callback);
    
    // Return function to remove listener
    return () => {
      this.listeners = this.listeners.filter(listener => listener !== callback);
    };
  }
  
  /**
   * Update network status and notify listeners
   */
  private async updateStatus(): Promise<void> {
    const prevStatus = { ...this.status };
    
    // Check online status
    this.status.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    
    // Check connection type
    if (typeof navigator !== 'undefined' && 'connection' in navigator) {
      const connection = (navigator as any).connection;
      if (connection && connection.type) {
        this.status.connectionType = connection.type;
      }
    }
    
    // Measure latency
    this.status.latency = await this.measureLatency();
    
    // Measure bandwidth
    this.status.bandwidth = await this.estimateBandwidth();
    
    // Check Tor availability
    this.status.torAvailable = await this.checkTorAvailability();
    
    // Check mesh network availability
    this.status.meshAvailable = await this.checkMeshAvailability();
    
    // Notify listeners if status changed
    if (JSON.stringify(prevStatus) !== JSON.stringify(this.status)) {
      this.notifyListeners();
    }
  }
  
  /**
   * Simplified latency measurement
   */
  private async measureLatency(): Promise<number> {
    const startTime = performance.now();
    try {
      const response = await fetch('/ping', { method: 'HEAD' });
      if (!response.ok) throw new Error('Ping failed');
      return Math.round(performance.now() - startTime);
    } catch {
      return 1000; // Default high latency on failure
    }
  }
  
  /**
   * Simplified bandwidth estimation
   */
  private async estimateBandwidth(): Promise<number> {
    const testSize = 1024 * 1024; // 1MB test file
    const startTime = performance.now();
    
    try {
      const response = await fetch('/bandwidth-test', {
        method: 'GET',
        headers: { 'Accept': 'application/octet-stream' }
      });
      
      if (!response.ok) throw new Error('Bandwidth test failed');
      
      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');
      
      let bytesRead = 0;
      while (bytesRead < testSize) {
        const { done, value } = await reader.read();
        if (done) break;
        bytesRead += value.length;
      }
      
      const duration = (performance.now() - startTime) / 1000; // Convert to seconds
      return Math.round((bytesRead * 8) / duration); // Convert to bits per second
    } catch {
      return 1000; // Default low bandwidth on failure
    }
  }
  
  /**
   * Check if Tor is available
   */
  private async checkTorAvailability(): Promise<boolean> {
    try {
      const status = await this.torService.getStatus();
      return status.isAvailable;
    } catch {
      return false;
    }
  }
  
  /**
   * Check if mesh network is available
   */
  private async checkMeshAvailability(): Promise<boolean> {
    try {
      const status = await this.meshNetwork.getStatus();
      return status.connectedPeers > 0;
    } catch {
      return false;
    }
  }
  
  /**
   * Notify all listeners of status change
   */
  private notifyListeners(): void {
    const status = { ...this.status };
    this.listeners.forEach(listener => {
      try {
        listener(status);
      } catch (error) {
        console.error('Error in network status listener:', error);
      }
    });
  }
} 