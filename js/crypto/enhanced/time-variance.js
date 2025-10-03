"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TimeVariance = void 0;

/**
 * Advanced Time Variance Module
 * 
 * Provides sophisticated timing patterns and variance techniques for Enhanced tier:
 * - Multi-dimensional timing noise
 * - Adaptive pattern switching
 * - Correlation prevention
 * - Traffic normalization
 * - Background noise generation
 * - Thermal noise simulation
 */
class TimeVariance {
    constructor() {
        this.config = {
            // Timing patterns available
            patterns: ['random', 'periodic', 'exponential', 'burst'],
            
            // Variance parameters
            minVariance: 100,     // 100ms minimum variance
            maxVariance: 2000,    // 2s maximum variance
            
            // Pattern switching
            adaptiveThreshold: 0.6,
            patternSwitchInterval: 10000, // 10 seconds
            
            // Background noise
            noiseFrequency: 0.15, // 15% chance per second
            
            // Traffic normalization
            batchWindow: 5000,    // 5 second batch window
            uniformDistribution: true,
            temporalSmoothing: true,
            
            // Thermal noise parameters
            thermalIntensity: 0.3,
            thermalFrequency: 0.8
        };
        
        // State management
        this.currentPattern = 'random';
        this.lastPatternSwitch = Date.now();
        this.timingHistory = [];
        this.patternHistory = [];
        this.backgroundNoiseActive = false;
        
        // Initialize components
        this.initializeAdaptivePatterns();
    }

    /**
     * Initialize the time variance module
     */
    async initialize() {
        console.log('Advanced Time Variance initializing...');
        
        // Start background processes
        this.startBackgroundNoise();
        
        console.log('Advanced Time Variance initialized with patterns:', this.config.patterns);
    }

    /**
     * Calculate timing with advanced variance techniques
     */
    async calculateTiming(options = {}) {
        const {
            delay = 1000,
            variance = 500,
            pattern = null,
            enableAdvanced = true
        } = options;

        // Select optimal pattern
        const selectedPattern = pattern || this.selectOptimalPattern();
        
        // Generate base timing
        let timing;
        if (enableAdvanced) {
            timing = await this.generateAdvancedTiming(delay, variance, { pattern: selectedPattern });
        } else {
            timing = this.generateBasicTiming(delay, variance);
        }
        
        // Record timing for analysis
        this.recordTiming(timing);
        
        return timing;
    }

    /**
     * Generate advanced timing with multiple enhancement layers
     */
    async generateAdvancedTiming(delay, variance, options) {
        const { pattern = 'random' } = options;
        
        // Generate base timing pattern
        let timing = this.generateTimingByPattern(delay, variance, pattern);
        
        // Apply multi-dimensional noise
        timing = this.addMultiDimensionalNoise(timing);
        
        // Apply thermal noise simulation
        timing = this.addThermalNoise(timing);
        
        // Apply correlation prevention
        timing = await this.applyCorrelationPrevention(timing);
        
        // Apply traffic normalization
        timing = await this.applyTrafficNormalization(timing);
        
        // Apply adaptive adjustments
        timing = this.applyAdaptiveAdjustments(timing);
        
        return timing;
    }

    /**
     * Generate timing based on specified pattern
     */
    generateTimingByPattern(delay, variance, pattern) {
        switch (pattern) {
            case 'periodic':
                return this.generatePeriodicTiming(delay, variance);
            case 'exponential':
                return this.generateExponentialTiming(delay, variance);
            case 'burst':
                return this.generateBurstTiming(delay, variance);
            default:
                return this.generateRandomTiming(delay, variance);
        }
    }

    /**
     * Generate basic timing without advanced features
     */
    generateBasicTiming(delay, variance) {
        const randomVariance = (Math.random() - 0.5) * variance;
        const finalDelay = Math.max(100, delay + randomVariance);
        
        return {
            delay: finalDelay,
            sent: Date.now(),
            received: Date.now() + finalDelay,
            pattern: 'basic',
            variance: randomVariance,
            timestamp: Date.now()
        };
    }

