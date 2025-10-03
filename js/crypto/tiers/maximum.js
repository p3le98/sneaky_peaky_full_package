"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MaximumCrypto = void 0;

const enhanced_1 = require("./enhanced");
const advanced_traffic_analyzer_1 = require("../maximum/advanced-traffic-analyzer");
const sophisticated_metadata_protection_1 = require("../maximum/sophisticated-metadata-protection");
const multi_dimensional_normalizer_1 = require("../maximum/multi-dimensional-normalizer");
const optimal_anonymous_routing_1 = require("../maximum/optimal-anonymous-routing");

/**
 * Maximum Security Level Crypto Module
 *
 * Extends Enhanced tier with maximum sophistication features:
 * - Advanced Traffic Analysis Resistance with ML-style algorithms
 * - Sophisticated Multi-Layer Metadata Protection (3+ layers)
 * - Multi-Dimensional Traffic Normalization
 * - Optimal Anonymous Path Selection
 * - Post-Quantum Cryptography (Kyber, Dilithium)
 * - TensorFlow-based Pattern Analysis
 * - Full Tor Integration
 * 
 * Target Users: High-risk individuals requiring maximum protection
 * Resource Usage: ~200MB, High CPU, Significant Battery Impact
 */
class MaximumCrypto extends enhanced_1.EnhancedCrypto {
    constructor(config = {}) {
        super(config);
        
        // Maximum tier specific configurations
        this.maximumConfig = {
            // Advanced Traffic Analysis Resistance
            advancedAnalysis: {
                enabled: config.enableAdvancedAnalysis !== false,
                mlPatternDetection: config.enableMLPatterns !== false,
                correlationLearning: config.enableCorrelationLearning !== false,
                riskScoring: config.enableRiskScoring !== false,
                continuousMonitoring: config.enableContinuousMonitoring !== false,
                deferredInitialization: config.deferredInitialization !== false
            },
            
            // Sophisticated Metadata Protection
            sophisticatedMetadata: {
                enabled: config.enableSophisticatedMetadata !== false,
                maxLayers: config.maxMetadataLayers || 5,
                advancedDecoy: config.enableAdvancedDecoy !== false,
                patternObfuscation: config.enablePatternObfuscation !== false,
                correlationDisruption: config.enableAdvancedCorrelationDisruption !== false,
                correlationPrevention: {
                    enabled: config.enableCorrelationPrevention !== false,
                    preventionLevel: config.correlationPreventionLevel || 'advanced',
                    learningEnabled: config.enableCorrelationLearning !== false,
                    patternAnalysis: config.enablePatternAnalysis !== false,
                    adaptivePrevention: config.enableAdaptivePrevention !== false
                }
            },
            
            // Multi-Dimensional Traffic Normalization
            multiDimensionalNorm: {
                enabled: config.enableMultiDimensionalNorm !== false,
                statisticalNormalization: config.enableStatisticalNorm !== false,
                adaptiveNormalization: config.enableAdaptiveNorm !== false,
                intelligentBatching: config.enableIntelligentBatching !== false,
                systemAwareOptimization: config.enableSystemAware !== false
            },
            
            // Optimal Anonymous Routing
            optimalRouting: {
                enabled: config.enableOptimalRouting !== false,
                multiCriteriaOptimization: config.enableMultiCriteria !== false,
                geographicDiversity: config.enableGeoDiversity !== false,
                pathScoring: config.enablePathScoring !== false,
                realTimeOptimization: config.enableRealTimeOpt !== false
            },
            
            // Post-Quantum Cryptography
            postQuantum: {
                enabled: config.enablePostQuantum !== false,
                kyberEnabled: config.enableKyber !== false,
                dilithiumEnabled: config.enableDilithium !== false,
                hybridMode: config.enableHybridPQC !== false,
                lazyLoading: config.enableLazyLoading !== false
            },

            // Memory Management
            memoryManagement: {
                maxMemoryUsage: config.maxMemoryUsage || 400 * 1024 * 1024, // 400MB default
                enableMemoryMonitoring: config.enableMemoryMonitoring !== false,
                cleanupInterval: config.cleanupInterval || 300000, // 5 minutes
                historySizeLimit: config.historySizeLimit || 1000
            },

            // OPSEC Profiles
            opsecProfiles: {
                enabled: config.enableOPSECProfiles !== false,
                activeProfile: config.activeProfile || 'default',
                profiles: {
                    default: {
                        name: 'Default',
                        description: 'Balanced protection for general use',
                        threatModel: 'moderate',
                        features: {
                            metadataProtection: 'standard',
                            trafficNormalization: 'moderate',
                            routingDiversity: 'medium',
                            coverTraffic: 'moderate'
                        }
                    },
                    journalist: {
                        name: 'Journalist',
                        description: 'Enhanced protection for journalists and sources',
                        threatModel: 'high',
                        features: {
                            metadataProtection: 'maximum',
                            trafficNormalization: 'aggressive',
                            routingDiversity: 'high',
                            coverTraffic: 'high'
                        }
                    },
                    whistleblower: {
                        name: 'Whistleblower',
                        description: 'Maximum protection for whistleblowers',
                        threatModel: 'critical',
                        features: {
                            metadataProtection: 'extreme',
                            trafficNormalization: 'maximum',
                            routingDiversity: 'maximum',
                            coverTraffic: 'maximum'
                        }
                    },
                    custom: config.customProfile || {}
                }
            },

            // Dashboard Configuration
            dashboard: {
                enabled: config.enableDashboard !== false,
                updateInterval: config.dashboardUpdateInterval || 5000,
                metrics: {
                    security: config.enableSecurityMetrics !== false,
                    performance: config.enablePerformanceMetrics !== false,
                    traffic: config.enableTrafficMetrics !== false,
                    system: config.enableSystemMetrics !== false
                },
                history: {
                    maxDataPoints: config.maxDashboardHistory || 1000,
                    retentionPeriod: config.dashboardRetentionPeriod || 86400000 // 24 hours
                }
            }
        };

        // Initialize dashboard data
        this.dashboardData = {
            security: [],
            performance: [],
            traffic: [],
            system: [],
            lastUpdate: 0
        };

        // Initialize core components only
        this.initializeCoreComponents();
    }

