/**
 * Security Policy Manager
 * 
 * Manages security policies related to cryptographic requirements,
 * with special focus on quantum-resistant security requirements.
 */

import { DeviceOptimizer } from '../performance/device-optimizer';

/**
 * Security policy severity levels
 */
export enum PolicySeverity {
  // Suggestions that improve security but aren't mandatory
  RECOMMENDATION = 'recommendation',
  
  // Important security concerns, but not critical
  WARNING = 'warning',
  
  // Critical security requirements
  CRITICAL = 'critical',
  
  // Enforced policy that must be met
  ENFORCED = 'enforced'
}

/**
 * Security policy types
 */
export enum PolicyType {
  // Quantum-resistant cryptography requirements
  QUANTUM_RESISTANCE = 'quantum_resistance',
  
  // Key size requirements
  KEY_SIZE = 'key_size',
  
  // Authentication policies
  AUTHENTICATION = 'authentication',
  
  // Session policies (rekeying, lifetime, etc.)
  SESSION = 'session',
  
  // Message integrity policies
  MESSAGE_INTEGRITY = 'message_integrity',
  
  // Forward secrecy policies
  FORWARD_SECRECY = 'forward_secrecy'
}

/**
 * Security policy definition
 */
export interface SecurityPolicy {
  id: string;
  name: string;
  description: string;
  type: PolicyType;
  severity: PolicySeverity;
  required: boolean;
  enabled: boolean;
}

/**
 * Quantum security policy definition
 */
export interface QuantumSecurityPolicy extends SecurityPolicy {
  type: PolicyType.QUANTUM_RESISTANCE;
  requireQuantumResistance: boolean;
  algorithm: string;
  minKeySize: number;
}

/**
 * Security policy compliance check result
 */
export interface PolicyComplianceResult {
  compliant: boolean;
  policies: {
    [policyId: string]: {
      compliant: boolean;
      policy: SecurityPolicy;
      details?: string;
    };
  };
  requiresUpgrade: boolean;
  upgradePath?: string;
}

/**
 * Security Policy Manager
 * 
 * Manages security policies and enforces them across the application
 */
export class SecurityPolicyManager {
  private policies: Map<string, SecurityPolicy> = new Map();
  private deviceOptimizer: DeviceOptimizer;
  private uiCallbacks: Map<string, (state: any) => void> = new Map();
  
  constructor() {
    this.deviceOptimizer = new DeviceOptimizer();
    this.initializePolicies();
  }
  
  /**
   * Initialize default security policies
   */
  private initializePolicies(): void {
    // Quantum resistance policies
    this.addPolicy({
      id: 'quantum_resistance_basic',
      name: 'Basic Quantum Resistance',
      description: 'Enable basic protections against quantum computing attacks',
      type: PolicyType.QUANTUM_RESISTANCE,
      severity: PolicySeverity.WARNING,
      required: false,
      enabled: true,
      requireQuantumResistance: true,
      algorithm: 'kyber',
      minKeySize: 768
    } as QuantumSecurityPolicy);
    
    this.addPolicy({
      id: 'quantum_resistance_strict',
      name: 'Strict Quantum Resistance',
      description: 'Enforce quantum-resistant cryptography for all communications',
      type: PolicyType.QUANTUM_RESISTANCE,
      severity: PolicySeverity.CRITICAL,
      required: false,
      enabled: false,
      requireQuantumResistance: true,
      algorithm: 'kyber',
      minKeySize: 1024
    } as QuantumSecurityPolicy);
    
    this.addPolicy({
      id: 'session_rekeying',
      name: 'Regular Session Rekeying',
      description: 'Rekey sessions regularly to limit exposure',
      type: PolicyType.SESSION,
      severity: PolicySeverity.WARNING,
      required: true,
      enabled: true
    });
    
    this.addPolicy({
      id: 'forward_secrecy',
      name: 'Forward Secrecy',
      description: 'Ensure message history cannot be decrypted if keys are compromised',
      type: PolicyType.FORWARD_SECRECY,
      severity: PolicySeverity.ENFORCED,
      required: true,
      enabled: true
    });
  }
  
  /**
   * Add a security policy
   */
  addPolicy(policy: SecurityPolicy): void {
    this.policies.set(policy.id, policy);
  }
  
  /**
   * Get a security policy by ID
   */
  getPolicy(id: string): SecurityPolicy | undefined {
    return this.policies.get(id);
  }
  
  /**
   * Get all security policies
   */
  getAllPolicies(): SecurityPolicy[] {
    return Array.from(this.policies.values());
  }
  
  /**
   * Get policies of a specific type
   */
  getPoliciesByType(type: PolicyType): SecurityPolicy[] {
    return Array.from(this.policies.values())
      .filter(policy => policy.type === type);
  }
  
  /**
   * Enable a policy
   */
  enablePolicy(id: string): boolean {
    const policy = this.policies.get(id);
    if (policy) {
      policy.enabled = true;
      this.notifyUIOfUpdate();
      return true;
    }
    return false;
  }
  
  /**
   * Disable a policy
   */
  disablePolicy(id: string): boolean {
    const policy = this.policies.get(id);
    if (policy && !policy.required) {
      policy.enabled = false;
      this.notifyUIOfUpdate();
      return true;
    }
    return false;
  }
  
