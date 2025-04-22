/**
 * IT-Grundschutz-Kompass Interface
 * 
 * This interface defines the contract for IT-Grundschutz-Kompass
 * integration for BSI compliance checks.
 */
export interface ITGrundschutzCompass {
    /**
     * Validate compliance with IT-Grundschutz standards
     */
    validateCompliance(evidence: any[]): Promise<boolean>;
    
    /**
     * Generate compliance report
     */
    generateReport(evidence: any[]): Promise<string>;
    
    /**
     * Get applicable IT-Grundschutz modules
     */
    getApplicableModules(): Promise<string[]>;
} 