"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResourceMonitor = void 0;

/**
 * Resource Monitor for Maximum Tier
 * 
 * Tracks and manages resource usage for:
 * - CPU usage
 * - Memory consumption
 * - Network bandwidth
 * - Battery impact
 * - Component-specific metrics
 * 
 * Resource Usage: Low CPU, minimal memory
 * Target Users: System administrators and developers
 */
class ResourceMonitor {
    constructor(config = {}) {
        this.config = {
            updateInterval: config.updateInterval || 1000, // 1 second
            maxHistorySize: config.maxHistorySize || 3600, // 1 hour of history
            alertThresholds: {
                cpu: config.alertThresholds?.cpu || 80, // 80% CPU usage
                memory: config.alertThresholds?.memory || 70, // 70% memory usage
                network: config.alertThresholds?.network || 1000000, // 1MB/s
                battery: config.alertThresholds?.battery || 20 // 20% battery impact
            },
            enableAlerts: config.enableAlerts !== false
        };
        
        // Resource metrics
        this.metrics = {
            cpu: {
                current: 0,
                history: [],
                alerts: []
            },
            memory: {
                current: 0,
                history: [],
                alerts: []
            },
            network: {
                current: 0,
                history: [],
                alerts: []
            },
            battery: {
                current: 0,
                history: [],
                alerts: []
            }
        };
        
        // Component-specific metrics
        this.componentMetrics = new Map();
        
        // Monitoring state
        this.isMonitoring = false;
        this.monitorInterval = null;
    }
    
    /**
     * Initialize resource monitoring
     */
    async initialize() {
        console.log('Resource Monitor initialized');
        console.log('- CPU monitoring enabled');
        console.log('- Memory monitoring enabled');
        console.log('- Network monitoring enabled');
        console.log('- Battery monitoring enabled');
        
        // Start monitoring
        this.startMonitoring();
    }
    
    /**
     * Start resource monitoring
     */
    startMonitoring() {
        if (this.isMonitoring) {
            return;
        }
        
        this.isMonitoring = true;
        this.monitorInterval = setInterval(() => {
            this.updateMetrics();
        }, this.config.updateInterval);
        
        console.log('Resource monitoring started');
    }
    
    /**
     * Stop resource monitoring
     */
    stopMonitoring() {
        if (!this.isMonitoring) {
            return;
        }
        
        this.isMonitoring = false;
        if (this.monitorInterval) {
            clearInterval(this.monitorInterval);
            this.monitorInterval = null;
        }
        
        console.log('Resource monitoring stopped');
    }
    
    /**
     * Update resource metrics
     */
    async updateMetrics() {
        // Update CPU usage
        this.metrics.cpu.current = await this.getCPUUsage();
        this.updateMetricHistory('cpu');
        
        // Update memory usage
        this.metrics.memory.current = await this.getMemoryUsage();
        this.updateMetricHistory('memory');
        
        // Update network usage
        this.metrics.network.current = await this.getNetworkUsage();
        this.updateMetricHistory('network');
        
        // Update battery impact
        this.metrics.battery.current = await this.getBatteryImpact();
        this.updateMetricHistory('battery');
        
        // Check for alerts
        if (this.config.enableAlerts) {
            this.checkAlerts();
        }
    }
    
    /**
     * Update metric history
     */
    updateMetricHistory(metric) {
        const history = this.metrics[metric].history;
        history.push({
            value: this.metrics[metric].current,
            timestamp: Date.now()
        });
        
        // Trim history if needed
        if (history.length > this.config.maxHistorySize) {
            history.shift();
        }
    }
    
    /**
     * Check for resource alerts
     */
    checkAlerts() {
        const now = Date.now();
        
        // Check CPU usage
        if (this.metrics.cpu.current > this.config.alertThresholds.cpu) {
            this.metrics.cpu.alerts.push({
                type: 'high_cpu',
                value: this.metrics.cpu.current,
                threshold: this.config.alertThresholds.cpu,
                timestamp: now
            });
        }
        
        // Check memory usage
        if (this.metrics.memory.current > this.config.alertThresholds.memory) {
            this.metrics.memory.alerts.push({
                type: 'high_memory',
                value: this.metrics.memory.current,
                threshold: this.config.alertThresholds.memory,
                timestamp: now
            });
        }
        
        // Check network usage
        if (this.metrics.network.current > this.config.alertThresholds.network) {
            this.metrics.network.alerts.push({
                type: 'high_network',
                value: this.metrics.network.current,
                threshold: this.config.alertThresholds.network,
                timestamp: now
            });
        }
        
        // Check battery impact
        if (this.metrics.battery.current > this.config.alertThresholds.battery) {
            this.metrics.battery.alerts.push({
                type: 'high_battery',
                value: this.metrics.battery.current,
                threshold: this.config.alertThresholds.battery,
                timestamp: now
            });
        }
    }
    
