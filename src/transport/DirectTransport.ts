export class DirectTransport {
  private connected: boolean = false;
  private messageQueue: Map<string, string[]> = new Map();

  async connect(): Promise<boolean> {
    this.connected = true;
    return true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async send(message: string, destination: string): Promise<boolean> {
    if (!this.connected) {
      throw new Error('Not connected');
    }

    if (!this.messageQueue.has(destination)) {
      this.messageQueue.set(destination, []);
    }
    this.messageQueue.get(destination)?.push(message);
    return true;
  }

  async receive(destination: string): Promise<string> {
    if (!this.connected) {
      throw new Error('Not connected');
    }

    const queue = this.messageQueue.get(destination);
    if (!queue || queue.length === 0) {
      throw new Error('No messages available');
    }

    return queue.shift() || '';
  }

  async cleanup(): Promise<void> {
    this.connected = false;
    this.messageQueue.clear();
  }

  isConnected(): boolean {
    return this.connected;
  }
} 