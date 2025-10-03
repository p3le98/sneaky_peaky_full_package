"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { PatternAnalysis } = require('../../../js/crypto/maximum/pattern-analysis');

describe('PatternAnalysis', () => {
    let analyzer;
    
    beforeEach(async () => {
        analyzer = new PatternAnalysis({
            maxPatterns: 100,
            minConfidence: 0.7,
            analysisInterval: 100, // 100ms for testing
            patternTypes: ['traffic', 'message', 'user', 'system']
        });
        
        await analyzer.initialize();
    });
    
    afterEach(async () => {
        await analyzer.destroy();
    });
    
    describe('Initialization', () => {
        it('should initialize with correct configuration', () => {
            expect(analyzer.config.maxPatterns).toBe(100);
            expect(analyzer.config.minConfidence).toBe(0.7);
            expect(analyzer.config.analysisInterval).toBe(100);
            expect(analyzer.config.patternTypes).toEqual(['traffic', 'message', 'user', 'system']);
        });
        
        it('should start analysis after initialization', () => {
            expect(analyzer.isAnalyzing).toBe(true);
            expect(analyzer.analysisInterval).toBeDefined();
        });
    });
    
    describe('Pattern Recording', () => {
        it('should record traffic patterns', () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            analyzer.recordPattern('traffic', pattern, { source: 'test' });
            
            const patterns = analyzer.getAllPatterns();
            expect(patterns.traffic.length).toBe(1);
            expect(patterns.traffic[0].pattern).toEqual(pattern);
        });
        
        it('should record message patterns', () => {
            const pattern = {
                type: 'text',
                length: 100,
                encryption: 'aes-256'
            };
            
            analyzer.recordPattern('message', pattern, { recipient: 'test' });
            
            const patterns = analyzer.getAllPatterns();
            expect(patterns.message.length).toBe(1);
            expect(patterns.message[0].pattern).toEqual(pattern);
        });
        
        it('should record user patterns', () => {
            const pattern = {
                action: 'login',
                time: 'morning',
                device: 'mobile'
            };
            
            analyzer.recordPattern('user', pattern, { userId: 'test' });
            
            const patterns = analyzer.getAllPatterns();
            expect(patterns.user.length).toBe(1);
            expect(patterns.user[0].pattern).toEqual(pattern);
        });
        
        it('should record system patterns', () => {
            const pattern = {
                event: 'error',
                severity: 'high',
                component: 'crypto'
            };
            
            analyzer.recordPattern('system', pattern, { timestamp: Date.now() });
            
            const patterns = analyzer.getAllPatterns();
            expect(patterns.system.length).toBe(1);
            expect(patterns.system[0].pattern).toEqual(pattern);
        });
        
        it('should throw error for invalid pattern type', () => {
            expect(() => {
                analyzer.recordPattern('invalid', {});
            }).toThrow('Invalid pattern type: invalid');
        });
    });
    
    describe('Pattern Analysis', () => {
        it('should analyze patterns with high confidence', async () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            // Record pattern multiple times
            for (let i = 0; i < 10; i++) {
                analyzer.recordPattern('traffic', pattern, { source: 'test' });
            }
            
            // Wait for analysis
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const analysis = analyzer.getPatternAnalysis('traffic', analyzer.generatePatternId(pattern));
            expect(analysis.length).toBeGreaterThan(0);
            expect(analysis[0].confidence).toBeGreaterThanOrEqual(0.7);
        });
        
        it('should not analyze patterns with low confidence', async () => {
            const pattern = {
                size: 1024,
                frequency: 1,
                direction: 'outbound'
            };
            
            // Record pattern once
            analyzer.recordPattern('traffic', pattern, { source: 'test' });
            
            // Wait for analysis
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const analysis = analyzer.getPatternAnalysis('traffic', analyzer.generatePatternId(pattern));
            expect(analysis.length).toBe(0);
        });
    });
    
    describe('Pattern History', () => {
        it('should maintain pattern history', () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            // Record pattern multiple times
            for (let i = 0; i < 5; i++) {
                analyzer.recordPattern('traffic', pattern, { source: 'test' });
            }
            
            const history = analyzer.getPatternHistory('traffic');
            expect(history.length).toBe(5);
        });
        
        it('should trim history when exceeding max patterns', () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            // Record pattern more times than maxPatterns
            for (let i = 0; i < 150; i++) {
                analyzer.recordPattern('traffic', pattern, { source: 'test' });
            }
            
            const history = analyzer.getPatternHistory('traffic');
            expect(history.length).toBeLessThanOrEqual(100);
        });
    });
    
    describe('Pattern Statistics', () => {
        it('should calculate pattern statistics', () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            // Record pattern multiple times
            for (let i = 0; i < 10; i++) {
                analyzer.recordPattern('traffic', pattern, { source: 'test' });
            }
            
            const stats = analyzer.getStats();
            expect(stats.traffic.totalPatterns).toBe(1);
            expect(stats.traffic.totalOccurrences).toBe(10);
            expect(stats.traffic.historySize).toBe(10);
        });
        
        it('should get recent patterns', () => {
            const pattern = {
                size: 1024,
                frequency: 10,
                direction: 'outbound'
            };
            
            // Record pattern
            analyzer.recordPattern('traffic', pattern, { source: 'test' });
            
            const stats = analyzer.getStats();
            expect(stats.traffic.recentPatterns.length).toBe(1);
            expect(stats.traffic.recentPatterns[0].patternId).toBe(analyzer.generatePatternId(pattern));
        });
    });
    
    describe('Resource Management', () => {
        it('should stop analysis on destroy', async () => {
            await analyzer.destroy();
            
            expect(analyzer.isAnalyzing).toBe(false);
            expect(analyzer.analysisInterval).toBeNull();
        });
        
        it('should clear patterns on destroy', async () => {
            // Record some patterns
            analyzer.recordPattern('traffic', { size: 1024 }, { source: 'test' });
            analyzer.recordPattern('message', { type: 'text' }, { recipient: 'test' });
            
            await analyzer.destroy();
            
            const patterns = analyzer.getAllPatterns();
            expect(patterns.traffic.length).toBe(0);
            expect(patterns.message.length).toBe(0);
        });
    });
}); 