  /**
   * Check if a specific policy is enabled
   */
  isPolicyEnabled(id: string): boolean {
    const policy = this.policies.get(id);
    return policy ? policy.enabled : false;
  }
  
  /**
   * Check if quantum resistance is required
   */
  isQuantumResistanceRequired(): boolean {
    const quantumPolicies = this.getPoliciesByType(PolicyType.QUANTUM_RESISTANCE)
      .filter(policy => policy.enabled) as QuantumSecurityPolicy[];
    
    return quantumPolicies.some(policy => policy.requireQuantumResistance);
  }
  
  /**
   * Get the minimum required key size based on enabled policies
   */
  getMinimumKeySize(): number {
    const quantumPolicies = this.getPoliciesByType(PolicyType.QUANTUM_RESISTANCE)
      .filter(policy => policy.enabled) as QuantumSecurityPolicy[];
    
    if (quantumPolicies.length === 0) {
      return 256; // Default minimum key size
    }
    
    // Find the maximum minimum key size specified in policies
    return Math.max(...quantumPolicies.map(policy => policy.minKeySize));
  }
  
  /**
   * Check if a session complies with all enabled policies
   */
  async checkSessionCompliance(
    sessionInfo: {
      chatId: string;
      peerId: string;
      isQuantumResistant: boolean;
      keySize: number;
      algorithm: string;
    }
  ): Promise<PolicyComplianceResult> {
    const result: PolicyComplianceResult = {
      compliant: true,
      policies: {},
      requiresUpgrade: false
    };
    
    // Check each enabled policy
    for (const policy of this.policies.values()) {
      if (!policy.enabled) continue;
      
      let policyCompliant = true;
      let details = '';
      
      // Check quantum resistance policies
      if (policy.type === PolicyType.QUANTUM_RESISTANCE) {
        const qPolicy = policy as QuantumSecurityPolicy;
        
        if (qPolicy.requireQuantumResistance && !sessionInfo.isQuantumResistant) {
          policyCompliant = false;
          details = 'Session is not using quantum-resistant cryptography';
          result.requiresUpgrade = true;
          result.upgradePath = 'quantum_resistance_upgrade';
        } else if (sessionInfo.keySize < qPolicy.minKeySize) {
          policyCompliant = false;
          details = `Key size (${sessionInfo.keySize}) is smaller than required minimum (${qPolicy.minKeySize})`;
          result.requiresUpgrade = true;
          result.upgradePath = 'key_size_upgrade';
        }
      }
      
      // Add the policy compliance result
      result.policies[policy.id] = {
        compliant: policyCompliant,
        policy,
        details
      };
      
      // Update overall compliance
      if (!policyCompliant) {
        result.compliant = false;
      }
    }
    
    return result;
  }
  
  /**
   * Auto-optimize policies based on device capabilities
   */
  async autoOptimizePolicies(): Promise<void> {
    const deviceSettings = await this.deviceOptimizer.getOptimalSettings();
    
    // Adjust quantum resistance policies based on device capabilities
    const quantumPolicies = this.getPoliciesByType(PolicyType.QUANTUM_RESISTANCE)
      .filter(policy => !policy.required) as QuantumSecurityPolicy[];
    
    for (const policy of quantumPolicies) {
      // Enable the basic quantum resistance policy by default on all devices
      if (policy.id === 'quantum_resistance_basic') {
        policy.enabled = true;
        policy.minKeySize = deviceSettings.keySize;
      }
      
      // Enable strict policy only on high-end devices
      if (policy.id === 'quantum_resistance_strict') {
        const capabilities = await this.deviceOptimizer.detectCapabilities();
        policy.enabled = capabilities.isHighEndDevice;
        
        // Adjust algorithm based on device capabilities
        policy.algorithm = deviceSettings.preferredAlgorithm;
      }
    }
    
    this.notifyUIOfUpdate();
  }
  
  /**
   * Register a UI callback for policy changes
   */
  registerUICallback(id: string, callback: (state: any) => void): void {
    this.uiCallbacks.set(id, callback);
  }
  
  /**
   * Unregister a UI callback
   */
  unregisterUICallback(id: string): void {
    this.uiCallbacks.delete(id);
  }
  
  /**
   * Notify UI of policy updates
   */
  private notifyUIOfUpdate(): void {
    const state = {
      policies: Array.from(this.policies.values()),
      isQuantumResistanceRequired: this.isQuantumResistanceRequired(),
      minimumKeySize: this.getMinimumKeySize()
    };
    
    for (const callback of this.uiCallbacks.values()) {
      callback(state);
    }
  }
  
  /**
   * Get policy recommendations for a given security profile
   */
  getPolicyRecommendations(
    securityProfile: 'basic' | 'enhanced' | 'maximum'
  ): SecurityPolicy[] {
    switch (securityProfile) {
      case 'basic':
        // Basic security only requires standard encryption
        return this.getPoliciesByType(PolicyType.FORWARD_SECRECY);
        
      case 'enhanced':
        // Enhanced security adds quantum resistance
        return [
          ...this.getPoliciesByType(PolicyType.FORWARD_SECRECY),
          ...this.getPoliciesByType(PolicyType.SESSION),
          this.getPolicy('quantum_resistance_basic')!
        ].filter(Boolean);
        
      case 'maximum':
        // Maximum security requires all available protections
        return Array.from(this.policies.values());
        
      default:
        return [];
    }
  }
} 