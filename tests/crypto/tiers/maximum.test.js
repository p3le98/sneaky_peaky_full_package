"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { MaximumCrypto } = require('../../../js/crypto/tiers/maximum');

describe('MaximumCrypto', () => {
    let maximumCrypto;
    
    beforeEach(() => {
        maximumCrypto = new MaximumCrypto({
            enablePostQuantum: true,
            enableResourceMonitoring: true,
            enablePatternAnalysis: true,
            deferredInitialization: true,
            enableLazyLoading: true,
            postQuantumConfig: {
                securityLevel: 'high'
            },
            resourceMonitorConfig: {
                updateInterval: 1000,
                maxHistorySize: 100
            },
            patternAnalysisConfig: {
                maxPatterns: 1000,
                minConfidence: 0.8
            },
            memoryManagement: {
                maxMemoryUsage: 400 * 1024 * 1024, // 400MB
                enableMemoryMonitoring: true,
                cleanupInterval: 1000,
                historySizeLimit: 100
            }
        });
    });
    
    afterEach(async () => {
        await maximumCrypto.destroy();
    });
    
    describe('Initialization', () => {
        it('should initialize with correct configuration', async () => {
            await maximumCrypto.initialize();
            
            expect(maximumCrypto.config.enablePostQuantum).toBe(true);
            expect(maximumCrypto.config.enableResourceMonitoring).toBe(true);
            expect(maximumCrypto.config.enablePatternAnalysis).toBe(true);
            expect(maximumCrypto.postQuantum).toBeDefined();
            expect(maximumCrypto.resourceMonitor).toBeDefined();
            expect(maximumCrypto.patternAnalysis).toBeDefined();
        });
        
        it('should initialize with disabled features', async () => {
            const disabledCrypto = new MaximumCrypto({
                enablePostQuantum: false,
                enableResourceMonitoring: false,
                enablePatternAnalysis: false
            });
            
            await disabledCrypto.initialize();
            
            expect(disabledCrypto.postQuantum).toBeNull();
            expect(disabledCrypto.resourceMonitor).toBeNull();
            expect(disabledCrypto.patternAnalysis).toBeNull();
            
            await disabledCrypto.destroy();
        });
    });
    
    describe('Encryption', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });
        
        it('should encrypt message with post-quantum cryptography', async () => {
            const message = 'Test message';
            const encrypted = await maximumCrypto.encryptMessageMaximum({ message });
            
            expect(encrypted).toBeDefined();
            expect(encrypted.message).not.toBe(message);
            
            // Verify resource metrics were updated
            const stats = maximumCrypto.getStats();
            expect(stats.postQuantum.kyberOperations).toBeGreaterThan(0);
        });
        
        it('should record traffic patterns during encryption', async () => {
            const message = 'Test message';
            await maximumCrypto.encryptMessageMaximum({ message });
            
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
        
        it('should handle encryption errors gracefully', async () => {
            const invalidMessage = null;
            
            await expect(maximumCrypto.encryptMessageMaximum({ message: invalidMessage }))
                .rejects.toThrow();
            
            // Verify error pattern was recorded
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
    });
    
    describe('Decryption', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });
        
        it('should decrypt message with post-quantum cryptography', async () => {
            const originalMessage = 'Test message';
            const encrypted = await maximumCrypto.encryptMessageMaximum({ message: originalMessage });
            const decrypted = await maximumCrypto.decryptMessageMaximum({ message: encrypted.message });
            
            expect(decrypted.message).toBe(originalMessage);
            
            // Verify resource metrics were updated
            const stats = maximumCrypto.getStats();
            expect(stats.postQuantum.kyberOperations).toBeGreaterThan(0);
        });
        
        it('should record traffic patterns during decryption', async () => {
            const originalMessage = 'Test message';
            const encrypted = await maximumCrypto.encryptMessageMaximum({ message: originalMessage });
            await maximumCrypto.decryptMessageMaximum({ message: encrypted.message });
            
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
        
        it('should handle decryption errors gracefully', async () => {
            const invalidMessage = 'invalid-encrypted-message';
            
            await expect(maximumCrypto.decryptMessageMaximum({ message: invalidMessage }))
                .rejects.toThrow();
            
            // Verify error pattern was recorded
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
    });
    
    describe('Resource Monitoring', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });
        
        it('should track component metrics', async () => {
            const message = 'Test message';
            await maximumCrypto.encryptMessageMaximum({ message });
            
            const stats = maximumCrypto.getStats();
            expect(stats.resourceMonitor.components['post-quantum']).toBeDefined();
            expect(stats.resourceMonitor.components['pattern-analysis']).toBeDefined();
        });
        
        it('should update metrics after operations', async () => {
            const message = 'Test message';
            await maximumCrypto.encryptMessageMaximum({ message });
            
            const stats = maximumCrypto.getStats();
            expect(stats.resourceMonitor.components['post-quantum'].operations).toBeGreaterThan(0);
        });
    });
    
    describe('Pattern Analysis', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });
        
        it('should record traffic patterns', async () => {
            const message = 'Test message';
            await maximumCrypto.encryptMessageMaximum({ message });
            
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
        
        it('should record error patterns', async () => {
            const invalidMessage = null;
            
            await expect(maximumCrypto.encryptMessageMaximum({ message: invalidMessage }))
                .rejects.toThrow();
            
            const stats = maximumCrypto.getStats();
            expect(stats.patternAnalysis.patterns).toBeGreaterThan(0);
        });
    });
    
    describe('Cleanup', () => {
        it('should cleanup all resources', async () => {
            await maximumCrypto.initialize();
            await maximumCrypto.destroy();
            
            expect(maximumCrypto.postQuantum).toBeNull();
            expect(maximumCrypto.resourceMonitor).toBeNull();
            expect(maximumCrypto.patternAnalysis).toBeNull();
        });
    });

    describe('Memory Optimization', () => {
        test('should initialize with core components only', () => {
            expect(maximumCrypto.advancedTrafficAnalyzer).toBeUndefined();
            expect(maximumCrypto.multiDimensionalNormalizer).toBeUndefined();
            expect(maximumCrypto.optimalAnonymousRouting).toBeUndefined();
            expect(maximumCrypto.sophisticatedMetadataProtection).toBeDefined();
        });

        test('should load components lazily', async () => {
            // Wait for deferred initialization
            await new Promise(resolve => setTimeout(resolve, 6000));

            expect(maximumCrypto.advancedTrafficAnalyzer).toBeDefined();
            expect(maximumCrypto.multiDimensionalNormalizer).toBeDefined();
            expect(maximumCrypto.optimalAnonymousRouting).toBeDefined();
        });

        test('should respect memory limits', async () => {
            // Simulate high memory usage
            const largeData = new Array(1000000).fill('x').join('');
            
            // Add multiple messages to trigger memory cleanup
            for (let i = 0; i < 1000; i++) {
                await maximumCrypto.encryptMessageMaximum({
                    message: largeData,
                    metadata: { test: i }
                });
            }

            // Check if memory usage is within limits
            const stats = await maximumCrypto.getMaximumStats();
            expect(stats.resourceUsage.memoryUsage).toBeLessThanOrEqual('400MB');
        });

        test('should cleanup old data', async () => {
            // Add messages to build history
            for (let i = 0; i < 2000; i++) {
                await maximumCrypto.encryptMessageMaximum({
                    message: `test message ${i}`,
                    metadata: { test: i }
                });
            }

            // Check if history is limited
            const stats = await maximumCrypto.getMaximumStats();
            expect(stats.maximumFeatures.riskAnalysisHistoryLength).toBeLessThanOrEqual(1000);
        });
    });

    describe('Lazy Loading', () => {
        test('should load ML models on demand', async () => {
            const analyzer = maximumCrypto.advancedTrafficAnalyzer;
            
            // Initially no models should be loaded
            expect(analyzer.mlModels.size).toBe(0);
            
            // Trigger model loading
            await analyzer.analyzePreEncryption({
                message: 'test message',
                metadata: { size: 2000 }
            });
            
            // Check if model was loaded
            expect(analyzer.mlModels.size).toBeGreaterThan(0);
        });

        test('should unload unused models', async () => {
            const analyzer = maximumCrypto.advancedTrafficAnalyzer;
            
            // Load a model
            await analyzer.loadMLModel('pattern_detection');
            expect(analyzer.mlModels.size).toBe(1);
            
            // Clear history to make model unused
            analyzer.messageHistory = [];
            
            // Trigger cleanup
            analyzer.performMemoryCleanup();
            
            // Check if model was unloaded
            expect(analyzer.mlModels.size).toBe(0);
        });
    });

    describe('OPSEC Profiles', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });

        test('should initialize with default profile', () => {
            const profile = maximumCrypto.getCurrentOPSECProfile();
            expect(profile.name).toBe('default');
            expect(profile.threatModel).toBe('moderate');
        });

        test('should switch between built-in profiles', async () => {
            // Switch to journalist profile
            await maximumCrypto.setOPSECProfile('journalist');
            let profile = maximumCrypto.getCurrentOPSECProfile();
            expect(profile.name).toBe('journalist');
            expect(profile.threatModel).toBe('high');
            expect(profile.features.metadataProtection).toBe('maximum');

            // Switch to whistleblower profile
            await maximumCrypto.setOPSECProfile('whistleblower');
            profile = maximumCrypto.getCurrentOPSECProfile();
            expect(profile.name).toBe('whistleblower');
            expect(profile.threatModel).toBe('critical');
            expect(profile.features.metadataProtection).toBe('extreme');
        });

        test('should create and manage custom profiles', async () => {
            // Create custom profile
            const customProfile = await maximumCrypto.createCustomOPSECProfile('custom1', {
                name: 'Custom Profile 1',
                description: 'Test custom profile',
                threatModel: 'high',
                features: {
                    metadataProtection: 'maximum',
                    trafficNormalization: 'aggressive',
                    routingDiversity: 'high',
                    coverTraffic: 'high'
                }
            });

            expect(customProfile.name).toBe('Custom Profile 1');
            expect(customProfile.threatModel).toBe('high');

            // Update custom profile
            const updatedProfile = await maximumCrypto.updateOPSECProfile('custom1', {
                description: 'Updated test profile',
                features: {
                    metadataProtection: 'extreme'
                }
            });

            expect(updatedProfile.description).toBe('Updated test profile');
            expect(updatedProfile.features.metadataProtection).toBe('extreme');

            // Delete custom profile
            await maximumCrypto.deleteOPSECProfile('custom1');
            expect(() => maximumCrypto.getCurrentOPSECProfile('custom1')).toThrow();
        });

        test('should prevent deletion of built-in profiles', async () => {
            await expect(maximumCrypto.deleteOPSECProfile('default')).rejects.toThrow();
            await expect(maximumCrypto.deleteOPSECProfile('journalist')).rejects.toThrow();
            await expect(maximumCrypto.deleteOPSECProfile('whistleblower')).rejects.toThrow();
        });

        test('should apply profile settings to components', async () => {
            // Switch to whistleblower profile
            await maximumCrypto.setOPSECProfile('whistleblower');
            
            // Verify component settings
            expect(maximumCrypto.sophisticatedMetadataProtection.getProtectionLevel())
                .toBe('extreme');
            expect(maximumCrypto.multiDimensionalNormalizer.getNormalizationLevel())
                .toBe('maximum');
            expect(maximumCrypto.optimalAnonymousRouting.getRoutingDiversity())
                .toBe('maximum');
            expect(maximumCrypto.advancedTrafficAnalyzer.getCoverTrafficLevel())
                .toBe('maximum');
        });

        test('should include profile in stats', async () => {
            const stats = await maximumCrypto.getMaximumStats();
            expect(stats.maximumFeatures.opsecProfile).toBeDefined();
            expect(stats.maximumFeatures.opsecProfile.name).toBe('default');
        });
    });

    describe('Dashboard', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });

        test('should initialize dashboard with correct configuration', () => {
            expect(maximumCrypto.maximumConfig.dashboard.enabled).toBe(true);
            expect(maximumCrypto.maximumConfig.dashboard.metrics.security).toBe(true);
            expect(maximumCrypto.maximumConfig.dashboard.metrics.performance).toBe(true);
            expect(maximumCrypto.maximumConfig.dashboard.metrics.traffic).toBe(true);
            expect(maximumCrypto.maximumConfig.dashboard.metrics.system).toBe(true);
        });

        test('should collect and update dashboard metrics', async () => {
            // Trigger some operations to generate metrics
            await maximumCrypto.encryptMessageMaximum({ message: 'test' });
            await maximumCrypto.setOPSECProfile('journalist');

            // Get dashboard data
            const dashboardData = maximumCrypto.getDashboardData();
            
            // Verify metrics are collected
            expect(dashboardData.security.length).toBeGreaterThan(0);
            expect(dashboardData.performance.length).toBeGreaterThan(0);
            expect(dashboardData.traffic.length).toBeGreaterThan(0);
            expect(dashboardData.system.length).toBeGreaterThan(0);

            // Verify security metrics
            const securityMetrics = dashboardData.security[dashboardData.security.length - 1];
            expect(securityMetrics.riskScore).toBeDefined();
            expect(securityMetrics.protectionLayers).toBeDefined();
            expect(securityMetrics.opsecProfile).toBe('journalist');

            // Verify performance metrics
            const performanceMetrics = dashboardData.performance[dashboardData.performance.length - 1];
            expect(performanceMetrics.memoryUsage).toBeDefined();
            expect(performanceMetrics.operationLatency).toBeDefined();

            // Verify traffic metrics
            const trafficMetrics = dashboardData.traffic[dashboardData.traffic.length - 1];
            expect(trafficMetrics.messageCount).toBeDefined();
            expect(trafficMetrics.patternCount).toBeDefined();
        });

        test('should cleanup old dashboard data', async () => {
            // Set short retention period for testing
            maximumCrypto.maximumConfig.dashboard.history.retentionPeriod = 1000;
            maximumCrypto.maximumConfig.dashboard.history.maxDataPoints = 5;

            // Generate some data points
            for (let i = 0; i < 10; i++) {
                await maximumCrypto.updateDashboard();
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            // Verify data cleanup
            const dashboardData = maximumCrypto.getDashboardData();
            expect(dashboardData.security.length).toBeLessThanOrEqual(5);
            expect(dashboardData.performance.length).toBeLessThanOrEqual(5);
            expect(dashboardData.traffic.length).toBeLessThanOrEqual(5);
            expect(dashboardData.system.length).toBeLessThanOrEqual(5);
        });

        test('should filter dashboard data by category and time range', async () => {
            // Generate some data points
            for (let i = 0; i < 5; i++) {
                await maximumCrypto.updateDashboard();
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            // Get specific category
            const securityData = maximumCrypto.getDashboardData('security');
            expect(securityData.length).toBeGreaterThan(0);
            expect(securityData[0].riskScore).toBeDefined();

            // Get data within time range
            const recentData = maximumCrypto.getDashboardData(null, 1000);
            expect(recentData.security.length).toBeGreaterThan(0);
            expect(recentData.performance.length).toBeGreaterThan(0);
        });

        test('should handle dashboard errors gracefully', async () => {
            // Test invalid category
            expect(() => maximumCrypto.getDashboardData('invalid')).toThrow();

            // Test with disabled metrics
            maximumCrypto.maximumConfig.dashboard.metrics.security = false;
            await maximumCrypto.updateDashboard();
            const dashboardData = maximumCrypto.getDashboardData();
            expect(dashboardData.security.length).toBe(0);
        });
    });

    describe('Integration', () => {
        beforeEach(async () => {
            await maximumCrypto.initialize();
        });

        test('should integrate all components correctly', async () => {
            // Test full encryption flow
            const message = 'test message';
            const encrypted = await maximumCrypto.encryptMessageMaximum({ message });
            
            // Verify encryption
            expect(encrypted).toBeDefined();
            expect(encrypted.message).not.toBe(message);
            expect(encrypted.maximumProtection).toBe(true);

            // Verify components are active
            const activeComponents = maximumCrypto.getActiveComponents();
            expect(activeComponents.metadataProtection).toBe(true);
            expect(activeComponents.trafficAnalyzer).toBe(true);
            expect(activeComponents.trafficNormalizer).toBe(true);
            expect(activeComponents.anonymousRouting).toBe(true);

            // Test decryption
            const decrypted = await maximumCrypto.decryptMessageMaximum(encrypted);
            expect(decrypted.message).toBe(message);
        });

        test('should handle component failures gracefully', async () => {
            // Simulate component failure
            maximumCrypto.advancedTrafficAnalyzer = null;
            
            // Should still work with reduced functionality
            const message = 'test message';
            const encrypted = await maximumCrypto.encryptMessageMaximum({ message });
            expect(encrypted).toBeDefined();
            
            // Verify graceful degradation
            const activeComponents = maximumCrypto.getActiveComponents();
            expect(activeComponents.trafficAnalyzer).toBe(false);
        });

        test('should maintain security with high load', async () => {
            // Generate high load
            const messages = Array(100).fill('test message');
            const results = await Promise.all(
                messages.map(msg => maximumCrypto.encryptMessageMaximum({ message: msg }))
            );

            // Verify all messages are encrypted
            results.forEach(result => {
                expect(result).toBeDefined();
                expect(result.maximumProtection).toBe(true);
            });

            // Verify system stability
            const stats = await maximumCrypto.getMaximumStats();
            expect(stats.resourceUsage.memoryUsage).toBeLessThanOrEqual('400MB');
        });

        test('should handle concurrent operations', async () => {
            const operations = [
                maximumCrypto.encryptMessageMaximum({ message: 'test1' }),
                maximumCrypto.setOPSECProfile('journalist'),
                maximumCrypto.getDashboardData(),
                maximumCrypto.getMaximumStats()
            ];

            const results = await Promise.all(operations);
            expect(results.length).toBe(4);
            expect(results[0].maximumProtection).toBe(true);
            expect(results[1].name).toBe('journalist');
            expect(results[2]).toBeDefined();
            expect(results[3]).toBeDefined();
        });
    });
}); 