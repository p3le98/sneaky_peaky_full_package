/**
 * @fileoverview Web Worker Manager
 * 
 * Security Controls:
 * - NIST 800-53 SC-39: Process Isolation
 */

interface WorkerMessage {
  type: string;
  data: any;
}

export class WebWorker {
  private worker: Worker;
  private messageHandlers: Map<string, (data: any) => void | Promise<any>>;

  constructor() {
    this.messageHandlers = new Map();
    this.initializeWorker();
  }

  private initializeWorker(): void {
    const workerCode = `
      self.onmessage = async (e) => {
        const { type, data } = e.data;
        let result;
        
        switch (type) {
          case 'proofOfWork':
            result = await proofOfWork(data);
            break;
          default:
            result = { error: 'Unknown message type' };
        }
        
        self.postMessage({ type, result });
      };

      async function proofOfWork({ message, difficulty, timeout, maxAttempts }) {
        const startTime = Date.now();
        let nonce = 0;
        
        while (Date.now() - startTime < timeout && nonce < maxAttempts) {
          const hash = await crypto.subtle.digest('SHA-256', 
            new Uint8Array([...message, ...new Uint8Array(4).fill(nonce)]));
          
          const hashArray = new Uint8Array(hash);
          let leadingZeros = 0;
          
          for (let i = 0; i < hashArray.length; i++) {
            if (hashArray[i] === 0) {
              leadingZeros += 8;
            } else {
              leadingZeros += Math.clz32(hashArray[i]);
              break;
            }
          }
          
          if (leadingZeros >= difficulty) {
            return { success: true, nonce };
          }
          
          nonce++;
        }
        
        return { success: false };
      }
    `;

    const blob = new Blob([workerCode], { type: 'application/javascript' });
    this.worker = new Worker(URL.createObjectURL(blob));
    
    this.worker.onmessage = (e) => {
      const { type, result } = e.data;
      const handler = this.messageHandlers.get(type);
      if (handler) {
        handler(result);
      }
    };
  }

  public async execute(type: string, data: any): Promise<any> {
    return new Promise((resolve) => {
      this.messageHandlers.set(type, (result) => {
        this.messageHandlers.delete(type);
        resolve(result);
      });
      
      this.worker.postMessage({ type, data });
    });
  }

  public terminate(): void {
    this.worker.terminate();
  }
} 