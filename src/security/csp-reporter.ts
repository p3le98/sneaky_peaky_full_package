/**
 * @fileoverview CSP Violation Reporter
 * 
 * Implements Content Security Policy violation reporting to monitor potential attacks.
 * Uses tiered approach to provide appropriate level of monitoring and reporting.
 * 
 * Security Controls:
 * - NIST 800-53 SI-4: Information System Monitoring
 * - NIST 800-53 AU-6: Audit Review, Analysis, and Reporting
 */

import { CSPManager } from './csp-manager';

// Chrome API type definition
declare const chrome: {
  runtime: {
    sendMessage: (message: any) => void;
  };
  notifications?: {
    create: (options: {
      type: string;
      iconUrl: string;
      title: string;
      message: string;
    }) => void;
  };
};

/**
 * CSP violation data structure
 */
export interface CSPViolation {
  blockedUri: string;
  documentUri: string;
  effectiveDirective: string;
  originalPolicy: string;
  referrer: string;
  violatedDirective: string;
  sourceFile?: string;
  lineNumber?: number;
  columnNumber?: number;
  timestamp: number;
}

/**
 * Reporter options for different security tiers
 */
export type CSPReportTier = 'essential' | 'enhanced' | 'maximum';

export interface CSPReporterOptions {
  collectViolations: boolean;
  sendReports: boolean;
  reportUri?: string;
  storageLimit: number;
  alertOnViolation: boolean;
}

/**
 * Tier-specific reporting options
 */
const CSP_REPORTER_TIER_OPTIONS: Record<CSPReportTier, CSPReporterOptions> = {
  essential: {
    collectViolations: true,
    sendReports: false,
    storageLimit: 50,
    alertOnViolation: false
  },
  enhanced: {
    collectViolations: true,
    sendReports: true,
    reportUri: 'https://csp-reports.sneakypeaky.com/report',
    storageLimit: 100,
    alertOnViolation: false
  },
  maximum: {
    collectViolations: true,
    sendReports: true,
    reportUri: 'https://csp-reports.sneakypeaky.com/report',
    storageLimit: 500,
    alertOnViolation: true
  }
};

/**
 * CSP Reporter implementation
 */
export class CSPReporter {
  private tier: CSPReportTier;
  private options: CSPReporterOptions;
  private violations: CSPViolation[] = [];
  private cspManager: CSPManager;
  
  /**
   * Create a new CSP Reporter
   * @param tier - Security tier to use
   * @param cspManager - CSP Manager instance
   */
  constructor(tier: CSPReportTier = 'essential', cspManager: CSPManager) {
    this.tier = tier;
    this.options = CSP_REPORTER_TIER_OPTIONS[tier];
    this.cspManager = cspManager;
    this.setupReporting();
  }
  
  /**
   * Set up CSP reporting based on current tier
   */
  private setupReporting(): void {
    // Set up the report-uri directive in the CSP
    if (this.options.sendReports && this.options.reportUri) {
      // Get current CSP
      const currentCSP = { ...this.cspManager['csp'] }; // Accessing private property
      
      // Add or update report-uri directive
      currentCSP['report-uri'] = [this.options.reportUri];
      
      // Update CSP in manager
      this.cspManager.setCSP(currentCSP);
    }
    
    // Set up violation event listener
    if (this.options.collectViolations) {
      document.addEventListener('securitypolicyviolation', this.handleViolation.bind(this));
    }
  }
  
  /**
   * Set the security tier
   * @param tier - Security tier to use
   */
  setTier(tier: CSPReportTier): void {
    this.tier = tier;
    this.options = CSP_REPORTER_TIER_OPTIONS[tier];
    
    // Reconfigure reporting
    this.setupReporting();
  }
  
  /**
   * Handle a CSP violation event
   * @param event - SecurityPolicyViolationEvent
   */
  private handleViolation(event: SecurityPolicyViolationEvent): void {
    if (!this.options.collectViolations) {
      return;
    }
    
    const violation: CSPViolation = {
      blockedUri: event.blockedURI,
      documentUri: event.documentURI,
      effectiveDirective: event.effectiveDirective,
      originalPolicy: event.originalPolicy,
      referrer: event.referrer,
      violatedDirective: event.violatedDirective,
      sourceFile: event.sourceFile,
      lineNumber: event.lineNumber,
      columnNumber: event.columnNumber,
      timestamp: Date.now()
    };
    
    // Store the violation
    this.storeViolation(violation);
    
    // Send alert if configured
    if (this.options.alertOnViolation) {
      this.alertViolation(violation);
    }
  }
  
  /**
   * Store a CSP violation
   * @param violation - CSP violation data
   */
  private storeViolation(violation: CSPViolation): void {
    // Add to violations list
    this.violations.push(violation);
    
    // Enforce storage limit
    if (this.violations.length > this.options.storageLimit) {
      this.violations = this.violations.slice(-this.options.storageLimit);
    }
    
    // Send report if configured
    if (this.options.sendReports && this.options.reportUri) {
      this.sendViolationReport(violation).catch(err => {
        console.error('Failed to send CSP violation report:', err);
      });
    }
  }
  
  /**
   * Send a CSP violation report to the configured endpoint
   * @param violation - CSP violation data
   */
  private async sendViolationReport(violation: CSPViolation): Promise<void> {
    if (!this.options.reportUri) return;
    
    try {
      const response = await fetch(this.options.reportUri, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/csp-report'
        },
        body: JSON.stringify({
          'csp-report': violation
        })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to send CSP report: ${response.status}`);
      }
    } catch (error) {
      console.error('Error sending CSP report:', error);
    }
  }
  
  /**
   * Alert about a CSP violation (e.g., notification, console, etc.)
   * @param violation - CSP violation data
   */
  private alertViolation(violation: CSPViolation): void {
    console.warn('CSP Violation:', violation);
    
    // If in browser extension context, could use browser notifications
    if (typeof chrome !== 'undefined' && chrome.notifications) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: '/icons/icon48.png',
        title: 'Content Security Policy Violation',
        message: `Blocked: ${violation.blockedUri}\nDirective: ${violation.violatedDirective}`
      });
    }
  }
  
  /**
   * Get all recorded CSP violations
   * @returns Array of CSP violations
   */
  getViolations(): CSPViolation[] {
    return [...this.violations];
  }
  
  /**
   * Clear all recorded violations
   */
  clearViolations(): void {
    this.violations = [];
  }
  
  /**
   * Generate a CSP violation report
   * @returns Report as string
   */
  generateReport(): string {
    if (this.violations.length === 0) {
      return 'No CSP violations recorded.';
    }
    
    let report = 'CSP Violation Report\n';
    report += '====================\n\n';
    report += `Total violations: ${this.violations.length}\n\n`;
    
    // Group by directive
    const byDirective: Record<string, number> = {};
    this.violations.forEach(v => {
      byDirective[v.violatedDirective] = (byDirective[v.violatedDirective] || 0) + 1;
    });
    
    report += 'Violations by directive:\n';
    Object.entries(byDirective).forEach(([directive, count]) => {
      report += `- ${directive}: ${count}\n`;
    });
    
    // Group by blocked URI
    report += '\nTop blocked URIs:\n';
    const byUri: Record<string, number> = {};
    this.violations.forEach(v => {
      byUri[v.blockedUri] = (byUri[v.blockedUri] || 0) + 1;
    });
    
    Object.entries(byUri)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .forEach(([uri, count]) => {
        report += `- ${uri}: ${count}\n`;
      });
    
    return report;
  }
} 