    /**
     * Initialize only core components
     */
    initializeCoreComponents() {
        // Initialize only essential components
        this.initializeEssentialComponents();
        
        // Schedule deferred initialization if enabled
        if (this.maximumConfig.advancedAnalysis.deferredInitialization) {
            setTimeout(() => this.initializeDeferredComponents(), 5000);
        }

        // Start memory monitoring if enabled
        if (this.maximumConfig.memoryManagement.enableMemoryMonitoring) {
            this.startMemoryMonitoring();
        }
    }

    /**
     * Initialize essential components
     */
    initializeEssentialComponents() {
        // Initialize only the most critical components
        this.sophisticatedMetadataProtection = new sophisticated_metadata_protection_1.SophisticatedMetadataProtection({
            maxLayers: this.maximumConfig.sophisticatedMetadata.maxLayers,
            advancedDecoy: this.maximumConfig.sophisticatedMetadata.advancedDecoy,
            correlationPrevention: this.maximumConfig.sophisticatedMetadata.correlationPrevention
        });

        // Initialize correlation database with size limits
        this.correlationDatabase = new Map();
        this.patternDatabase = new Map();
        this.riskAnalysisHistory = [];
    }

    /**
     * Initialize deferred components
     */
    async initializeDeferredComponents() {
        // Initialize advanced traffic analyzer with lazy loading
        if (this.maximumConfig.advancedAnalysis.enabled) {
            this.advancedTrafficAnalyzer = new advanced_traffic_analyzer_1.AdvancedTrafficAnalyzer({
                enableMLPatterns: this.maximumConfig.advancedAnalysis.mlPatternDetection,
                enableCorrelationLearning: this.maximumConfig.advancedAnalysis.correlationLearning,
                riskScoringEnabled: this.maximumConfig.advancedAnalysis.riskScoring,
                maxHistorySize: this.maximumConfig.memoryManagement.historySizeLimit
            });
        }

        // Initialize multi-dimensional normalizer
        if (this.maximumConfig.multiDimensionalNorm.enabled) {
            this.multiDimensionalNormalizer = new multi_dimensional_normalizer_1.MultiDimensionalNormalizer({
                enableStatistical: this.maximumConfig.multiDimensionalNorm.statisticalNormalization,
                enableAdaptive: this.maximumConfig.multiDimensionalNorm.adaptiveNormalization
            });
        }

        // Initialize optimal routing
        if (this.maximumConfig.optimalRouting.enabled) {
            this.optimalAnonymousRouting = new optimal_anonymous_routing_1.OptimalAnonymousRouting({
                enableMultiCriteria: this.maximumConfig.optimalRouting.multiCriteriaOptimization,
                enableGeoDiversity: this.maximumConfig.optimalRouting.geographicDiversity
            });
        }

        // Initialize post-quantum crypto if enabled
        if (this.maximumConfig.postQuantum.enabled && this.maximumConfig.postQuantum.lazyLoading) {
            await this.initializePostQuantumCrypto();
        }
    }

