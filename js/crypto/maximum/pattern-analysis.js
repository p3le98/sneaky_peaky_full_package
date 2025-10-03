"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PatternAnalysis = void 0;

/**
 * Pattern Analysis for Maximum Tier
 * 
 * Tracks and analyzes patterns in:
 * - Traffic patterns
 * - Message patterns
 * - User behavior
 * - System behavior
 * 
 * Resource Usage: Moderate CPU, significant memory for pattern storage
 * Target Users: Security analysts and system administrators
 */
class PatternAnalysis {
    constructor(config = {}) {
        this.config = {
            maxPatterns: config.maxPatterns || 1000,
            minConfidence: config.minConfidence || 0.7,
            analysisInterval: config.analysisInterval || 5000, // 5 seconds
            patternTypes: config.patternTypes || [
                'traffic',
                'message',
                'user',
                'system'
            ]
        };
        
        // Pattern storage
        this.patterns = new Map();
        this.patternHistory = new Map();
        
        // Analysis state
        this.isAnalyzing = false;
        this.analysisInterval = null;
        
        // Initialize pattern storage for each type
        this.config.patternTypes.forEach(type => {
            this.patterns.set(type, new Map());
            this.patternHistory.set(type, []);
        });
    }
    
    /**
     * Initialize pattern analysis
     */
    async initialize() {
        console.log('Pattern Analysis initialized');
        console.log('- Pattern types:', this.config.patternTypes.join(', '));
        console.log('- Max patterns:', this.config.maxPatterns);
        console.log('- Min confidence:', this.config.minConfidence);
        
        // Start analysis
        this.startAnalysis();
    }
    
    /**
     * Start pattern analysis
     */
    startAnalysis() {
        if (this.isAnalyzing) {
            return;
        }
        
        this.isAnalyzing = true;
        this.analysisInterval = setInterval(() => {
            this.analyzePatterns();
        }, this.config.analysisInterval);
        
        console.log('Pattern analysis started');
    }
    
    /**
     * Stop pattern analysis
     */
    stopAnalysis() {
        if (!this.isAnalyzing) {
            return;
        }
        
        this.isAnalyzing = false;
        if (this.analysisInterval) {
            clearInterval(this.analysisInterval);
            this.analysisInterval = null;
        }
        
        console.log('Pattern analysis stopped');
    }
    
    /**
     * Record a pattern
     */
    recordPattern(type, pattern, metadata = {}) {
        if (!this.config.patternTypes.includes(type)) {
            throw new Error(`Invalid pattern type: ${type}`);
        }
        
        const patterns = this.patterns.get(type);
        const patternId = this.generatePatternId(pattern);
        
        if (!patterns.has(patternId)) {
            patterns.set(patternId, {
                pattern,
                count: 0,
                firstSeen: Date.now(),
                lastSeen: Date.now(),
                metadata: {}
            });
        }
        
        const patternData = patterns.get(patternId);
        patternData.count++;
        patternData.lastSeen = Date.now();
        Object.assign(patternData.metadata, metadata);
        
        // Add to history
        this.patternHistory.get(type).push({
            patternId,
            timestamp: Date.now(),
            metadata
        });
        
        // Trim history if needed
        if (this.patternHistory.get(type).length > this.config.maxPatterns) {
            this.patternHistory.get(type).shift();
        }
    }
    
    /**
     * Analyze patterns
     */
    analyzePatterns() {
        this.config.patternTypes.forEach(type => {
            const patterns = this.patterns.get(type);
            const history = this.patternHistory.get(type);
            
            // Analyze each pattern
            for (const [patternId, patternData] of patterns.entries()) {
                const confidence = this.calculatePatternConfidence(patternData, history);
                
                if (confidence >= this.config.minConfidence) {
                    this.recordPatternAnalysis(type, patternId, patternData, confidence);
                }
            }
        });
    }
    
    /**
     * Calculate pattern confidence
     */
    calculatePatternConfidence(patternData, history) {
        const now = Date.now();
        const timeWindow = 3600000; // 1 hour
        
        // Count occurrences in time window
        const recentCount = history.filter(entry => 
            entry.patternId === patternData.patternId &&
            now - entry.timestamp < timeWindow
        ).length;
        
        // Calculate frequency
        const frequency = recentCount / (timeWindow / 1000);
        
        // Calculate consistency
        const consistency = this.calculatePatternConsistency(patternData, history);
        
        // Calculate confidence
        return (frequency * 0.4 + consistency * 0.6);
    }
    
