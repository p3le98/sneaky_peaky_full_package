export class NetworkMonitor {
  private transferStats: {
    bytesTransferred: number;
    requestsMade: number;
    startTime: number;
  };

  constructor() {
    this.transferStats = {
      bytesTransferred: 0,
      requestsMade: 0,
      startTime: Date.now()
    };
  }

  async measureConnectionBandwidth() {
    // Simulate bandwidth measurement
    const downloadSpeed = this.simulateDownloadSpeed();
    const uploadSpeed = this.simulateUploadSpeed();

    return {
      downloadSpeed, // in Kbps
      uploadSpeed,   // in Kbps
      timestamp: Date.now()
    };
  }

  async measureDataTransferEfficiency() {
    const now = Date.now();
    const timeElapsed = (now - this.transferStats.startTime) / 1000; // in seconds
    const requestsPerMinute = (this.transferStats.requestsMade / timeElapsed) * 60;
    const bytesPerRequest = this.transferStats.bytesTransferred / this.transferStats.requestsMade;

    return {
      bytesPerRequest,
      requestsPerMinute,
      totalBytesTransferred: this.transferStats.bytesTransferred,
      totalRequests: this.transferStats.requestsMade,
      timestamp: now
    };
  }

  async measureRequestLatency() {
    const latencies = [];
    const numSamples = 10;

    for (let i = 0; i < numSamples; i++) {
      const latency = await this.simulateRequestLatency();
      latencies.push(latency);
    }

    const averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const maxLatency = Math.max(...latencies);
    const minLatency = Math.min(...latencies);

    return {
      averageLatency,
      maxLatency,
      minLatency,
      samples: latencies,
      timestamp: Date.now()
    };
  }

  async measureConnectionStability() {
    const stabilityMetrics = {
      packetLoss: this.simulatePacketLoss(),
      jitter: this.simulateJitter(),
      connectionDrops: this.simulateConnectionDrops()
    };

    return {
      ...stabilityMetrics,
      timestamp: Date.now()
    };
  }

  private simulateDownloadSpeed(): number {
    // Simulate download speed between 1-10 Mbps
    return 1000 + Math.random() * 9000;
  }

  private simulateUploadSpeed(): number {
    // Simulate upload speed between 500-5000 Kbps
    return 500 + Math.random() * 4500;
  }

  private async simulateRequestLatency(): Promise<number> {
    // Simulate network latency between 50-500ms
    const latency = 50 + Math.random() * 450;
    await new Promise(resolve => setTimeout(resolve, latency));
    return latency;
  }

  private simulatePacketLoss(): number {
    // Simulate packet loss between 0-1%
    return Math.random() * 0.01;
  }

  private simulateJitter(): number {
    // Simulate jitter between 0-50ms
    return Math.random() * 50;
  }

  private simulateConnectionDrops(): number {
    // Simulate connection drops (0-2 per hour)
    return Math.floor(Math.random() * 3);
  }

  // Method to record actual data transfer
  recordTransfer(bytes: number) {
    this.transferStats.bytesTransferred += bytes;
    this.transferStats.requestsMade += 1;
  }
} 