    /**
     * Start memory monitoring
     */
    startMemoryMonitoring() {
        this.memoryMonitorInterval = setInterval(() => {
            this.checkMemoryUsage();
        }, this.maximumConfig.memoryManagement.cleanupInterval);
    }

    /**
     * Check and manage memory usage
     */
    checkMemoryUsage() {
        const currentMemory = process.memoryUsage().heapUsed;
        
        if (currentMemory > this.maximumConfig.memoryManagement.maxMemoryUsage) {
            this.performMemoryCleanup();
        }
    }

    /**
     * Perform memory cleanup
     */
    performMemoryCleanup() {
        // Clear old history entries
        if (this.riskAnalysisHistory.length > this.maximumConfig.memoryManagement.historySizeLimit) {
            this.riskAnalysisHistory = this.riskAnalysisHistory.slice(-this.maximumConfig.memoryManagement.historySizeLimit);
        }

        // Clear old correlation data
        if (this.correlationDatabase.size > 1000) {
            const entries = Array.from(this.correlationDatabase.entries());
            entries.sort((a, b) => b[1].lastSeen - a[1].lastSeen);
            this.correlationDatabase = new Map(entries.slice(0, 1000));
        }

        // Clear old pattern data
        if (this.patternDatabase.size > 1000) {
            const entries = Array.from(this.patternDatabase.entries());
            entries.sort((a, b) => b[1].lastSeen - a[1].lastSeen);
            this.patternDatabase = new Map(entries.slice(0, 1000));
        }

        // Force garbage collection if available
        if (global.gc) {
            global.gc();
        }
    }

    /**
     * Initialize dashboard
     */
    async initializeDashboard() {
        if (!this.maximumConfig.dashboard.enabled) return;

        // Start dashboard update interval
        this.dashboardInterval = setInterval(
            () => this.updateDashboard(),
            this.maximumConfig.dashboard.updateInterval
        );

        // Initial dashboard update
        await this.updateDashboard();
    }

    /**
     * Update dashboard data
     */
    async updateDashboard() {
        const timestamp = Date.now();

        // Collect security metrics
        if (this.maximumConfig.dashboard.metrics.security) {
            const securityMetrics = await this.collectSecurityMetrics();
            this.dashboardData.security.push({ timestamp, ...securityMetrics });
        }

        // Collect performance metrics
        if (this.maximumConfig.dashboard.metrics.performance) {
            const performanceMetrics = await this.collectPerformanceMetrics();
            this.dashboardData.performance.push({ timestamp, ...performanceMetrics });
        }

        // Collect traffic metrics
        if (this.maximumConfig.dashboard.metrics.traffic) {
            const trafficMetrics = await this.collectTrafficMetrics();
            this.dashboardData.traffic.push({ timestamp, ...trafficMetrics });
        }

        // Collect system metrics
        if (this.maximumConfig.dashboard.metrics.system) {
            const systemMetrics = await this.collectSystemMetrics();
            this.dashboardData.system.push({ timestamp, ...systemMetrics });
        }

        // Cleanup old data
        this.cleanupDashboardData();

        this.dashboardData.lastUpdate = timestamp;
    }

    /**
     * Collect security metrics
     */
    async collectSecurityMetrics() {
        const stats = await this.getMaximumStats();
        const profile = this.getCurrentOPSECProfile();

        return {
            riskScore: stats.maximumFeatures.avgRiskScore,
            protectionLayers: stats.maximumFeatures.protectionLayers,
            postQuantumEnabled: stats.maximumFeatures.postQuantumEnabled,
            opsecProfile: profile.name,
            threatModel: profile.threatModel,
            activeProtections: {
                metadata: this.sophisticatedMetadataProtection?.getProtectionLevel() || 'none',
                traffic: this.multiDimensionalNormalizer?.getNormalizationLevel() || 'none',
                routing: this.optimalAnonymousRouting?.getRoutingDiversity() || 'none',
                cover: this.advancedTrafficAnalyzer?.getCoverTrafficLevel() || 'none'
            }
        };
    }

