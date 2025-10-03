# API Documentation
Last Updated: 04.06.2025

## Maximum Security Tier API

### Configuration

```typescript
interface MaximumConfig {
    // Core Features
    enablePostQuantum?: boolean;
    enableResourceMonitoring?: boolean;
    enablePatternAnalysis?: boolean;
    deferredInitialization?: boolean;
    enableLazyLoading?: boolean;

    // Post-Quantum Configuration
    postQuantumConfig?: {
        securityLevel: 'high' | 'maximum';
        kyberEnabled?: boolean;
        dilithiumEnabled?: boolean;
        hybridMode?: boolean;
    };

    // Resource Monitoring
    resourceMonitorConfig?: {
        updateInterval: number;
        maxHistorySize: number;
    };

    // Pattern Analysis
    patternAnalysisConfig?: {
        maxPatterns: number;
        minConfidence: number;
    };

    // Memory Management
    memoryManagement?: {
        maxMemoryUsage: number;
        enableMemoryMonitoring: boolean;
        cleanupInterval: number;
        historySizeLimit: number;
    };

    // OPSEC Profiles
    enableOPSECProfiles?: boolean;
    activeProfile?: string;
    customProfile?: OPSECProfile;

    // Dashboard
    enableDashboard?: boolean;
    dashboardUpdateInterval?: number;
    enableSecurityMetrics?: boolean;
    enablePerformanceMetrics?: boolean;
    enableTrafficMetrics?: boolean;
    enableSystemMetrics?: boolean;
    maxDashboardHistory?: number;
    dashboardRetentionPeriod?: number;
}

interface OPSECProfile {
    name: string;
    description: string;
    threatModel: 'moderate' | 'high' | 'critical' | 'custom';
    features: {
        metadataProtection: 'standard' | 'maximum' | 'extreme';
        trafficNormalization: 'moderate' | 'aggressive' | 'maximum';
        routingDiversity: 'medium' | 'high' | 'maximum';
        coverTraffic: 'moderate' | 'high' | 'maximum';
    };
}
```

### Core Methods

#### Initialization
```typescript
async initialize(): Promise<void>
```
Initializes the Maximum security tier with all configured features.

#### Encryption
```typescript
async encryptMessageMaximum(options: {
    message: string;
    metadata?: Record<string, any>;
}): Promise<{
    message: string;
    maximumProtection: boolean;
    routingPath: string;
    riskScore: number;
    protectionLayers: number;
}>
```
Encrypts a message with maximum security protection.

#### Decryption
```typescript
async decryptMessageMaximum(options: {
    message: string;
    metadata?: Record<string, any>;
}): Promise<{
    message: string;
    metadata: Record<string, any>;
    postAnalysis: any;
    maximumVerification: boolean;
}>
```
Decrypts a message with maximum security verification.

### OPSEC Profile Management

#### Set Profile
```typescript
async setOPSECProfile(profileName: string): Promise<OPSECProfile>
```
Sets the active OPSEC profile.

#### Get Current Profile
```typescript
getCurrentOPSECProfile(): OPSECProfile
```
Returns the current OPSEC profile configuration.

#### Create Custom Profile
```typescript
async createCustomOPSECProfile(name: string, config: Partial<OPSECProfile>): Promise<OPSECProfile>
```
Creates a new custom OPSEC profile.

#### Update Profile
```typescript
async updateOPSECProfile(name: string, updates: Partial<OPSECProfile>): Promise<OPSECProfile>
```
Updates an existing OPSEC profile.

#### Delete Profile
```typescript
async deleteOPSECProfile(name: string): Promise<void>
```
Deletes a custom OPSEC profile.

### Dashboard Management

#### Get Dashboard Data
```typescript
getDashboardData(category?: string, timeRange?: number): {
    security: Array<SecurityMetrics>;
    performance: Array<PerformanceMetrics>;
    traffic: Array<TrafficMetrics>;
    system: Array<SystemMetrics>;
    lastUpdate: number;
}
```
Retrieves dashboard data with optional category and time range filtering.

#### Update Dashboard
```typescript
async updateDashboard(): Promise<void>
```
Manually triggers a dashboard update.