    /**
     * Calculate pattern consistency
     */
    calculatePatternConsistency(patternData, history) {
        const now = Date.now();
        const timeWindow = 3600000; // 1 hour
        
        // Get recent history
        const recentHistory = history.filter(entry =>
            entry.patternId === patternData.patternId &&
            now - entry.timestamp < timeWindow
        );
        
        if (recentHistory.length < 2) {
            return 0;
        }
        
        // Calculate time differences
        const timeDiffs = [];
        for (let i = 1; i < recentHistory.length; i++) {
            timeDiffs.push(recentHistory[i].timestamp - recentHistory[i - 1].timestamp);
        }
        
        // Calculate standard deviation
        const mean = timeDiffs.reduce((a, b) => a + b) / timeDiffs.length;
        const variance = timeDiffs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / timeDiffs.length;
        const stdDev = Math.sqrt(variance);
        
        // Calculate consistency score
        return 1 / (1 + stdDev / mean);
    }
    
    /**
     * Record pattern analysis
     */
    recordPatternAnalysis(type, patternId, patternData, confidence) {
        const analysis = {
            type,
            patternId,
            pattern: patternData.pattern,
            confidence,
            timestamp: Date.now(),
            metadata: patternData.metadata
        };
        
        // Store analysis
        if (!this.patterns.get(type).has(patternId)) {
            this.patterns.get(type).set(patternId, {
                ...patternData,
                analysis: []
            });
        }
        
        const pattern = this.patterns.get(type).get(patternId);
        pattern.analysis.push(analysis);
        
        // Trim analysis history if needed
        if (pattern.analysis.length > 10) {
            pattern.analysis.shift();
        }
    }
    
    /**
     * Get pattern analysis
     */
    getPatternAnalysis(type, patternId) {
        const pattern = this.patterns.get(type)?.get(patternId);
        return pattern?.analysis || [];
    }
    
    /**
     * Get all patterns
     */
    getAllPatterns() {
        const patterns = {};
        
        this.config.patternTypes.forEach(type => {
            patterns[type] = Array.from(this.patterns.get(type).entries()).map(([id, data]) => ({
                id,
                pattern: data.pattern,
                count: data.count,
                firstSeen: data.firstSeen,
                lastSeen: data.lastSeen,
                metadata: data.metadata,
                analysis: data.analysis || []
            }));
        });
        
        return patterns;
    }
    
    /**
     * Get pattern history
     */
    getPatternHistory(type) {
        return this.patternHistory.get(type) || [];
    }
    
    /**
     * Generate pattern ID
     */
    generatePatternId(pattern) {
        // Simplified pattern ID generation
        const str = JSON.stringify(pattern);
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = ((hash << 5) - hash) + str.charCodeAt(i);
            hash = hash & hash;
        }
        return hash.toString(36);
    }
    
    /**
     * Get pattern statistics
     */
    getStats() {
        const stats = {};
        
        this.config.patternTypes.forEach(type => {
            const patterns = this.patterns.get(type);
            const history = this.patternHistory.get(type);
            
            stats[type] = {
                totalPatterns: patterns.size,
                totalOccurrences: Array.from(patterns.values()).reduce((sum, p) => sum + p.count, 0),
                historySize: history.length,
                recentPatterns: this.getRecentPatterns(type)
            };
        });
        
        return stats;
    }
    
    /**
     * Get recent patterns
     */
    getRecentPatterns(type) {
        const now = Date.now();
        const timeWindow = 3600000; // 1 hour
        
        return this.patternHistory.get(type)
            .filter(entry => now - entry.timestamp < timeWindow)
            .map(entry => ({
                patternId: entry.patternId,
                timestamp: entry.timestamp,
                metadata: entry.metadata
            }));
    }
    
    /**
     * Cleanup resources
     */
    async destroy() {
        this.stopAnalysis();
        this.patterns.clear();
        this.patternHistory.clear();
        
        console.log('Pattern Analysis destroyed');
    }
}

exports.PatternAnalysis = PatternAnalysis; 