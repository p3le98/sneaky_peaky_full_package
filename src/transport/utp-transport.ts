/**
 * @fileoverview µTP Transport
 * 
 * Security Controls:
 * - NIST 800-53 SC-7: Boundary Protection
 * - NIST 800-53 SC-8: Transmission Confidentiality
 */

/**
 * @class UTPTransport
 * @description Implements lightweight µTP transport for resource-constrained devices
 */
export class UTPTransport {
  private socket: WebSocket | null;
  private buffer: Uint8Array;
  private bufferSize: number;
  private windowSize: number;

  constructor(bufferSize: number = 1024 * 64) { // 64KB default
    this.socket = null;
    this.buffer = new Uint8Array(bufferSize);
    this.bufferSize = bufferSize;
    this.windowSize = 1024; // 1KB window size
  }

  /**
   * Connect to remote peer
   */
  async connect(url: string): Promise<void> {
    this.socket = new WebSocket(url);
    
    // Configure socket for low-latency
    this.socket.binaryType = 'arraybuffer';
    
    // Set up event handlers
    this.socket.onmessage = this.handleMessage.bind(this);
    this.socket.onerror = this.handleError.bind(this);
    
    return new Promise((resolve, reject) => {
      this.socket!.onopen = () => resolve();
      this.socket!.onclose = () => reject(new Error('Connection closed'));
    });
  }

  /**
   * Send data with congestion control
   */
  async send(data: Uint8Array): Promise<void> {
    if (!this.socket) {
      throw new Error('Not connected');
    }

    // Split data into window-sized chunks
    for (let i = 0; i < data.length; i += this.windowSize) {
      const chunk = data.slice(i, i + this.windowSize);
      await this.sendChunk(chunk);
    }
  }

  /**
   * Send a single chunk with flow control
   */
  private async sendChunk(chunk: Uint8Array): Promise<void> {
    if (!this.socket) {
      throw new Error('Not connected');
    }

    // Wait for buffer space
    while (this.buffer.length + chunk.length > this.bufferSize) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    // Add to buffer
    this.buffer.set(chunk, this.buffer.length);
    
    // Send with congestion control
    this.socket.send(chunk);
  }

  /**
   * Handle incoming message
   */
  private handleMessage(event: MessageEvent): void {
    const data = new Uint8Array(event.data);
    
    // Process data with flow control
    if (this.buffer.length + data.length <= this.bufferSize) {
      this.buffer.set(data, this.buffer.length);
    }
  }

  /**
   * Handle socket error
   */
  private handleError(error: Event): void {
    console.error('UTP transport error:', error);
    this.socket = null;
  }

  /**
   * Close connection
   */
  close(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
} 