### Metrics Interfaces

```typescript
interface SecurityMetrics {
    timestamp: number;
    riskScore: number;
    protectionLayers: number;
    postQuantumEnabled: boolean;
    opsecProfile: string;
    threatModel: string;
    activeProtections: {
        metadata: string;
        traffic: string;
        routing: string;
        cover: string;
    };
}

interface PerformanceMetrics {
    timestamp: number;
    memoryUsage: string;
    cpuIntensity: string;
    batteryImpact: string;
    storageUsage: string;
    operationLatency: number;
}

interface TrafficMetrics {
    timestamp: number;
    messageCount: number;
    patternCount: number;
    correlationCount: number;
    monitoringActive: boolean;
    lastAnalysis: number;
}

interface SystemMetrics {
    timestamp: number;
    uptime: number;
    memory: NodeJS.MemoryUsage;
    cpu: NodeJS.CpuUsage;
    activeComponents: {
        metadataProtection: boolean;
        trafficAnalyzer: boolean;
        trafficNormalizer: boolean;
        anonymousRouting: boolean;
        postQuantum: boolean;
    };
    systemLoad: {
        heapUsed: number;
        heapTotal: number;
        external: number;
        arrayBuffers: number;
    };
}
```

### Utility Methods

#### Get Stats
```typescript
async getMaximumStats(): Promise<{
    maximumFeatures: {
        correlationDatabaseSize: number;
        patternDatabaseSize: number;
        riskAnalysisHistoryLength: number;
        postQuantumEnabled: boolean;
        avgRiskScore: number;
        protectionLayers: number;
        opsecProfile: OPSECProfile;
    };
    resourceUsage: {
        memoryUsage: string;
        cpuIntensity: string;
        batteryImpact: string;
        storageUsage: string;
    };
}>
```
Returns comprehensive statistics about the Maximum tier.

#### Cleanup
```typescript
async destroy(): Promise<void>
```
Cleans up all resources and stops all monitoring.

### Error Handling

The Maximum tier uses the following error types:

```typescript
class MaximumCryptoError extends Error {
    constructor(message: string, code: string);
}

class OPSECProfileError extends MaximumCryptoError {
    constructor(message: string, profileName: string);
}

class DashboardError extends MaximumCryptoError {
    constructor(message: string, category?: string);
}
```

### Events

The Maximum tier emits the following events:

```typescript
interface MaximumCryptoEvents {
    'profileChanged': (profile: OPSECProfile) => void;
    'dashboardUpdated': (data: DashboardData) => void;
    'memoryWarning': (usage: number) => void;
    'securityAlert': (alert: SecurityAlert) => void;
    'componentStatus': (status: ComponentStatus) => void;
}
```

### Best Practices

1. **Initialization**
   - Always await the `initialize()` method
   - Configure features before initialization
   - Handle initialization errors

2. **OPSEC Profiles**
   - Choose appropriate profile for threat model
   - Monitor profile effectiveness
   - Regular profile review and updates

3. **Resource Management**
   - Monitor memory usage
   - Regular cleanup of old data
   - Handle memory warnings

4. **Error Handling**
   - Catch and handle specific error types
   - Implement fallback mechanisms
   - Log errors for analysis

5. **Event Handling**
   - Listen for important events
   - Implement appropriate responses
   - Monitor system health

### Examples

#### Basic Usage
```typescript
const maximumCrypto = new MaximumCrypto({
    enablePostQuantum: true,
    enableDashboard: true
});

await maximumCrypto.initialize();

const encrypted = await maximumCrypto.encryptMessageMaximum({
    message: 'sensitive data'
});
```

#### OPSEC Profile Management
```typescript
await maximumCrypto.setOPSECProfile('journalist');

const customProfile = await maximumCrypto.createCustomOPSECProfile('custom1', {
    name: 'Custom Profile',
    threatModel: 'high',
    features: {
        metadataProtection: 'maximum',
        trafficNormalization: 'aggressive'
    }
});
```

#### Dashboard Usage
```typescript
const dashboardData = maximumCrypto.getDashboardData('security', 3600000); // Last hour
console.log(dashboardData.security);
``` 