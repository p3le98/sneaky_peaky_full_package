/**
 * @fileoverview Main anti-abuse system module
 * Integrates proof-of-work, reputation, spam detection, and Sybil resistance
 */

import { ProofOfWork } from './proof-of-work';
import { ReputationSystem } from './reputation-system';
import { SpamDetector } from './spam-detector';
import { SybilResistance } from './sybil-resistance';
import { AbuseMetrics, MessageCheck } from './types';

// Economic parameters
const ECONOMIC_PARAMS = {
  MIN_REPUTATION: 0.5,
  MAX_SPAM_PROBABILITY: 0.7,
  MIN_SPAM_CONFIDENCE: 0.8,
  POW_ADJUSTMENT_RATE: 0.1,
  MAX_FAILED_ATTEMPTS: 5,
  BLOCK_DURATION_HOURS: 24,
  RATE_LIMIT_WINDOW: 60,
  MAX_MESSAGES_PER_WINDOW: 10
};

interface AntiAbuseOptions {
  minReputation?: number;
  maxSpamProbability?: number;
  minSpamConfidence?: number;
  useGPU?: boolean;
}

export class AntiAbuseSystem {
  private readonly options: Required<AntiAbuseOptions>;
  private initialized: boolean = false;
  private proofOfWork: ProofOfWork;
  private reputation: ReputationSystem;
  private spamDetector: SpamDetector;
  private sybilResistance: SybilResistance;
  private rateLimits: Map<string, { count: number; windowStart: number }> = new Map();

  constructor(options: AntiAbuseOptions = {}) {
    this.options = {
      minReputation: options.minReputation ?? ECONOMIC_PARAMS.MIN_REPUTATION,
      maxSpamProbability: options.maxSpamProbability ?? ECONOMIC_PARAMS.MAX_SPAM_PROBABILITY,
      minSpamConfidence: options.minSpamConfidence ?? ECONOMIC_PARAMS.MIN_SPAM_CONFIDENCE,
      useGPU: options.useGPU ?? true
    };

    this.proofOfWork = new ProofOfWork({ useGPU: this.options.useGPU });
    this.reputation = new ReputationSystem();
    this.spamDetector = new SpamDetector();
    this.sybilResistance = new SybilResistance();
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    await Promise.all([
      this.proofOfWork.initialize(),
      this.reputation.initialize(),
      this.spamDetector.initialize(),
      this.sybilResistance.initialize()
    ]);

    this.initialized = true;
  }

  public async checkMessage(message: string, userId: string, deviceId: string): Promise<MessageCheck> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    if (!this.checkRateLimit(userId)) {
      return {
        canSend: false,
        error: 'Rate limit exceeded'
      };
    }

    const reputation = await this.reputation.getUserReputation(userId);
    if (reputation < this.options.minReputation) {
      return {
        canSend: false,
        reputation,
        error: 'Insufficient reputation'
      };
    }

    const { probability, confidence } = await this.spamDetector.classifyMessage(message, userId);
    if (probability > this.options.maxSpamProbability || 
        (probability > this.options.maxSpamProbability / 2 && confidence < this.options.minSpamConfidence)) {
      return {
        canSend: false,
        reputation,
        spamProbability: probability,
        error: 'Message classified as spam'
      };
    }

    const deviceValid = await this.sybilResistance.isDeviceValid(deviceId);
    if (!deviceValid) {
      return {
        canSend: false,
        reputation,
        spamProbability: probability,
        deviceValid,
        error: 'Invalid device'
      };
    }

    const proofOfWork = await this.proofOfWork.generateProof(message);

    return {
      canSend: true,
      proofOfWork,
      reputation,
      spamProbability: probability,
      deviceValid
    };
  }

  private checkRateLimit(userId: string): boolean {
    const now = Date.now();
    const windowStart = now - (ECONOMIC_PARAMS.RATE_LIMIT_WINDOW * 1000);
    
    let rateLimit = this.rateLimits.get(userId);
    if (!rateLimit || rateLimit.windowStart < windowStart) {
      rateLimit = {
        count: 0,
        windowStart: now
      };
      this.rateLimits.set(userId, rateLimit);
    }
    
    if (rateLimit.count >= ECONOMIC_PARAMS.MAX_MESSAGES_PER_WINDOW) {
      return false;
    }
    
    rateLimit.count++;
    return true;
  }

  public async updateReputation(userId: string, delta: number): Promise<void> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    await this.reputation.updateReputation(userId, delta);
  }

  public async recordTrust(fromUserId: string, toUserId: string, value: number): Promise<void> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    await this.reputation.recordTrust(fromUserId, toUserId, value);
  }

  public async trainSpamDetector(messages: string[], labels: number[]): Promise<void> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    await this.spamDetector.trainModel(messages, labels);
  }

  public async startDeviceAttestation(userId: string): Promise<{ success: boolean; deviceId: string; error?: string }> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    return await this.sybilResistance.startAttestation(userId);
  }

  public async verifyDeviceAttestation(deviceId: string): Promise<boolean> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    return await this.sybilResistance.verifyAttestation(deviceId);
  }

  public async getMetrics(): Promise<AbuseMetrics> {
    if (!this.initialized) {
      throw new Error('Anti-abuse system not initialized');
    }

    const [reputationMetrics, spamMetrics, powMetrics] = await Promise.all([
      this.reputation.getMetrics(),
      this.spamDetector.getMetrics(),
      this.proofOfWork.getMetrics()
    ]);

    const devices = this.sybilResistance.getDeviceInfo('');
    const now = Date.now();
    let activeDevices = 0;
    let blockedDevices = 0;

    Object.values(devices).forEach(device => {
      if (device.blockedUntil && device.blockedUntil > now) {
        blockedDevices++;
      } else {
        activeDevices++;
      }
    });

    return {
      reputation: reputationMetrics,
      spam: spamMetrics,
      proofOfWork: powMetrics,
      sybil: {
        activeDevices,
        blockedDevices
      }
    };
  }

  public async cleanup(): Promise<void> {
    await Promise.all([
      this.proofOfWork.cleanup(),
      this.reputation.cleanup(),
      this.spamDetector.cleanup(),
      this.sybilResistance.cleanup()
    ]);

    this.rateLimits.clear();
    this.initialized = false;
  }
} 