    /**
     * Generate random timing pattern
     */
    generateRandomTiming(delay, variance) {
        const randomVariance = (Math.random() - 0.5) * variance;
        const finalDelay = Math.max(100, delay + randomVariance);
        
        return {
            delay: finalDelay,
            sent: Date.now(),
            received: Date.now() + finalDelay,
            pattern: 'random',
            variance: randomVariance,
            timestamp: Date.now()
        };
    }

    /**
     * Generate periodic timing pattern
     */
    generatePeriodicTiming(delay, variance) {
        const period = 5000; // 5 second period
        const phase = (Date.now() % period) / period * 2 * Math.PI;
        const periodicVariance = Math.sin(phase) * variance * 0.5;
        const finalDelay = Math.max(100, delay + periodicVariance);
        
        return {
            delay: finalDelay,
            sent: Date.now(),
            received: Date.now() + finalDelay,
            pattern: 'periodic',
            variance: periodicVariance,
            phase: phase,
            period: period,
            timestamp: Date.now()
        };
    }

    /**
     * Generate exponential timing pattern
     */
    generateExponentialTiming(delay, variance) {
        // Use exponential distribution
        const lambda = 1 / delay;
        const exponentialDelay = -Math.log(1 - Math.random()) / lambda;
        const clampedDelay = Math.min(exponentialDelay, delay + variance);
        const finalDelay = Math.max(100, clampedDelay);
        
        return {
            delay: finalDelay,
            sent: Date.now(),
            received: Date.now() + finalDelay,
            pattern: 'exponential',
            lambda: lambda,
            exponentialDelay: exponentialDelay,
            timestamp: Date.now()
        };
    }

    /**
     * Generate burst timing pattern
     */
    generateBurstTiming(delay, variance) {
        const burstProbability = 0.3; // 30% chance of burst
        let finalDelay;
        
        if (Math.random() < burstProbability) {
            // Burst mode - very short delay
            finalDelay = Math.max(50, delay * 0.1 + Math.random() * 100);
        } else {
            // Normal mode - longer delay
            finalDelay = delay + Math.random() * variance;
        }
        
        return {
            delay: finalDelay,
            sent: Date.now(),
            received: Date.now() + finalDelay,
            pattern: 'burst',
            isBurst: finalDelay < delay * 0.5,
            burstProbability: burstProbability,
            timestamp: Date.now()
        };
    }

    /**
     * Add multi-dimensional noise to timing
     */
    addMultiDimensionalNoise(timing) {
        const enhanced = { ...timing };
        
        // Add size-based noise (simulate size correlation obfuscation)
        const sizeNoise = this.generateSizeNoise();
        enhanced.received += sizeNoise;
        
        // Add network noise (simulate network conditions)
        const networkNoise = this.generateNetworkNoise();
        enhanced.received += networkNoise;
        
        // Add user behavior noise (simulate human patterns)
        const behaviorNoise = this.generateBehaviorNoise();
        enhanced.received += behaviorNoise;
        
        enhanced.multiDimensionalNoise = {
            size: sizeNoise,
            network: networkNoise,
            behavior: behaviorNoise,
            total: sizeNoise + networkNoise + behaviorNoise
        };
        
        return enhanced;
    }

    /**
     * Generate size-correlated noise
     */
    generateSizeNoise() {
        // Simulate message size affecting timing (anti-correlation)
        return (Math.random() - 0.5) * 200; // ±100ms
    }

    /**
     * Generate network condition noise
     */
    generateNetworkNoise() {
        // Simulate network jitter and latency variations
        const baseLatency = 20 + Math.random() * 100; // 20-120ms
        const jitter = (Math.random() - 0.5) * 50;    // ±25ms
        return baseLatency + jitter;
    }

    /**
     * Generate human behavior noise
     */
    generateBehaviorNoise() {
        // Simulate human interaction patterns
        const thinkTime = Math.random() * 300; // 0-300ms thinking time
        const typingVariation = (Math.random() - 0.5) * 100; // ±50ms typing variation
        return thinkTime + typingVariation;
    }

    /**
     * Add thermal noise simulation
     */
    addThermalNoise(timing) {
        const enhanced = { ...timing };
        
        if (Math.random() < this.config.thermalFrequency) {
            const thermalNoise = this.generateThermalNoise();
            enhanced.received += thermalNoise;
            enhanced.thermalNoise = thermalNoise;
        }
        
        return enhanced;
    }

