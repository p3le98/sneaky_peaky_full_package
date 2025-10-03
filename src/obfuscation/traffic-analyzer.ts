/**
 * @file traffic-analyzer.ts
 * @description Traffic pattern analyzer for statistical analysis and adaption.
 * 
 * This module provides tools for analyzing traffic patterns and adapting
 * traffic normalization strategies based on observed patterns.
 */

import { SecurityLevel } from '../core/security-levels';
import { TrafficPattern } from './traffic-patterns';
import { TrafficFingerprint, NetworkTrafficStats } from './network-integration';

/**
 * Threat model categories
 */
export enum ThreatModel {
  PASSIVE_OBSERVER = 'PASSIVE_OBSERVER',      // Basic passive network observer
  ACTIVE_PROBE = 'ACTIVE_PROBE',              // Active probing of patterns
  STATISTICAL_CORRELATION = 'STATISTICAL_CORRELATION', // Advanced statistical correlation
  TIMING_ANALYSIS = 'TIMING_ANALYSIS',        // Timing-based analysis
  MACHINE_LEARNING = 'MACHINE_LEARNING',      // ML-based traffic classification
  GLOBAL_ADVERSARY = 'GLOBAL_ADVERSARY'       // Global network observer
}

/**
 * Vulnerability severity levels
 */
export enum VulnerabilitySeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

/**
 * Recommendation priority levels
 */
export enum RecommendationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH'
}

/**
 * Traffic vulnerability interface
 */
export interface TrafficVulnerability {
  type: string;
  severity: VulnerabilitySeverity;
  description: string;
}

/**
 * Traffic recommendation interface
 */
export interface TrafficRecommendation {
  parameter: string;
  currentValue: any;
  recommendedValue: any;
  priority: RecommendationPriority;
}

/**
 * Traffic analysis strategy
 */
export interface TrafficAnalysisStrategy {
  /**
   * Primary threat model to defend against
   */
  primaryThreat: ThreatModel;
  
  /**
   * Secondary threat models to consider
   */
  secondaryThreats: ThreatModel[];
  
  /**
   * Traffic pattern to mimic
   */
  targetPattern: TrafficPattern;
  
  /**
   * Minimum entropy required
   */
  minEntropyRequired: number;
  
  /**
   * Target correlation coefficient (lower is better)
   */
  targetCorrelation: number;
  
  /**
   * Whether to prioritize timing normalization
   */
  prioritizeTimingNormalization: boolean;
  
  /**
   * Whether to prioritize size normalization
   */
  prioritizeSizeNormalization: boolean;
  
  /**
   * Adaptation frequency (ms)
   */
  adaptationFrequency: number;
}

/**
 * Traffic analyzer options
 */
export interface TrafficAnalyzerOptions {
  /**
   * Default security level
   */
  securityLevel: SecurityLevel;
  
  /**
   * Primary threat model
   */
  primaryThreatModel: ThreatModel;
  
  /**
   * Whether to automatically adapt strategies
   */
  adaptiveStrategy: boolean;
  
  /**
   * Analysis window in seconds
   */
  analysisWindowSeconds: number;
  
  /**
   * Minimum sample size for analysis
   */
  minSampleSize: number;
  
  /**
   * Maximum history to maintain
   */
  maxHistoryEntries: number;
}

/**
 * Default traffic analyzer options
 */
const DEFAULT_OPTIONS: TrafficAnalyzerOptions = {
  securityLevel: SecurityLevel.ENHANCED,
  primaryThreatModel: ThreatModel.PASSIVE_OBSERVER,
  adaptiveStrategy: true,
  analysisWindowSeconds: 300, // 5 minutes
  minSampleSize: 100,
  maxHistoryEntries: 1000
};

/**
 * Traffic pattern analysis results
 */
export interface TrafficAnalysisResult {
  /**
   * Current traffic fingerprint
   */
  fingerprint: TrafficFingerprint;
  
