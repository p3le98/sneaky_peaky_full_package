/**
 * @fileoverview Type definitions for the anti-abuse system
 */

export interface DeviceInfo {
  id: string;
  userId: string;
  createdAt: number;
  lastUsed: number;
  blockedUntil?: number;
  failedAttempts: number;
}

export interface DeviceCollection {
  [key: string]: DeviceInfo;
}

export interface ReputationMetrics {
  averageTrust: number;
  activeUsers: number;
  trustGraphSize: number;
}

export interface SpamMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
}

export interface PowMetrics {
  averageTime: number;
  difficulty: number;
  gpuUtilization: number;
}

export interface SybilMetrics {
  activeDevices: number;
  blockedDevices: number;
}

export interface AbuseMetrics {
  reputation: ReputationMetrics;
  spam: SpamMetrics;
  proofOfWork: PowMetrics;
  sybil: SybilMetrics;
}

export interface MessageCheck {
  canSend: boolean;
  proofOfWork?: {
    nonce: number;
    hash: string;
  };
  reputation?: number;
  spamProbability?: number;
  deviceValid?: boolean;
  error?: string;
} 