    /**
     * Generate thermal noise using Box-Muller transformation
     */
    generateThermalNoise() {
        // Box-Muller transformation for Gaussian noise
        const u1 = Math.random();
        const u2 = Math.random();
        const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        return z0 * 50 * this.config.thermalIntensity; // Scale for timing noise
    }

    /**
     * Apply correlation prevention
     */
    async applyCorrelationPrevention(timing) {
        const correlationProtected = { ...timing };
        
        // Analyze recent timing patterns
        const recentTimings = this.timingHistory.slice(-10);
        
        if (recentTimings.length > 0) {
            // Calculate correlation metrics
            const avgInterval = this.calculateAverageInterval(recentTimings);
            const stdDeviation = this.calculateStandardDeviation(recentTimings);
            
            // Apply anti-correlation adjustments
            if (stdDeviation < avgInterval * 0.1) {
                // Pattern too regular, add disruption
                const disruptionNoise = (Math.random() - 0.5) * avgInterval * 0.5;
                correlationProtected.received += disruptionNoise;
                correlationProtected.correlationDisruption = disruptionNoise;
            }
            
            // Prevent rhythm analysis
            const rhythmDisruption = this.generateRhythmDisruption(recentTimings);
            correlationProtected.received += rhythmDisruption;
            correlationProtected.rhythmDisruption = rhythmDisruption;
        }
        
        return correlationProtected;
    }

    /**
     * Apply traffic normalization
     */
    async applyTrafficNormalization(timing) {
        let normalized = { ...timing };
        
        if (this.config.uniformDistribution) {
            // Apply uniform distribution transformation
            normalized = this.applyUniformDistribution(normalized);
        }
        
        if (this.config.temporalSmoothing) {
            // Apply temporal smoothing
            normalized = this.applyTemporalSmoothing(normalized);
        }
        
        // Apply batch window normalization
        normalized = this.applyBatchNormalization(normalized);
        
        return normalized;
    }

    /**
     * Apply uniform distribution transformation
     */
    applyUniformDistribution(timing) {
        const uniform = { ...timing };
        
        // Transform to uniform distribution in batch window
        const windowStart = Math.floor(Date.now() / this.config.batchWindow) * this.config.batchWindow;
        const windowEnd = windowStart + this.config.batchWindow;
        
        // Redistribute timing uniformly within window
        const uniformTime = windowStart + Math.random() * this.config.batchWindow;
        
        uniform.received = Math.max(uniformTime, timing.received);
        uniform.uniformDistribution = true;
        uniform.window = { start: windowStart, end: windowEnd };
        
        return uniform;
    }

    /**
     * Apply temporal smoothing
     */
    applyTemporalSmoothing(timing) {
        const smoothed = { ...timing };
        
        // Exponential moving average for smoothing
        const alpha = 0.3; // Smoothing factor
        const recentTimings = this.timingHistory.slice(-5);
        
        if (recentTimings.length > 0) {
            const avgDelay = recentTimings.reduce((sum, t) => sum + (t.received - t.sent), 0) / recentTimings.length;
            const smoothedDelay = alpha * (timing.received - timing.sent) + (1 - alpha) * avgDelay;
            
            smoothed.received = timing.sent + smoothedDelay;
            smoothed.smoothing = {
                original: timing.received - timing.sent,
                smoothed: smoothedDelay,
                factor: alpha
            };
        }
        
        return smoothed;
    }

    /**
     * Apply batch window normalization
     */
    applyBatchNormalization(timing) {
        const batched = { ...timing };
        
        // Align to batch boundaries
        const batchStart = Math.floor(timing.received / this.config.batchWindow) * this.config.batchWindow;
        const batchEnd = batchStart + this.config.batchWindow;
        
        // Add random offset within batch
        const batchOffset = Math.random() * this.config.batchWindow;
        batched.received = batchStart + batchOffset;
        
        batched.batchInfo = {
            start: batchStart,
            end: batchEnd,
            offset: batchOffset
        };
        
        return batched;
    }