  /**
   * Similarity to target pattern (0-1)
   */
  targetPatternSimilarity: number;
  
  /**
   * Overall effectiveness score (0-1)
   */
  effectivenessScore: number;
  
  /**
   * Detected vulnerabilities
   */
  vulnerabilities: TrafficVulnerability[];
  
  /**
   * Recommended changes
   */
  recommendations: TrafficRecommendation[];
}

/**
 * Traffic analyzer class for pattern analysis and adaptation
 */
export class TrafficAnalyzer {
  private options: TrafficAnalyzerOptions;
  private analysisHistory: {
    timestamp: number;
    stats: NetworkTrafficStats;
    fingerprint: TrafficFingerprint;
    effectivenessScore: number;
  }[] = [];
  private currentStrategy: TrafficAnalysisStrategy;
  private adaptationTimer: NodeJS.Timeout | null = null;
  private performanceBaseline: NetworkTrafficStats | null = null;
  
  /**
   * Create a new traffic analyzer
   * @param options Analyzer options
   */
  constructor(options: Partial<TrafficAnalyzerOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.currentStrategy = this.createStrategyForThreatModel(
      this.options.primaryThreatModel,
      this.options.securityLevel
    );
    
    // Start adaptation timer if needed
    if (this.options.adaptiveStrategy) {
      this.startAdaptationTimer();
    }
  }
  
  /**
   * Analyze traffic patterns
   * @param currentStats Current network statistics
   * @param fingerprint Current traffic fingerprint
   * @param targetPattern Target traffic pattern
   * @returns Analysis results
   */
  analyzeTrafficPatterns(
    currentStats: NetworkTrafficStats,
    fingerprint: TrafficFingerprint,
    targetPattern: TrafficPattern
  ): TrafficAnalysisResult {
    // Add to history
    this.addToHistory(currentStats, fingerprint);
    
    // Calculate target pattern similarity
    const targetPatternSimilarity = this.calculatePatternSimilarity(fingerprint, targetPattern);
    
    // Calculate effectiveness score
    const effectivenessScore = this.calculateEffectivenessScore(
      fingerprint,
      targetPatternSimilarity,
      this.currentStrategy
    );
    
    // Detect vulnerabilities
    const vulnerabilities = this.detectVulnerabilities(
      fingerprint,
      currentStats,
      this.currentStrategy
    );
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(
      fingerprint,
      currentStats,
      this.currentStrategy,
      vulnerabilities
    );
    
    return {
      fingerprint,
      targetPatternSimilarity,
      effectivenessScore,
      vulnerabilities,
      recommendations
    };
  }
  
