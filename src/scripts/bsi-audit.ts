import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { BsiCrypto } from '../crypto/bsi';
import { AirGapBackup } from '../backup/airgap';
import { LanguageManager } from '../i18n/switch';
import { TorCircuitOptimizer } from '../tor/latency';
import * as fs from 'fs';
import * as path from 'path';

interface AuditResult {
    timestamp: Date;
    checks: {
        crypto: boolean;
        backup: boolean;
        language: boolean;
        tor: boolean;
    };
    errors: string[];
    warnings: string[];
}

export class BsiAuditRunner {
    private readonly auditor: BsiAuditor;
    private readonly backup: AirGapBackup;
    private readonly languageManager: LanguageManager;
    private readonly torOptimizer: TorCircuitOptimizer;

    constructor() {
        this.auditor = new BsiAuditor();
        this.backup = new AirGapBackup('/secure/backup');
        this.languageManager = LanguageManager.getInstance();
        this.torOptimizer = new TorCircuitOptimizer();
    }

    /**
     * Runs a comprehensive BSI audit
     */
    public async runAudit(): Promise<AuditResult> {
        const result: AuditResult = {
            timestamp: new Date(),
            checks: {
                crypto: false,
                backup: false,
                language: false,
                tor: false
            },
            errors: [],
            warnings: []
        };

        try {
            // Check cryptographic operations
            await this.checkCrypto(result);
            
            // Check backup system
            await this.checkBackup(result);
            
            // Check language compliance
            await this.checkLanguage(result);
            
            // Check Tor optimization
            await this.checkTor(result);
            
            // Log audit completion
            await this.auditor.logOperation(
                'AUTHENTICATION' as AuditOperationType,
                'BsiAuditRunner',
                'runAudit',
                { success: true }
            );
            
            return result;
        } catch (error) {
            result.errors.push(error instanceof Error ? error.message : 'Unknown error');
            return result;
        }
    }

    /**
     * Checks cryptographic operations
     */
    private async checkCrypto(result: AuditResult): Promise<void> {
        try {
            // Test hash generation
            const testData = 'BSI audit test';
            const hash = BsiCrypto.hash(testData);
            
            // Verify hash
            const isValid = BsiCrypto.verifyHash(testData, hash);
            if (!isValid) {
                throw new Error('Hash verification failed');
            }
            
            result.checks.crypto = true;
        } catch (error) {
            result.errors.push(`Crypto check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Checks backup system
     */
    private async checkBackup(result: AuditResult): Promise<void> {
        try {
            // Test backup creation
            const testData = 'BSI audit backup test';
            const manifest = await this.backup.generateManifest(testData, {
                type: 'audit',
                timestamp: new Date()
            });
            
            // Verify backup
            const isValid = await this.backup.validateBackup(testData, manifest);
            if (!isValid) {
                throw new Error('Backup validation failed');
            }
            
            result.checks.backup = true;
        } catch (error) {
            result.errors.push(`Backup check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Checks language compliance
     */
    private async checkLanguage(result: AuditResult): Promise<void> {
        try {
            // Verify German is default
            if (!this.languageManager.isGerman()) {
                throw new Error('German is not the default language');
            }
            
            // Test language switch
            await this.languageManager.switchLanguage('en');
            await this.languageManager.switchLanguage('de');
            
            result.checks.language = true;
        } catch (error) {
            result.errors.push(`Language check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Checks Tor optimization
     */
    private async checkTor(result: AuditResult): Promise<void> {
        try {
            // Test circuit selection
            const circuit = await this.torOptimizer.selectFastCircuit();
            if (!circuit) {
                throw new Error('No valid circuit found');
            }
            
            result.checks.tor = true;
        } catch (error) {
            result.errors.push(`Tor check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Generates an XML audit report
     */
    public generateReport(result: AuditResult): string {
        const report = `
<?xml version="1.0" encoding="UTF-8"?>
<bsi-audit-report>
    <timestamp>${result.timestamp.toISOString()}</timestamp>
    <checks>
        <crypto status="${result.checks.crypto ? 'passed' : 'failed'}"/>
        <backup status="${result.checks.backup ? 'passed' : 'failed'}"/>
        <language status="${result.checks.language ? 'passed' : 'failed'}"/>
        <tor status="${result.checks.tor ? 'passed' : 'failed'}"/>
    </checks>
    <errors>
        ${result.errors.map(error => `<error>${error}</error>`).join('\n')}
    </errors>
    <warnings>
        ${result.warnings.map(warning => `<warning>${warning}</warning>`).join('\n')}
    </warnings>
</bsi-audit-report>
        `.trim();
        
        return report;
    }
} 