    /**
     * Apply adaptive adjustments to timing based on current conditions
     */
    applyAdaptiveAdjustments(timing) {
        const adjusted = { ...timing };
        
        // Analyze recent timing effectiveness
        const recentTimings = this.timingHistory.slice(-5);
        
        if (recentTimings.length > 0) {
            // Calculate adaptive factors
            const adaptiveFactors = this.calculateAdaptiveFactors(recentTimings);
            
            // Apply environment-based adjustments
            adjusted.received = this.applyEnvironmentalAdjustments(adjusted.received, adaptiveFactors);
            
            // Apply load-based adjustments
            adjusted.received = this.applyLoadBasedAdjustments(adjusted.received, adaptiveFactors);
            
            // Apply security-based adjustments
            adjusted.received = this.applySecurityAdjustments(adjusted.received, adaptiveFactors);
            
            // Record adaptive adjustments
            adjusted.adaptiveAdjustments = {
                environmental: adaptiveFactors.environmental,
                loadBased: adaptiveFactors.loadBased,
                security: adaptiveFactors.security,
                totalAdjustment: adjusted.received - timing.received
            };
        }
        
        return adjusted;
    }

    /**
     * Calculate adaptive factors based on recent timing history
     */
    calculateAdaptiveFactors(recentTimings) {
        // Environmental factors (network conditions, system load)
        const avgLatency = this.calculateAverageLatency(recentTimings);
        const jitterVariance = this.calculateJitterVariance(recentTimings);
        
        // Load-based factors (message frequency, system resources)
        const messageFrequency = this.calculateMessageFrequency(recentTimings);
        const resourceUtilization = this.estimateResourceUtilization();
        
        // Security factors (pattern predictability, correlation risk)
        const patternPredictability = this.assessPatternPredictability(recentTimings);
        const correlationRisk = this.assessCorrelationRisk(recentTimings);
        
        return {
            environmental: {
                latency: avgLatency,
                jitter: jitterVariance,
                factor: Math.min(avgLatency / 1000, 2.0) // Cap at 2x adjustment
            },
            loadBased: {
                frequency: messageFrequency,
                resources: resourceUtilization,
                factor: Math.min(messageFrequency * resourceUtilization, 1.5) // Cap at 1.5x
            },
            security: {
                predictability: patternPredictability,
                correlation: correlationRisk,
                factor: Math.max(patternPredictability + correlationRisk, 0.5) // Min 0.5x
            }
        };
    }

    /**
     * Calculate average latency from recent timings
     */
    calculateAverageLatency(timings) {
        if (timings.length === 0) return 500; // Default 500ms
        
        const latencies = timings.map(t => t.received - t.sent);
        return latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length;
    }

    /**
     * Calculate jitter variance from recent timings
     */
    calculateJitterVariance(timings) {
        if (timings.length < 2) return 0;
        
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        const avgInterval = intervals.reduce((sum, int) => sum + int, 0) / intervals.length;
        const variance = intervals.reduce((sum, int) => sum + Math.pow(int - avgInterval, 2), 0) / intervals.length;
        
        return Math.sqrt(variance);
    }

    /**
     * Calculate message frequency
     */
    calculateMessageFrequency(timings) {
        if (timings.length < 2) return 1.0;
        
        const timeSpan = timings[timings.length - 1].timestamp - timings[0].timestamp;
        const frequency = timings.length / (timeSpan / 1000); // Messages per second
        
        return Math.min(frequency, 10.0); // Cap at 10 msg/sec
    }

    /**
     * Estimate resource utilization (simplified)
     */
    estimateResourceUtilization() {
        // Simple heuristic based on timing history size and background noise activity
        const historyLoad = this.timingHistory.length / 100; // 0-1 based on history size
        const noiseLoad = this.backgroundNoiseActive ? 0.3 : 0; // Background noise adds load
        
        return Math.min(historyLoad + noiseLoad + Math.random() * 0.2, 1.0);
    }

    /**
     * Assess pattern predictability
     */
    assessPatternPredictability(timings) {
        if (timings.length < 3) return 0.5;
        
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        const variance = this.calculateVariance(intervals);
        const mean = intervals.reduce((sum, int) => sum + int, 0) / intervals.length;
        
        // Higher coefficient of variation = less predictable = lower risk
        const coefficientOfVariation = variance / (mean * mean);
        return Math.max(0.1, Math.min(1 - coefficientOfVariation, 1.0));
    }