    /**
     * Collect performance metrics
     */
    async collectPerformanceMetrics() {
        const stats = await this.getMaximumStats();
        
        return {
            memoryUsage: stats.resourceUsage.memoryUsage,
            cpuIntensity: stats.resourceUsage.cpuIntensity,
            batteryImpact: stats.resourceUsage.batteryImpact,
            storageUsage: stats.resourceUsage.storageUsage,
            operationLatency: await this.measureOperationLatency()
        };
    }

    /**
     * Collect traffic metrics
     */
    async collectTrafficMetrics() {
        if (!this.advancedTrafficAnalyzer) return {};

        const analyzer = this.advancedTrafficAnalyzer;
        const stats = analyzer.getStats();

        return {
            messageCount: stats.messageHistorySize,
            patternCount: stats.patternDatabaseSize,
            correlationCount: stats.correlationMatrixSize,
            monitoringActive: stats.continuousMonitoring,
            lastAnalysis: stats.lastAnalysisTime
        };
    }

    /**
     * Collect system metrics
     */
    async collectSystemMetrics() {
        return {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            cpu: process.cpuUsage(),
            activeComponents: this.getActiveComponents(),
            systemLoad: await this.getSystemLoad()
        };
    }

    /**
     * Cleanup old dashboard data
     */
    cleanupDashboardData() {
        const cutoff = Date.now() - this.maximumConfig.dashboard.history.retentionPeriod;
        const maxPoints = this.maximumConfig.dashboard.history.maxDataPoints;

        for (const category in this.dashboardData) {
            if (Array.isArray(this.dashboardData[category])) {
                this.dashboardData[category] = this.dashboardData[category]
                    .filter(point => point.timestamp > cutoff)
                    .slice(-maxPoints);
            }
        }
    }

    /**
     * Get dashboard data
     */
    getDashboardData(category = null, timeRange = null) {
        if (category && !this.dashboardData[category]) {
            throw new Error(`Invalid dashboard category: ${category}`);
        }

        let data = category ? this.dashboardData[category] : this.dashboardData;
        
        if (timeRange) {
            const cutoff = Date.now() - timeRange;
            if (Array.isArray(data)) {
                data = data.filter(point => point.timestamp > cutoff);
            } else {
                for (const key in data) {
                    if (Array.isArray(data[key])) {
                        data[key] = data[key].filter(point => point.timestamp > cutoff);
                    }
                }
            }
        }

        return data;
    }

    /**
     * Measure operation latency
     */
    async measureOperationLatency() {
        const start = process.hrtime();
        await this.encryptMessageMaximum({ message: 'test' });
        const [seconds, nanoseconds] = process.hrtime(start);
        return seconds * 1000 + nanoseconds / 1000000; // Convert to milliseconds
    }

    /**
     * Get active components
     */
    getActiveComponents() {
        return {
            metadataProtection: !!this.sophisticatedMetadataProtection,
            trafficAnalyzer: !!this.advancedTrafficAnalyzer,
            trafficNormalizer: !!this.multiDimensionalNormalizer,
            anonymousRouting: !!this.optimalAnonymousRouting,
            postQuantum: this.maximumConfig.postQuantum.enabled
        };
    }

    /**
     * Get system load
     */
    async getSystemLoad() {
        // Simplified system load calculation
        const memoryUsage = process.memoryUsage();
        return {
            heapUsed: memoryUsage.heapUsed,
            heapTotal: memoryUsage.heapTotal,
            external: memoryUsage.external,
            arrayBuffers: memoryUsage.arrayBuffers
        };
    }

    /**
     * Initialize maximum crypto features
     */
    async initialize() {
        await super.initialize();
        
        // Initialize maximum-specific components
        await this.advancedTrafficAnalyzer.initialize();
        await this.sophisticatedMetadataProtection.initialize();
        await this.multiDimensionalNormalizer.initialize();
        await this.optimalAnonymousRouting.initialize();
        
        // Initialize post-quantum cryptography if enabled
        if (this.maximumConfig.postQuantum.enabled) {
            await this.initializePostQuantumCrypto();
        }
        
        // Initialize dashboard if enabled
        if (this.maximumConfig.dashboard.enabled) {
            await this.initializeDashboard();
        }
        
        console.log('Maximum Crypto initialized with maximum sophistication features');
        console.log('- Advanced Traffic Analysis Resistance: ML-style pattern detection');
        console.log('- Sophisticated Metadata Protection: Multi-layer (3+ layers)');
        console.log('- Multi-Dimensional Traffic Normalization: Statistical & adaptive');
        console.log('- Optimal Anonymous Routing: Multi-criteria path optimization');
        console.log('- Resource usage: ~200MB, High CPU, Significant battery impact');
    }

