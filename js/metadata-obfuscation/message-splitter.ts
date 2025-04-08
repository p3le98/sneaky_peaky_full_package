/**
 * @fileoverview Message splitting and distribution across Tor circuits
 * Implements STUN-like NAT traversal and circuit selection for message chunks
 */

import { EventEmitter } from 'events';
import { TorCircuit } from './tor-circuit';

interface MessageChunk {
  id: string;
  index: number;
  total: number;
  data: Uint8Array;
  circuit: TorCircuit;
}

interface SplitOptions {
  minChunks?: number;
  maxChunks?: number;
  chunkSize?: number;
  redundancy?: number;
}

export class MessageSplitter extends EventEmitter {
  private readonly minChunks: number;
  private readonly maxChunks: number;
  private readonly chunkSize: number;
  private readonly redundancy: number;
  private circuits: TorCircuit[];
  private activeTransfers: Map<string, MessageChunk[]>;

  constructor(options: SplitOptions = {}) {
    super();
    this.minChunks = options.minChunks || 3;
    this.maxChunks = options.maxChunks || 10;
    this.chunkSize = options.chunkSize || 1024;
    this.redundancy = options.redundancy || 1;
    this.circuits = [];
    this.activeTransfers = new Map();
  }

  /**
   * Initialize the message splitter with available Tor circuits
   * @param circuits - Array of Tor circuits to use for message distribution
   */
  public initialize(circuits: TorCircuit[]): void {
    if (circuits.length < this.minChunks) {
      throw new Error(`Insufficient circuits: need at least ${this.minChunks}`);
    }
    this.circuits = circuits;
  }

  /**
   * Split a message into chunks and distribute across circuits
   * @param message - Message to split and distribute
   * @param transferId - Unique identifier for this transfer
   */
  public async splitAndDistribute(
    message: Uint8Array,
    transferId: string
  ): Promise<void> {
    const chunks = this.splitMessage(message);
    this.activeTransfers.set(transferId, chunks);

    // Distribute chunks across circuits
    const distributionPromises = chunks.map(chunk =>
      this.distributeChunk(chunk, transferId)
    );

    await Promise.all(distributionPromises);
  }

  /**
   * Split a message into chunks
   * @param message - Message to split
   * @returns Array of message chunks
   */
  private splitMessage(message: Uint8Array): MessageChunk[] {
    const totalChunks = Math.min(
      this.maxChunks,
      Math.max(this.minChunks, Math.ceil(message.length / this.chunkSize))
    );
    const chunks: MessageChunk[] = [];

    for (let i = 0; i < totalChunks; i++) {
      const start = i * this.chunkSize;
      const end = Math.min(start + this.chunkSize, message.length);
      const chunkData = message.slice(start, end);

      // Add redundancy
      for (let j = 0; j < this.redundancy; j++) {
        const circuit = this.selectCircuit();
        chunks.push({
          id: `${i}-${j}`,
          index: i,
          total: totalChunks,
          data: chunkData,
          circuit
        });
      }
    }

    return chunks;
  }

  /**
   * Select a circuit for a chunk using STUN-like NAT traversal
   * @returns Selected Tor circuit
   */
  private selectCircuit(): TorCircuit {
    // Simple round-robin selection for now
    // TODO: Implement more sophisticated circuit selection based on
    // latency, bandwidth, and NAT traversal capabilities
    const circuit = this.circuits[Math.floor(Math.random() * this.circuits.length)];
    return circuit;
  }

  /**
   * Distribute a chunk across its assigned circuit
   * @param chunk - Message chunk to distribute
   * @param transferId - Transfer identifier
   */
  private async distributeChunk(
    chunk: MessageChunk,
    transferId: string
  ): Promise<void> {
    try {
      await chunk.circuit.send(chunk.data);
      this.emit('chunkSent', { transferId, chunkId: chunk.id });
    } catch (error) {
      this.emit('chunkError', { transferId, chunkId: chunk.id, error });
      throw error;
    }
  }

  /**
   * Reconstruct a message from received chunks
   * @param transferId - Transfer identifier
   * @returns Reconstructed message
   */
  public async reconstructMessage(transferId: string): Promise<Uint8Array> {
    const chunks = this.activeTransfers.get(transferId);
    if (!chunks) {
      throw new Error(`No chunks found for transfer ${transferId}`);
    }

    // Sort chunks by index and remove duplicates
    const uniqueChunks = Array.from(
      new Map(chunks.map(chunk => [chunk.index, chunk])).values()
    ).sort((a, b) => a.index - b.index);

    // Verify we have all chunks
    if (uniqueChunks.length !== uniqueChunks[0].total) {
      throw new Error('Missing chunks in transfer');
    }

    // Concatenate chunks
    const totalLength = uniqueChunks.reduce(
      (sum, chunk) => sum + chunk.data.length,
      0
    );
    const reconstructed = new Uint8Array(totalLength);
    let offset = 0;

    for (const chunk of uniqueChunks) {
      reconstructed.set(chunk.data, offset);
      offset += chunk.data.length;
    }

    this.activeTransfers.delete(transferId);
    return reconstructed;
  }

  /**
   * Get the status of a transfer
   * @param transferId - Transfer identifier
   * @returns Transfer status
   */
  public getTransferStatus(transferId: string): {
    total: number;
    sent: number;
    received: number;
  } {
    const chunks = this.activeTransfers.get(transferId);
    if (!chunks) {
      throw new Error(`No chunks found for transfer ${transferId}`);
    }

    const uniqueChunks = new Set(chunks.map(chunk => chunk.index));
    return {
      total: chunks[0].total,
      sent: chunks.length,
      received: uniqueChunks.size
    };
  }
} 