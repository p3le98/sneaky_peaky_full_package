import { AttackPatternDetector, ThreatPattern } from './AttackPatternDetector';
import { CVERemediationMapper, Remediation } from './CVERemediationMapper';
import { GPGRevocationGenerator } from './GPGRevocationGenerator';
import { Logger } from './Logger';

export class ThreatAwareHelpSystem {
    private patternDetector: AttackPatternDetector;
    private cveMapper: CVERemediationMapper;
    private gpgGenerator: GPGRevocationGenerator;
    private logger: Logger;

    constructor(
        modelPath: string,
        gpgPath: string = 'gpg'
    ) {
        this.logger = new Logger('ThreatAwareHelpSystem');
        this.patternDetector = new AttackPatternDetector(modelPath);
        this.cveMapper = new CVERemediationMapper();
        this.gpgGenerator = new GPGRevocationGenerator(gpgPath);
    }

    public async analyzeThreats(inputData: number[]): Promise<{
        patterns: ThreatPattern[];
        remediations: Remediation[];
    }> {
        try {
            // Detect attack patterns
            const patterns = await this.patternDetector.detectThreats(inputData);
            
            // Get remediations for detected patterns
            const remediations = await Promise.all(
                patterns.map(async (pattern) => {
                    // In a real implementation, you would map pattern types to CVE IDs
                    // This is a simplified example
                    const cveId = this.mapPatternToCVE(pattern.type);
                    return await this.cveMapper.getRemediation(cveId);
                })
            );

            return { patterns, remediations };
        } catch (error) {
            this.logger.error('Failed to analyze threats', error);
            throw error;
        }
    }

    public async generateSecurityGuidance(
        context: any,
        severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    ): Promise<string[]> {
        try {
            // Generate context-sensitive security guidance
            const guidance: string[] = [];

            // Add general security recommendations
            guidance.push('Review and update access controls');
            guidance.push('Implement multi-factor authentication where possible');
            guidance.push('Regularly update and patch all systems');

            // Add severity-specific guidance
            if (severity === 'CRITICAL' || severity === 'HIGH') {
                guidance.push('Immediately isolate affected systems');
                guidance.push('Engage incident response team');
                guidance.push('Prepare communication plan for stakeholders');
            }

            // Add context-specific guidance
            if (context.isWebApplication) {
                guidance.push('Review web application firewall rules');
                guidance.push('Implement rate limiting and DDoS protection');
            }

            if (context.hasSensitiveData) {
                guidance.push('Review data encryption implementation');
                guidance.push('Update data access policies');
            }

            return guidance;
        } catch (error) {
            this.logger.error('Failed to generate security guidance', error);
            throw error;
        }
    }

    public async handleKeyCompromise(
        keyId: string,
        reason: 'key-compromised' | 'key-superseded' | 'key-retired' | 'user-id-no-longer-valid'
    ): Promise<void> {
        try {
            // Generate revocation certificate
            const certPath = `revoke_${keyId}.asc`;
            await this.gpgGenerator.generateRevocationCertificate(
                keyId,
                reason,
                certPath
            );

            // Revoke the key
            await this.gpgGenerator.revokeKey(keyId, certPath);

            this.logger.info('Key compromise handled successfully', {
                keyId,
                reason
            });
        } catch (error) {
            this.logger.error('Failed to handle key compromise', error);
            throw error;
        }
    }

    private mapPatternToCVE(patternType: string): string {
        // This is a simplified mapping - in a real implementation,
        // you would have a more comprehensive mapping database
        const patternToCVE: Record<string, string> = {
            'SQL Injection': 'CVE-2023-1234',
            'XSS Attack': 'CVE-2023-5678',
            'CSRF': 'CVE-2023-9012'
        };

        return patternToCVE[patternType] || 'CVE-2023-0000';
    }
} 