  /**
   * Create a strategy based on threat model and security level
   * @private
   */
  private createStrategyForThreatModel(
    threatModel: ThreatModel,
    securityLevel: SecurityLevel
  ): TrafficAnalysisStrategy {
    // Adapt strategy based on threat model and security level
    switch (threatModel) {
      case ThreatModel.PASSIVE_OBSERVER:
        return {
          primaryThreat: ThreatModel.PASSIVE_OBSERVER,
          secondaryThreats: [],
          targetPattern: TrafficPattern.HTTPS_BROWSING,
          minEntropyRequired: 0.6,
          targetCorrelation: 0.3,
          prioritizeTimingNormalization: false,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 60000 // 1 minute
        };
        
      case ThreatModel.ACTIVE_PROBE:
        return {
          primaryThreat: ThreatModel.ACTIVE_PROBE,
          secondaryThreats: [ThreatModel.PASSIVE_OBSERVER],
          targetPattern: TrafficPattern.TOR_CIRCUIT,
          minEntropyRequired: 0.7,
          targetCorrelation: 0.2,
          prioritizeTimingNormalization: true,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 30000 // 30 seconds
        };
        
      case ThreatModel.STATISTICAL_CORRELATION:
        return {
          primaryThreat: ThreatModel.STATISTICAL_CORRELATION,
          secondaryThreats: [ThreatModel.PASSIVE_OBSERVER, ThreatModel.TIMING_ANALYSIS],
          targetPattern: TrafficPattern.QUANTUM_CHANNEL,
          minEntropyRequired: 0.8,
          targetCorrelation: 0.1,
          prioritizeTimingNormalization: true,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 20000 // 20 seconds
        };
        
      case ThreatModel.TIMING_ANALYSIS:
        return {
          primaryThreat: ThreatModel.TIMING_ANALYSIS,
          secondaryThreats: [ThreatModel.STATISTICAL_CORRELATION],
          targetPattern: TrafficPattern.VOIP_CALL,
          minEntropyRequired: 0.75,
          targetCorrelation: 0.15,
          prioritizeTimingNormalization: true,
          prioritizeSizeNormalization: false,
          adaptationFrequency: 15000 // 15 seconds
        };
        
      case ThreatModel.MACHINE_LEARNING:
        return {
          primaryThreat: ThreatModel.MACHINE_LEARNING,
          secondaryThreats: [ThreatModel.STATISTICAL_CORRELATION, ThreatModel.TIMING_ANALYSIS],
          targetPattern: TrafficPattern.STREAMING_MEDIA,
          minEntropyRequired: 0.85,
          targetCorrelation: 0.05,
          prioritizeTimingNormalization: true,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 10000 // 10 seconds
        };
        
      case ThreatModel.GLOBAL_ADVERSARY:
        return {
          primaryThreat: ThreatModel.GLOBAL_ADVERSARY,
          secondaryThreats: [
            ThreatModel.MACHINE_LEARNING,
            ThreatModel.STATISTICAL_CORRELATION,
            ThreatModel.TIMING_ANALYSIS
          ],
          targetPattern: TrafficPattern.QUANTUM_CHANNEL,
          minEntropyRequired: 0.95,
          targetCorrelation: 0.01,
          prioritizeTimingNormalization: true,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 5000 // 5 seconds
        };
        
      default:
        return {
          primaryThreat: ThreatModel.PASSIVE_OBSERVER,
          secondaryThreats: [],
          targetPattern: TrafficPattern.HTTPS_BROWSING,
          minEntropyRequired: 0.6,
          targetCorrelation: 0.3,
          prioritizeTimingNormalization: false,
          prioritizeSizeNormalization: true,
          adaptationFrequency: 60000 // 1 minute
        };
    }
  }
  
  /**
   * Add data point to analysis history
   * @private
   */
  private addToHistory(
    stats: NetworkTrafficStats,
    fingerprint: TrafficFingerprint
  ): void {
    // Calculate effectiveness score
    const effectivenessScore = this.calculateEffectivenessScore(
      fingerprint,
      0.5, // Default similarity if not calculated yet
      this.currentStrategy
    );
    
    // Add to history
    this.analysisHistory.push({
      timestamp: Date.now(),
      stats,
      fingerprint,
      effectivenessScore
    });
    
    // Trim history if needed
    if (this.analysisHistory.length > this.options.maxHistoryEntries) {
      this.analysisHistory = this.analysisHistory.slice(
        this.analysisHistory.length - this.options.maxHistoryEntries
      );
    }
    
    // Initialize performance baseline if not set
    if (!this.performanceBaseline && this.analysisHistory.length >= 10) {
      this.performanceBaseline = { ...stats };
    }
  }
  