    /**
     * Assess correlation risk
     */
    assessCorrelationRisk(timings) {
        if (timings.length < 3) return 0.3;
        
        // Look for patterns in timing intervals
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        
        // Check for periodic patterns
        const periodicRisk = this.detectPeriodicPattern(intervals);
        
        // Check for size correlation
        const sizeCorrelationRisk = this.detectSizeCorrelation(timings);
        
        return Math.min((periodicRisk + sizeCorrelationRisk) / 2, 1.0);
    }

    /**
     * Detect periodic patterns in intervals
     */
    detectPeriodicPattern(intervals) {
        if (intervals.length < 4) return 0.2;
        
        // Simple autocorrelation check
        let correlationSum = 0;
        const lag = Math.floor(intervals.length / 2);
        
        for (let i = 0; i < intervals.length - lag; i++) {
            correlationSum += Math.abs(intervals[i] - intervals[i + lag]);
        }
        
        const avgCorrelation = correlationSum / (intervals.length - lag);
        const avgInterval = intervals.reduce((sum, int) => sum + int, 0) / intervals.length;
        
        // Lower correlation difference indicates higher periodicity
        return Math.max(0.1, 1 - (avgCorrelation / avgInterval));
    }

    /**
     * Detect size correlation with timing
     */
    detectSizeCorrelation(timings) {
        // Simplified correlation detection
        // In a real implementation, this would analyze message sizes vs timing
        return 0.2 + Math.random() * 0.3; // Placeholder: 20-50% correlation risk
    }

    /**
     * Apply environmental adjustments
     */
    applyEnvironmentalAdjustments(receivedTime, factors) {
        const adjustment = factors.environmental.factor * 100; // Up to 200ms adjustment
        return receivedTime + adjustment;
    }

    /**
     * Apply load-based adjustments
     */
    applyLoadBasedAdjustments(receivedTime, factors) {
        // Higher load = longer delays
        const adjustment = factors.loadBased.factor * 200; // Up to 300ms additional delay
        return receivedTime + adjustment;
    }

    /**
     * Apply security adjustments
     */
    applySecurityAdjustments(receivedTime, factors) {
        // Higher security risk = more randomization
        const randomization = factors.security.factor * (Math.random() - 0.5) * 400; // ±200ms
        return receivedTime + randomization;
    }

    /**
     * Calculate variance of an array
     */
    calculateVariance(values) {
        if (values.length === 0) return 0;
        
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        
        return variance;
    }

    /**
     * Select optimal timing pattern based on current conditions
     */
    selectOptimalPattern() {
        const now = Date.now();
        
        // Check if it's time to switch patterns
        if (now - this.lastPatternSwitch > this.config.patternSwitchInterval) {
            this.adaptPattern();
            this.lastPatternSwitch = now;
        }
        
        return this.currentPattern;
    }

    /**
     * Adapt timing pattern based on analysis
     */
    adaptPattern() {
        const recentTimings = this.timingHistory.slice(-20);
        
        if (recentTimings.length < 5) return;
        
        // Analyze current pattern effectiveness
        const patternScore = this.analyzePatternEffectiveness(recentTimings);
        
        if (patternScore < this.config.adaptiveThreshold) {
            // Switch to a different pattern
            const availablePatterns = this.config.patterns.filter(p => p !== this.currentPattern);
            this.currentPattern = availablePatterns[Math.floor(Math.random() * availablePatterns.length)];
            
            console.log(`Adaptive timing: switched to ${this.currentPattern} pattern`);
        }
    }