    /**
     * Encrypt message with maximum security protection
     */
    async encryptMessageMaximum(options) {
        // Perform advanced traffic analysis before encryption
        const analysisResult = await this.advancedTrafficAnalyzer.analyzePreEncryption(options);
        
        // Apply sophisticated metadata protection (3+ layers)
        const sophisticatedMetadata = await this.sophisticatedMetadataProtection.protect(
            options.metadata || {}, 
            { 
                layers: this.maximumConfig.sophisticatedMetadata.maxLayers,
                enableAdvancedDecoy: this.maximumConfig.sophisticatedMetadata.advancedDecoy
            }
        );
        
        // Apply multi-dimensional traffic normalization
        const normalizedOptions = await this.multiDimensionalNormalizer.normalize({
            ...options,
            metadata: sophisticatedMetadata,
            analysisResult
        });
        
        // Select optimal anonymous routing path
        const routingPath = await this.optimalAnonymousRouting.selectOptimalPath(
            options.recipientId || this.defaultChatId,
            { 
                securityLevel: 'maximum',
                diversityRequired: true,
                latencyTolerance: 'high'
            }
        );
        
        // Use Enhanced tier's encryption with maximum protection layers
        const encryptedResult = await super.encryptMessageEnhanced({
            ...normalizedOptions,
            routingPath,
            privacyLevel: 'maximum'
        });
        
        // Record interaction for correlation learning
        await this.recordInteractionForLearning(options, encryptedResult, analysisResult);
        
        return {
            ...encryptedResult,
            maximumProtection: true,
            routingPath: routingPath.obfuscated,
            riskScore: analysisResult.riskScore,
            protectionLayers: this.maximumConfig.sophisticatedMetadata.maxLayers
        };
    }

    /**
     * Decrypt message with maximum security verification
     */
    async decryptMessageMaximum(options) {
        // Use Enhanced tier's decryption
        const decryptResult = await super.decryptMessageEnhanced(options);
        
        // Apply sophisticated metadata unprotection
        const originalMetadata = await this.sophisticatedMetadataProtection.unprotect(
            decryptResult.metadata,
            { layers: this.maximumConfig.sophisticatedMetadata.maxLayers }
        );
        
        // Perform post-decryption analysis
        const postAnalysis = await this.advancedTrafficAnalyzer.analyzePostDecryption(decryptResult);
        
        return {
            ...decryptResult,
            metadata: originalMetadata,
            postAnalysis,
            maximumVerification: true
        };
    }

    /**
     * Initialize post-quantum cryptography
     */
    async initializePostQuantumCrypto() {
        try {
            if (this.maximumConfig.postQuantum.kyberEnabled) {
                const { Kyber } = require('../algorithms/kyber');
                this.kyber = new Kyber();
                await this.kyber.initialize();
            }
            
            if (this.maximumConfig.postQuantum.dilithiumEnabled) {
                const { Dilithium } = require('../algorithms/dilithium');
                this.dilithium = new Dilithium();
                await this.dilithium.initialize();
            }
            
            console.log('Post-quantum cryptography initialized');
        } catch (error) {
            console.warn('Post-quantum cryptography not available:', error.message);
        }
    }

    /**
     * Record interaction for correlation learning
     */
    async recordInteractionForLearning(options, result, analysis) {
        const interaction = {
            timestamp: Date.now(),
            messageSize: JSON.stringify(options.message).length,
            metadataComplexity: Object.keys(options.metadata || {}).length,
            riskScore: analysis.riskScore,
            protectionLayers: this.maximumConfig.sophisticatedMetadata.maxLayers,
            outcome: 'encrypted'
        };
        
        this.riskAnalysisHistory.push(interaction);
        
        // Keep only recent history (last 1000 interactions)
        if (this.riskAnalysisHistory.length > 1000) {
            this.riskAnalysisHistory = this.riskAnalysisHistory.slice(-1000);
        }
        
        // Update correlation learning
        await this.updateCorrelationLearning(interaction);
    }