  /**
   * Calculate similarity between current fingerprint and target pattern
   * @private
   */
  private calculatePatternSimilarity(
    fingerprint: TrafficFingerprint,
    targetPattern: TrafficPattern
  ): number {
    // This would normally compare with expected distributions for the target pattern
    // Here we use a simplified approach based on entropy and correlation
    
    // For HTTPS_BROWSING, entropy should be medium-high, correlation medium
    // For TOR_CIRCUIT, entropy should be high, correlation low
    // For QUANTUM_CHANNEL, entropy should be very high, correlation very low
    // etc.
    
    let entropyTarget, correlationTarget;
    
    switch (targetPattern) {
      case TrafficPattern.HTTPS_BROWSING:
        entropyTarget = 0.7;
        correlationTarget = 0.3;
        break;
      case TrafficPattern.TOR_CIRCUIT:
        entropyTarget = 0.85;
        correlationTarget = 0.1;
        break;
      case TrafficPattern.QUANTUM_CHANNEL:
        entropyTarget = 0.95;
        correlationTarget = 0.05;
        break;
      case TrafficPattern.VOIP_CALL:
        entropyTarget = 0.75;
        correlationTarget = 0.2;
        break;
      case TrafficPattern.STREAMING_MEDIA:
        entropyTarget = 0.65;
        correlationTarget = 0.4;
        break;
      case TrafficPattern.ZOOM_VIDEO:
        entropyTarget = 0.6;
        correlationTarget = 0.45;
        break;
      default:
        entropyTarget = 0.7;
        correlationTarget = 0.3;
    }
    
    // Calculate similarity scores
    const entropySimilarity = 1 - Math.abs(fingerprint.entropyScore - entropyTarget);
    const correlationSimilarity = 1 - Math.abs(Math.abs(fingerprint.correlationCoefficient) - correlationTarget);
    
    // Weighted average (entropy is more important)
    return 0.7 * entropySimilarity + 0.3 * correlationSimilarity;
  }
  
  /**
   * Calculate overall effectiveness score
   * @private
   */
  private calculateEffectivenessScore(
    fingerprint: TrafficFingerprint,
    targetSimilarity: number,
    strategy: TrafficAnalysisStrategy
  ): number {
    // Components of effectiveness:
    // 1. Entropy (higher is better)
    // 2. Correlation coefficient (lower absolute value is better)
    // 3. Target pattern similarity (higher is better)
    
    // Normalize entropy score (0-1)
    const entropyScore = Math.min(1, fingerprint.entropyScore / strategy.minEntropyRequired);
    
    // Normalize correlation coefficient (0-1, where 1 is best/lowest correlation)
    const correlationScore = Math.max(0, 1 - Math.abs(fingerprint.correlationCoefficient) / strategy.targetCorrelation);
    
    // Calculate weighted score
    // Different weights based on strategy priorities
    let entropyWeight = 0.3;
    let correlationWeight = 0.3;
    let targetWeight = 0.4;
    
    if (strategy.prioritizeTimingNormalization) {
      correlationWeight = 0.4;
      entropyWeight = 0.3;
      targetWeight = 0.3;
    } else if (strategy.prioritizeSizeNormalization) {
      entropyWeight = 0.4;
      correlationWeight = 0.3;
      targetWeight = 0.3;
    }
    
    return (
      entropyWeight * entropyScore +
      correlationWeight * correlationScore +
      targetWeight * targetSimilarity
    );
  }
  
