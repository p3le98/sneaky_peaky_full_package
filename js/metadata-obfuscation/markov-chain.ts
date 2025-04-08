/**
 * @fileoverview Markov chain-based synthetic SMTP traffic generator
 * Implements RFC 5321 (SMTP) and RFC 5322 (Internet Message Format) patterns
 * for generating realistic email traffic patterns.
 */

import { EventEmitter } from 'events';

interface MarkovState {
  nextStates: Map<string, number>;
  totalTransitions: number;
}

interface SMTPCommand {
  command: string;
  args: string[];
  response: string;
}

export class MarkovChain extends EventEmitter {
  private states: Map<string, MarkovState>;
  private currentState: string;
  private smtpCommands: SMTPCommand[];
  private readonly order: number;
  private readonly minDelay: number;
  private readonly maxDelay: number;
  private isGenerating: boolean;
  private generationInterval: NodeJS.Timeout | null;

  constructor(options: {
    order?: number;
    minDelay?: number;
    maxDelay?: number;
  } = {}) {
    super();
    this.states = new Map();
    this.currentState = '';
    this.order = options.order || 2;
    this.minDelay = options.minDelay || 1000;
    this.maxDelay = options.maxDelay || 5000;
    this.isGenerating = false;
    this.generationInterval = null;

    // Initialize with common SMTP commands
    this.smtpCommands = [
      {
        command: 'EHLO',
        args: ['example.com'],
        response: '250-example.com\r\n250-SIZE 52428800\r\n250-8BITMIME\r\n250 OK'
      },
      {
        command: 'MAIL',
        args: ['FROM:<sender@example.com>'],
        response: '250 OK'
      },
      {
        command: 'RCPT',
        args: ['TO:<recipient@example.com>'],
        response: '250 OK'
      },
      {
        command: 'DATA',
        args: [],
        response: '354 Start mail input; end with <CRLF>.<CRLF>'
      },
      {
        command: 'QUIT',
        args: [],
        response: '221 Bye'
      }
    ];
  }

  /**
   * Train the Markov chain with SMTP traffic data
   * @param data - Array of SMTP command sequences
   */
  public train(data: string[][]): void {
    for (const sequence of data) {
      for (let i = 0; i <= sequence.length - this.order; i++) {
        const currentState = sequence.slice(i, i + this.order).join(' ');
        const nextState = sequence[i + this.order] || '';

        if (!this.states.has(currentState)) {
          this.states.set(currentState, {
            nextStates: new Map(),
            totalTransitions: 0
          });
        }

        const state = this.states.get(currentState)!;
        const count = state.nextStates.get(nextState) || 0;
        state.nextStates.set(nextState, count + 1);
        state.totalTransitions++;
      }
    }
  }

  /**
   * Generate synthetic SMTP traffic
   * @param duration - Duration in milliseconds to generate traffic
   */
  public async generateTraffic(duration: number): Promise<void> {
    if (this.isGenerating) {
      throw new Error('Traffic generation already in progress');
    }

    this.isGenerating = true;
    const startTime = Date.now();

    const generateCommand = () => {
      if (this.states.size === 0) {
        // If not trained, use predefined commands
        const command = this.smtpCommands[Math.floor(Math.random() * this.smtpCommands.length)];
        this.emit('command', command);
        return;
      }

      if (!this.currentState || !this.states.has(this.currentState)) {
        // Start with a random state
        const states = Array.from(this.states.keys());
        this.currentState = states[Math.floor(Math.random() * states.length)];
      }

      const state = this.states.get(this.currentState)!;
      const random = Math.random() * state.totalTransitions;
      let cumulative = 0;

      for (const [nextState, count] of state.nextStates) {
        cumulative += count;
        if (random <= cumulative) {
          this.currentState = nextState;
          const [command, ...args] = nextState.split(' ');
          this.emit('command', { command, args });
          break;
        }
      }
    };

    // Generate initial command
    generateCommand();

    // Set up interval for continuous generation
    this.generationInterval = setInterval(() => {
      if (Date.now() - startTime >= duration) {
        this.stopGeneration();
        return;
      }

      generateCommand();
    }, this.minDelay + Math.random() * (this.maxDelay - this.minDelay));
  }

  /**
   * Stop generating synthetic traffic
   */
  public stopGeneration(): void {
    if (this.generationInterval) {
      clearInterval(this.generationInterval);
      this.generationInterval = null;
    }
    this.isGenerating = false;
  }

  /**
   * Get the current state of the Markov chain
   */
  public getState(): string {
    return this.currentState;
  }

  /**
   * Reset the Markov chain to its initial state
   */
  public reset(): void {
    this.currentState = '';
    this.stopGeneration();
  }
} 