    /**
     * Update correlation learning database
     */
    async updateCorrelationLearning(interaction) {
        const pattern = this.extractInteractionPattern(interaction);
        const patternKey = this.generatePatternKey(pattern);
        
        if (!this.correlationDatabase.has(patternKey)) {
            this.correlationDatabase.set(patternKey, {
                count: 0,
                avgRiskScore: 0,
                lastSeen: 0,
                variations: []
            });
        }
        
        const existing = this.correlationDatabase.get(patternKey);
        existing.count++;
        existing.avgRiskScore = (existing.avgRiskScore * (existing.count - 1) + interaction.riskScore) / existing.count;
        existing.lastSeen = interaction.timestamp;
        existing.variations.push({
            riskScore: interaction.riskScore,
            timestamp: interaction.timestamp
        });
        
        // Keep only recent variations
        if (existing.variations.length > 50) {
            existing.variations = existing.variations.slice(-50);
        }
    }

    /**
     * Extract pattern from interaction
     */
    extractInteractionPattern(interaction) {
        return {
            sizeCategory: this.categorizeSizeForPattern(interaction.messageSize),
            timeOfDay: new Date(interaction.timestamp).getHours(),
            riskCategory: this.categorizeRisk(interaction.riskScore),
            complexityLevel: this.categorizeComplexity(interaction.metadataComplexity)
        };
    }

    /**
     * Generate pattern key for correlation database
     */
    generatePatternKey(pattern) {
        return `${pattern.sizeCategory}_${pattern.timeOfDay}_${pattern.riskCategory}_${pattern.complexityLevel}`;
    }

    /**
     * Categorize size for pattern analysis
     */
    categorizeSizeForPattern(size) {
        if (size < 100) return 'tiny';
        if (size < 1000) return 'small';
        if (size < 10000) return 'medium';
        if (size < 100000) return 'large';
        return 'huge';
    }

    /**
     * Categorize risk level
     */
    categorizeRisk(riskScore) {
        if (riskScore <= 2) return 'low';
        if (riskScore <= 5) return 'medium';
        if (riskScore <= 8) return 'high';
        return 'critical';
    }

    /**
     * Categorize complexity level
     */
    categorizeComplexity(complexity) {
        if (complexity <= 2) return 'simple';
        if (complexity <= 5) return 'moderate';
        if (complexity <= 10) return 'complex';
        return 'sophisticated';
    }

    /**
     * Get maximum security statistics
     */
    async getMaximumStats() {
        const enhancedStats = await super.getEnhancedStats();
        
        return {
            ...enhancedStats,
            maximumFeatures: {
                correlationDatabaseSize: this.correlationDatabase.size,
                patternDatabaseSize: this.patternDatabase.size,
                riskAnalysisHistoryLength: this.riskAnalysisHistory.length,
                postQuantumEnabled: this.maximumConfig.postQuantum.enabled,
                avgRiskScore: this.calculateAverageRiskScore(),
                protectionLayers: this.maximumConfig.sophisticatedMetadata.maxLayers,
                opsecProfile: this.getCurrentOPSECProfile()
            },
            resourceUsage: {
                memoryUsage: '~200MB',
                cpuIntensity: 'High',
                batteryImpact: 'Significant',
                storageUsage: '~50MB for databases'
            }
        };
    }

    /**
     * Calculate average risk score from recent interactions
     */
    calculateAverageRiskScore() {
        if (this.riskAnalysisHistory.length === 0) return 0;
        
        const recentInteractions = this.riskAnalysisHistory.slice(-100); // Last 100 interactions
        const totalRisk = recentInteractions.reduce((sum, interaction) => sum + interaction.riskScore, 0);
        
        return totalRisk / recentInteractions.length;
    }

    /**
     * Cleanup maximum security resources
     */
    async destroy() {
        // Clear dashboard interval
        if (this.dashboardInterval) {
            clearInterval(this.dashboardInterval);
        }

        // Clear dashboard data
        this.dashboardData = {
            security: [],
            performance: [],
            traffic: [],
            system: [],
            lastUpdate: 0
        };

        await super.destroy();
        
        // Cleanup maximum-specific resources
        if (this.advancedTrafficAnalyzer) {
            await this.advancedTrafficAnalyzer.destroy();
        }
        
        if (this.sophisticatedMetadataProtection) {
            await this.sophisticatedMetadataProtection.destroy();
        }
        
        if (this.multiDimensionalNormalizer) {
            await this.multiDimensionalNormalizer.destroy();
        }
        
        if (this.optimalAnonymousRouting) {
            await this.optimalAnonymousRouting.destroy();
        }
        
        // Clear databases
        this.correlationDatabase.clear();
        this.patternDatabase.clear();
        this.riskAnalysisHistory.length = 0;
        
        console.log('Maximum Crypto destroyed and resources cleaned up');
    }