  /**
   * Detect vulnerabilities in the traffic pattern
   * @private
   */
  private detectVulnerabilities(
    fingerprint: TrafficFingerprint,
    stats: NetworkTrafficStats,
    strategy: TrafficAnalysisStrategy
  ): TrafficVulnerability[] {
    const vulnerabilities: TrafficVulnerability[] = [];
    
    // Check entropy
    if (fingerprint.entropyScore < strategy.minEntropyRequired) {
      const deficit = strategy.minEntropyRequired - fingerprint.entropyScore;
      let severity: VulnerabilitySeverity = VulnerabilitySeverity.LOW;
      
      if (deficit > 0.3) severity = VulnerabilitySeverity.CRITICAL;
      else if (deficit > 0.2) severity = VulnerabilitySeverity.HIGH;
      else if (deficit > 0.1) severity = VulnerabilitySeverity.MEDIUM;
      
      vulnerabilities.push({
        type: 'LOW_ENTROPY',
        severity,
        description: `Traffic entropy (${fingerprint.entropyScore.toFixed(2)}) below required threshold (${strategy.minEntropyRequired.toFixed(2)})`
      });
    }
    
    // Check correlation
    if (Math.abs(fingerprint.correlationCoefficient) > strategy.targetCorrelation) {
      const excess = Math.abs(fingerprint.correlationCoefficient) - strategy.targetCorrelation;
      let severity: VulnerabilitySeverity = VulnerabilitySeverity.LOW;
      
      if (excess > 0.3) severity = VulnerabilitySeverity.CRITICAL;
      else if (excess > 0.2) severity = VulnerabilitySeverity.HIGH;
      else if (excess > 0.1) severity = VulnerabilitySeverity.MEDIUM;
      
      vulnerabilities.push({
        type: 'HIGH_CORRELATION',
        severity,
        description: `Traffic correlation (${Math.abs(fingerprint.correlationCoefficient).toFixed(2)}) above target threshold (${strategy.targetCorrelation.toFixed(2)})`
      });
    }
    
    // Check timing consistency
    if (stats.delayStdDev / (stats.avgDelay || 1) > 0.5) {
      vulnerabilities.push({
        type: 'INCONSISTENT_TIMING',
        severity: VulnerabilitySeverity.MEDIUM,
        description: `High timing variance detected (CV=${(stats.delayStdDev / (stats.avgDelay || 1)).toFixed(2)})`
      });
    }
    
    // Check size uniformity
    const sizeCv = stats.sizeStdDev / (stats.avgMessageSize || 1);
    if (sizeCv > 0.7 && strategy.prioritizeSizeNormalization) {
      vulnerabilities.push({
        type: 'NON_UNIFORM_SIZES',
        severity: VulnerabilitySeverity.MEDIUM,
        description: `Message sizes not sufficiently uniform (CV=${sizeCv.toFixed(2)})`
      });
    }
    
    return vulnerabilities;
  }
  
  /**
   * Generate recommendations based on analysis
   * @private
   */
  private generateRecommendations(
    fingerprint: TrafficFingerprint,
    stats: NetworkTrafficStats,
    strategy: TrafficAnalysisStrategy,
    vulnerabilities: TrafficVulnerability[]
  ): TrafficRecommendation[] {
    const recommendations: TrafficRecommendation[] = [];
    
    // Process vulnerabilities to generate recommendations
    for (const vulnerability of vulnerabilities) {
      switch (vulnerability.type) {
        case 'LOW_ENTROPY':
          recommendations.push({
            parameter: 'paddingStrategy',
            currentValue: 'current',
            recommendedValue: vulnerability.severity === VulnerabilitySeverity.CRITICAL ? SecurityLevel.MAXIMUM : SecurityLevel.ENHANCED,
            priority: vulnerability.severity === VulnerabilitySeverity.CRITICAL ? RecommendationPriority.HIGH : RecommendationPriority.MEDIUM
          });
          break;
          
        case 'HIGH_CORRELATION':
          recommendations.push({
            parameter: 'timingNormalization',
            currentValue: stats.avgDelay,
            recommendedValue: stats.avgDelay * 1.5,
            priority: vulnerability.severity === VulnerabilitySeverity.CRITICAL ? RecommendationPriority.HIGH : RecommendationPriority.MEDIUM
          });
          break;
          
        case 'INCONSISTENT_TIMING':
          recommendations.push({
            parameter: 'timingPrecision',
            currentValue: 'low',
            recommendedValue: 'high',
            priority: RecommendationPriority.MEDIUM
          });
          break;
          
        case 'NON_UNIFORM_SIZES':
          recommendations.push({
            parameter: 'messageBatching',
            currentValue: false,
            recommendedValue: true,
            priority: RecommendationPriority.MEDIUM
          });
          break;
      }
    }
    
    // Add general recommendations based on effectiveness score
    if (fingerprint.entropyScore < strategy.minEntropyRequired * 0.8) {
      recommendations.push({
        parameter: 'coverTrafficGeneration',
        currentValue: 'current',
        recommendedValue: 'increase',
        priority: RecommendationPriority.MEDIUM
      });
    }
    
    return recommendations;
  }
  
