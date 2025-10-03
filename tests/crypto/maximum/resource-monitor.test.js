"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { ResourceMonitor } = require('../../../js/crypto/maximum/resource-monitor');

describe('ResourceMonitor', () => {
    let monitor;
    
    beforeEach(async () => {
        monitor = new ResourceMonitor({
            updateInterval: 100, // 100ms for testing
            maxHistorySize: 10, // 10 entries for testing
            alertThresholds: {
                cpu: 80,
                memory: 70,
                network: 1000000,
                battery: 20
            },
            enableAlerts: true
        });
        
        await monitor.initialize();
    });
    
    afterEach(async () => {
        await monitor.destroy();
    });
    
    describe('Initialization', () => {
        it('should initialize with correct configuration', () => {
            expect(monitor.config.updateInterval).toBe(100);
            expect(monitor.config.maxHistorySize).toBe(10);
            expect(monitor.config.alertThresholds.cpu).toBe(80);
            expect(monitor.config.alertThresholds.memory).toBe(70);
            expect(monitor.config.alertThresholds.network).toBe(1000000);
            expect(monitor.config.alertThresholds.battery).toBe(20);
            expect(monitor.config.enableAlerts).toBe(true);
        });
        
        it('should start monitoring after initialization', () => {
            expect(monitor.isMonitoring).toBe(true);
            expect(monitor.monitorInterval).toBeDefined();
        });
    });
    
    describe('Resource Monitoring', () => {
        it('should update CPU metrics', async () => {
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(monitor.metrics.cpu.current).toBeDefined();
            expect(monitor.metrics.cpu.history.length).toBeGreaterThan(0);
        });
        
        it('should update memory metrics', async () => {
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(monitor.metrics.memory.current).toBeDefined();
            expect(monitor.metrics.memory.history.length).toBeGreaterThan(0);
        });
        
        it('should update network metrics', async () => {
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(monitor.metrics.network.current).toBeDefined();
            expect(monitor.metrics.network.history.length).toBeGreaterThan(0);
        });
        
        it('should update battery metrics', async () => {
            await new Promise(resolve => setTimeout(resolve, 200));
            
            expect(monitor.metrics.battery.current).toBeDefined();
            expect(monitor.metrics.battery.history.length).toBeGreaterThan(0);
        });
    });
    
    describe('Component Metrics', () => {
        it('should register component metrics', () => {
            const componentId = 'test-component';
            const metrics = {
                operations: 0,
                errors: 0
            };
            
            monitor.registerComponent(componentId, metrics);
            
            const component = monitor.getComponentMetrics(componentId);
            expect(component).toBeDefined();
            expect(component.metrics).toEqual(metrics);
        });
        
        it('should update component metrics', () => {
            const componentId = 'test-component';
            monitor.registerComponent(componentId);
            
            const metrics = {
                operations: 5,
                errors: 1
            };
            
            monitor.updateComponentMetrics(componentId, metrics);
            
            const component = monitor.getComponentMetrics(componentId);
            expect(component.metrics).toEqual(metrics);
            expect(component.history.length).toBe(1);
        });
    });
    
    describe('Alerts', () => {
        it('should generate alerts for high CPU usage', async () => {
            // Mock high CPU usage
            monitor.metrics.cpu.current = 90;
            monitor.checkAlerts();
            
            const alerts = monitor.getActiveAlerts();
            expect(alerts.some(alert => alert.type === 'high_cpu')).toBe(true);
        });
        
        it('should generate alerts for high memory usage', async () => {
            // Mock high memory usage
            monitor.metrics.memory.current = 80;
            monitor.checkAlerts();
            
            const alerts = monitor.getActiveAlerts();
            expect(alerts.some(alert => alert.type === 'high_memory')).toBe(true);
        });
        
        it('should generate alerts for high network usage', async () => {
            // Mock high network usage
            monitor.metrics.network.current = 2000000;
            monitor.checkAlerts();
            
            const alerts = monitor.getActiveAlerts();
            expect(alerts.some(alert => alert.type === 'high_network')).toBe(true);
        });
        
        it('should generate alerts for high battery impact', async () => {
            // Mock high battery impact
            monitor.metrics.battery.current = 30;
            monitor.checkAlerts();
            
            const alerts = monitor.getActiveAlerts();
            expect(alerts.some(alert => alert.type === 'high_battery')).toBe(true);
        });
        
        it('should clear alerts', () => {
            // Generate some alerts
            monitor.metrics.cpu.current = 90;
            monitor.metrics.memory.current = 80;
            monitor.checkAlerts();
            
            // Clear alerts
            monitor.clearAlerts();
            
            const alerts = monitor.getActiveAlerts();
            expect(alerts.length).toBe(0);
        });
    });
    
    describe('Statistics', () => {
        it('should calculate resource statistics', async () => {
            // Add some history
            monitor.metrics.cpu.history = [
                { value: 50, timestamp: Date.now() - 2000 },
                { value: 60, timestamp: Date.now() - 1000 },
                { value: 70, timestamp: Date.now() }
            ];
            
            const stats = monitor.getStats();
            
            expect(stats.cpu.current).toBeDefined();
            expect(stats.cpu.average).toBe(60);
            expect(stats.cpu.peak).toBe(70);
        });
        
        it('should handle empty history', () => {
            const stats = monitor.getStats();
            
            expect(stats.cpu.average).toBe(0);
            expect(stats.cpu.peak).toBe(0);
        });
    });
    
    describe('Resource Management', () => {
        it('should stop monitoring on destroy', async () => {
            await monitor.destroy();
            
            expect(monitor.isMonitoring).toBe(false);
            expect(monitor.monitorInterval).toBeNull();
        });
        
        it('should clear component metrics on destroy', async () => {
            monitor.registerComponent('test-component');
            
            await monitor.destroy();
            
            expect(monitor.componentMetrics.size).toBe(0);
        });
    });
}); 