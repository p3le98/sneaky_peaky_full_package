/**
 * Zero-Knowledge Receipts Module
 * 
 * This module provides zero-knowledge receipts for data minimization,
 * allowing verification of data attributes without revealing the actual data.
 */

import { OpenZKP } from 'openzkp';

/**
 * Configuration options for zero-knowledge receipts
 */
export interface ZKReceiptsConfig {
  /** Circuit configuration */
  circuit: {
    /** Maximum number of attributes */
    maxAttributes: number;
    /** Attribute types */
    attributeTypes: string[];
  };
  /** Verification key */
  verificationKey: string;
}

/**
 * Zero-Knowledge Receipts class
 */
export class ZeroKnowledgeReceipts {
  private config: ZKReceiptsConfig;
  private zkp: OpenZKP;
  private circuit: any;

  /**
   * Initialize the zero-knowledge receipts module
   * 
   * @param config Configuration options
   */
  constructor(config: ZKReceiptsConfig) {
    this.config = config;
    this.zkp = new OpenZKP();
    this.circuit = this.initializeCircuit();
  }

  /**
   * Initialize the ZKP circuit
   * 
   * @returns Initialized circuit
   */
  private initializeCircuit(): any {
    const circuit = this.zkp.createCircuit({
      name: 'data_minimization',
      maxAttributes: this.config.circuit.maxAttributes,
      attributeTypes: this.config.circuit.attributeTypes,
    });
    
    // Load verification key
    circuit.loadVerificationKey(this.config.verificationKey);
    
    return circuit;
  }

  /**
   * Generate a zero-knowledge receipt
   * 
   * @param attributes Attributes to include in receipt
   * @returns Promise that resolves with the receipt
   */
  async generate(attributes: Record<string, any>): Promise<string> {
    // Validate attributes
    this.validateAttributes(attributes);
    
    // Create witness
    const witness = this.createWitness(attributes);
    
    // Generate proof
    const proof = await this.zkp.generateProof(this.circuit, witness);
    
    // Create receipt
    const receipt = {
      proof,
      timestamp: Date.now(),
      attributeTypes: Object.keys(attributes),
    };
    
    return JSON.stringify(receipt);
  }

  /**
   * Validate attributes against circuit configuration
   * 
   * @param attributes Attributes to validate
   * @throws Error if attributes are invalid
   */
  private validateAttributes(attributes: Record<string, any>): void {
    // Check number of attributes
    if (Object.keys(attributes).length > this.config.circuit.maxAttributes) {
      throw new Error(`Too many attributes. Maximum is ${this.config.circuit.maxAttributes}`);
    }
    
    // Check attribute types
    for (const [key, value] of Object.entries(attributes)) {
      if (!this.config.circuit.attributeTypes.includes(typeof value)) {
        throw new Error(`Invalid attribute type for ${key}. Expected one of: ${this.config.circuit.attributeTypes.join(', ')}`);
      }
    }
  }

  /**
   * Create witness for ZKP
   * 
   * @param attributes Attributes to include in witness
   * @returns Witness object
   */
  private createWitness(attributes: Record<string, any>): any {
    const witness: Record<string, any> = {};
    
    // Add attributes to witness
    for (const [key, value] of Object.entries(attributes)) {
      witness[key] = value;
    }
    
    // Add timestamp
    witness.timestamp = Date.now();
    
    return witness;
  }

  /**
   * Verify a zero-knowledge receipt
   * 
   * @param receipt Receipt to verify
   * @returns Promise that resolves with true if the receipt is valid
   */
  async verify(receipt: string): Promise<boolean> {
    try {
      const parsedReceipt = JSON.parse(receipt);
      
      // Verify proof
      return await this.zkp.verifyProof(
        this.circuit,
        parsedReceipt.proof
      );
    } catch (error) {
      console.error('Failed to verify receipt:', error);
      return false;
    }
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.circuit.cleanup();
  }
} 