    /**
     * Analyze pattern effectiveness
     */
    analyzePatternEffectiveness(timings) {
        // Simple effectiveness metric based on unpredictability
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
        const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avgInterval, 2), 0) / intervals.length;
        
        // Higher variance indicates better unpredictability
        return Math.min(variance / (avgInterval * avgInterval), 1.0);
    }

    /**
     * Start background noise generation
     */
    startBackgroundNoise() {
        if (this.backgroundNoiseActive) return;
        
        this.backgroundNoiseActive = true;
        
        setInterval(() => {
            if (Math.random() < this.config.noiseFrequency) {
                this.generateBackgroundTraffic();
            }
        }, 1000);
    }

    /**
     * Generate background traffic noise
     */
    generateBackgroundTraffic() {
        const noiseEvent = {
            timestamp: Date.now(),
            type: 'background_noise',
            duration: Math.random() * 500 + 100,
            intensity: Math.random()
        };
        
        // Add to timing history to influence pattern analysis
        this.timingHistory.push({
            sent: noiseEvent.timestamp,
            received: noiseEvent.timestamp + noiseEvent.duration,
            variance: 0,
            isNoise: true,
            timestamp: noiseEvent.timestamp
        });
    }

    /**
     * Initialize adaptive pattern switching
     */
    initializeAdaptivePatterns() {
        // Start with random pattern
        this.currentPattern = this.config.patterns[Math.floor(Math.random() * this.config.patterns.length)];
        this.lastPatternSwitch = Date.now();
    }

    /**
     * Generate rhythm disruption
     */
    generateRhythmDisruption(recentTimings) {
        if (recentTimings.length < 3) return 0;
        
        // Detect rhythm patterns
        const intervals = recentTimings.slice(1).map((t, i) => t.received - recentTimings[i].received);
        const rhythm = this.detectRhythm(intervals);
        
        if (rhythm.strength > 0.7) {
            // Strong rhythm detected, add disruption
            return (Math.random() - 0.5) * rhythm.period * 0.3;
        }
        
        return 0;
    }

    /**
     * Detect rhythm in timing intervals
     */
    detectRhythm(intervals) {
        if (intervals.length < 3) return { strength: 0, period: 0 };
        
        const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
        const deviations = intervals.map(interval => Math.abs(interval - avgInterval));
        const avgDeviation = deviations.reduce((sum, dev) => sum + dev, 0) / deviations.length;
        
        // Rhythm strength is inversely related to deviation
        const strength = 1 - Math.min(avgDeviation / avgInterval, 1);
        
        return {
            strength: strength,
            period: avgInterval
        };
    }

    /**
     * Calculate average interval from timing history
     */
    calculateAverageInterval(timings) {
        if (timings.length < 2) return 1000; // Default 1 second
        
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        return intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    }

    /**
     * Calculate standard deviation of intervals
     */
    calculateStandardDeviation(timings) {
        if (timings.length < 2) return 0;
        
        const intervals = timings.slice(1).map((t, i) => t.received - timings[i].received);
        const avg = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
        const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avg, 2), 0) / intervals.length;
        
        return Math.sqrt(variance);
    }

    /**
     * Record timing for pattern analysis
     */
    recordTiming(timing) {
        this.timingHistory.push(timing);
        
        // Maintain history size
        if (this.timingHistory.length > 100) {
            this.timingHistory = this.timingHistory.slice(-50); // Keep last 50
        }
        
        // Record pattern usage
        this.patternHistory.push({
            pattern: timing.pattern,
            timestamp: timing.timestamp,
            effectiveness: this.analyzePatternEffectiveness(this.timingHistory.slice(-10))
        });
        
        if (this.patternHistory.length > 50) {
            this.patternHistory = this.patternHistory.slice(-25); // Keep last 25
        }
    }

    /**
     * Get timing statistics
     */
    getTimingStats() {
        return {
            currentPattern: this.currentPattern,
            totalTimings: this.timingHistory.length,
            backgroundNoiseActive: this.backgroundNoiseActive,
            recentPatterns: this.patternHistory.slice(-10).map(p => p.pattern),
            avgEffectiveness: this.patternHistory.length > 0 
                ? this.patternHistory.reduce((sum, p) => sum + p.effectiveness, 0) / this.patternHistory.length 
                : 0,
            config: this.config
        };
    }

    /**
     * Clean up resources
     */
    async destroy() {
        this.backgroundNoiseActive = false;
        
        if (this.timingHistory) {
            this.timingHistory = [];
        }
        
        if (this.patternHistory) {
            this.patternHistory = [];
        }
        
        console.log('Advanced Time Variance destroyed');
    }
}

exports.TimeVariance = TimeVariance;