    /**
     * Set active OPSEC profile
     */
    async setOPSECProfile(profileName) {
        if (!this.maximumConfig.opsecProfiles.profiles[profileName]) {
            throw new Error(`OPSEC profile '${profileName}' not found`);
        }

        this.maximumConfig.opsecProfiles.activeProfile = profileName;
        const profile = this.maximumConfig.opsecProfiles.profiles[profileName];

        // Apply profile settings
        await this.applyOPSECProfile(profile);
        
        console.log(`OPSEC profile set to: ${profile.name}`);
        return profile;
    }

    /**
     * Apply OPSEC profile settings
     */
    async applyOPSECProfile(profile) {
        // Update metadata protection
        if (this.sophisticatedMetadataProtection) {
            await this.sophisticatedMetadataProtection.setProtectionLevel(
                profile.features.metadataProtection
            );
        }

        // Update traffic normalization
        if (this.multiDimensionalNormalizer) {
            await this.multiDimensionalNormalizer.setNormalizationLevel(
                profile.features.trafficNormalization
            );
        }

        // Update routing settings
        if (this.optimalAnonymousRouting) {
            await this.optimalAnonymousRouting.setRoutingDiversity(
                profile.features.routingDiversity
            );
        }

        // Update cover traffic
        if (this.advancedTrafficAnalyzer) {
            await this.advancedTrafficAnalyzer.setCoverTrafficLevel(
                profile.features.coverTraffic
            );
        }
    }

    /**
     * Get current OPSEC profile
     */
    getCurrentOPSECProfile() {
        const profileName = this.maximumConfig.opsecProfiles.activeProfile;
        return {
            ...this.maximumConfig.opsecProfiles.profiles[profileName],
            name: profileName
        };
    }

    /**
     * Create custom OPSEC profile
     */
    async createCustomOPSECProfile(name, config) {
        if (this.maximumConfig.opsecProfiles.profiles[name]) {
            throw new Error(`OPSEC profile '${name}' already exists`);
        }

        this.maximumConfig.opsecProfiles.profiles[name] = {
            name: config.name || name,
            description: config.description || 'Custom OPSEC profile',
            threatModel: config.threatModel || 'custom',
            features: {
                metadataProtection: config.features?.metadataProtection || 'standard',
                trafficNormalization: config.features?.trafficNormalization || 'moderate',
                routingDiversity: config.features?.routingDiversity || 'medium',
                coverTraffic: config.features?.coverTraffic || 'moderate'
            }
        };

        return this.maximumConfig.opsecProfiles.profiles[name];
    }

    /**
     * Update OPSEC profile
     */
    async updateOPSECProfile(name, updates) {
        if (!this.maximumConfig.opsecProfiles.profiles[name]) {
            throw new Error(`OPSEC profile '${name}' not found`);
        }

        const profile = this.maximumConfig.opsecProfiles.profiles[name];
        
        // Update profile configuration
        Object.assign(profile, updates);
        
        // If this is the active profile, apply updates
        if (this.maximumConfig.opsecProfiles.activeProfile === name) {
            await this.applyOPSECProfile(profile);
        }

        return profile;
    }

    /**
     * Delete OPSEC profile
     */
    async deleteOPSECProfile(name) {
        if (name === 'default' || name === 'journalist' || name === 'whistleblower') {
            throw new Error(`Cannot delete built-in OPSEC profile '${name}'`);
        }

        if (!this.maximumConfig.opsecProfiles.profiles[name]) {
            throw new Error(`OPSEC profile '${name}' not found`);
        }

        // If deleting active profile, switch to default
        if (this.maximumConfig.opsecProfiles.activeProfile === name) {
            await this.setOPSECProfile('default');
        }

        delete this.maximumConfig.opsecProfiles.profiles[name];
    }
}

exports.MaximumCrypto = MaximumCrypto; 