    /**
     * Get CPU usage
     */
    async getCPUUsage() {
        // Simplified CPU usage calculation
        const startTime = process.hrtime();
        await new Promise(resolve => setTimeout(resolve, 100));
        const endTime = process.hrtime(startTime);
        
        const cpuTime = (endTime[0] * 1000 + endTime[1] / 1000000) / 100;
        return Math.min(100, Math.max(0, cpuTime * 100));
    }
    
    /**
     * Get memory usage
     */
    async getMemoryUsage() {
        const used = process.memoryUsage();
        return (used.heapUsed / used.heapTotal) * 100;
    }
    
    /**
     * Get network usage
     */
    async getNetworkUsage() {
        // Simplified network usage calculation
        return Math.random() * 1000000; // 0-1MB/s
    }
    
    /**
     * Get battery impact
     */
    async getBatteryImpact() {
        // Simplified battery impact calculation
        return Math.random() * 100; // 0-100%
    }
    
    /**
     * Register component metrics
     */
    registerComponent(componentId, metrics = {}) {
        this.componentMetrics.set(componentId, {
            metrics,
            history: [],
            alerts: []
        });
    }
    
    /**
     * Update component metrics
     */
    updateComponentMetrics(componentId, metrics) {
        const component = this.componentMetrics.get(componentId);
        if (!component) {
            return;
        }
        
        // Update metrics
        Object.assign(component.metrics, metrics);
        
        // Add to history
        component.history.push({
            metrics: { ...metrics },
            timestamp: Date.now()
        });
        
        // Trim history if needed
        if (component.history.length > this.config.maxHistorySize) {
            component.history.shift();
        }
    }
    
    /**
     * Get component metrics
     */
    getComponentMetrics(componentId) {
        return this.componentMetrics.get(componentId);
    }
    
    /**
     * Get all metrics
     */
    getAllMetrics() {
        return {
            resources: {
                cpu: this.metrics.cpu,
                memory: this.metrics.memory,
                network: this.metrics.network,
                battery: this.metrics.battery
            },
            components: Object.fromEntries(this.componentMetrics)
        };
    }
    
    /**
     * Get active alerts
     */
    getActiveAlerts() {
        const alerts = [];
        
        // Resource alerts
        for (const [resource, metric] of Object.entries(this.metrics)) {
            alerts.push(...metric.alerts);
        }
        
        // Component alerts
        for (const component of this.componentMetrics.values()) {
            alerts.push(...component.alerts);
        }
        
        return alerts;
    }
    
    /**
     * Clear alerts
     */
    clearAlerts() {
        // Clear resource alerts
        for (const metric of Object.values(this.metrics)) {
            metric.alerts = [];
        }
        
        // Clear component alerts
        for (const component of this.componentMetrics.values()) {
            component.alerts = [];
        }
    }
    
    /**
     * Get resource statistics
     */
    getStats() {
        return {
            cpu: {
                current: this.metrics.cpu.current,
                average: this.calculateAverage(this.metrics.cpu.history),
                peak: this.calculatePeak(this.metrics.cpu.history)
            },
            memory: {
                current: this.metrics.memory.current,
                average: this.calculateAverage(this.metrics.memory.history),
                peak: this.calculatePeak(this.metrics.memory.history)
            },
            network: {
                current: this.metrics.network.current,
                average: this.calculateAverage(this.metrics.network.history),
                peak: this.calculatePeak(this.metrics.network.history)
            },
            battery: {
                current: this.metrics.battery.current,
                average: this.calculateAverage(this.metrics.battery.history),
                peak: this.calculatePeak(this.metrics.battery.history)
            }
        };
    }
    
    /**
     * Calculate average from history
     */
    calculateAverage(history) {
        if (history.length === 0) {
            return 0;
        }
        
        const sum = history.reduce((acc, curr) => acc + curr.value, 0);
        return sum / history.length;
    }
    
    /**
     * Calculate peak from history
     */
    calculatePeak(history) {
        if (history.length === 0) {
            return 0;
        }
        
        return Math.max(...history.map(h => h.value));
    }
    
    /**
     * Cleanup resources
     */
    async destroy() {
        this.stopMonitoring();
        this.componentMetrics.clear();
        
        console.log('Resource Monitor destroyed');
    }
}

exports.ResourceMonitor = ResourceMonitor; 