  /**
   * Start adaptation timer
   * @private
   */
  private startAdaptationTimer(): void {
    if (this.adaptationTimer) {
      clearInterval(this.adaptationTimer);
    }
    
    this.adaptationTimer = setInterval(() => {
      this.adaptStrategy();
    }, this.currentStrategy.adaptationFrequency);
  }
  
  /**
   * Adapt strategy based on recent history
   * @private
   */
  private adaptStrategy(): void {
    // Only adapt if we have enough history
    if (this.analysisHistory.length < this.options.minSampleSize) {
      return;
    }
    
    // Get recent history entries
    const recentCutoff = Date.now() - (this.options.analysisWindowSeconds * 1000);
    const recentEntries = this.analysisHistory.filter(entry => entry.timestamp >= recentCutoff);
    
    if (recentEntries.length < 10) {
      return; // Not enough recent data
    }
    
    // Calculate average effectiveness
    const avgEffectiveness = recentEntries.reduce(
      (sum, entry) => sum + entry.effectivenessScore, 0
    ) / recentEntries.length;
    
    // If effectiveness is poor, consider changing threat model
    if (avgEffectiveness < 0.6) {
      // Get current threats
      const currentThreats = [
        this.currentStrategy.primaryThreat,
        ...this.currentStrategy.secondaryThreats
      ];
      
      // Find threats not currently covered
      const additionalThreats = Object.values(ThreatModel).filter(
        threat => !currentThreats.includes(threat)
      );
      
      if (additionalThreats.length > 0) {
        // Add a new threat model to consider
        const newThreat = additionalThreats[0];
        this.currentStrategy.secondaryThreats.push(newThreat);
        
        // Adjust parameters
        this.currentStrategy.minEntropyRequired = Math.min(0.95, this.currentStrategy.minEntropyRequired + 0.05);
        this.currentStrategy.targetCorrelation = Math.max(0.01, this.currentStrategy.targetCorrelation - 0.05);
        this.currentStrategy.adaptationFrequency = Math.max(5000, this.currentStrategy.adaptationFrequency - 5000);
      }
    }
    
    // Update adaptation timer with new frequency
    this.startAdaptationTimer();
  }
  
  /**
   * Set primary threat model
   * @param threatModel New threat model
   */
  setPrimaryThreatModel(threatModel: ThreatModel): void {
    this.options.primaryThreatModel = threatModel;
    this.currentStrategy = this.createStrategyForThreatModel(
      threatModel,
      this.options.securityLevel
    );
    
    // Restart adaptation timer
    if (this.options.adaptiveStrategy) {
      this.startAdaptationTimer();
    }
  }
  
  /**
   * Get current analysis strategy
   */
  getCurrentStrategy(): TrafficAnalysisStrategy {
    return this.currentStrategy;
  }
  
  /**
   * Get analysis history
   * @param limit Maximum number of entries to return
   */
  getAnalysisHistory(limit: number = 100): {
    timestamp: number;
    stats: NetworkTrafficStats;
    fingerprint: TrafficFingerprint;
    effectivenessScore: number;
  }[] {
    return this.analysisHistory.slice(-limit);
  }
  
  /**
   * Reset analyzer
   */
  reset(): void {
    this.analysisHistory = [];
    this.performanceBaseline = null;
    this.currentStrategy = this.createStrategyForThreatModel(
      this.options.primaryThreatModel,
      this.options.securityLevel
    );
    
    // Restart adaptation timer
    if (this.options.adaptiveStrategy && this.adaptationTimer) {
      clearInterval(this.adaptationTimer);
      this.startAdaptationTimer();
    }
  }
  
  /**
   * Dispose of resources
   */
  dispose(): void {
    if (this.adaptationTimer) {
      clearInterval(this.adaptationTimer);
      this.adaptationTimer = null;
    }
  }
} 