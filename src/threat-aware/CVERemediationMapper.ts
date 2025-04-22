import axios from 'axios';
import { Logger } from './Logger';

export interface Remediation {
    cveId: string;
    description: string;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    remediationSteps: string[];
    playbook: IncidentResponsePlaybook;
}

export interface IncidentResponsePlaybook {
    steps: string[];
    requiredRoles: string[];
    estimatedTime: string;
    prerequisites: string[];
}

export class CVERemediationMapper {
    private logger: Logger;
    private remediationCache: Map<string, Remediation>;

    constructor() {
        this.logger = new Logger('CVERemediationMapper');
        this.remediationCache = new Map();
    }

    public async getRemediation(cveId: string): Promise<Remediation> {
        try {
            // Check cache first
            if (this.remediationCache.has(cveId)) {
                return this.remediationCache.get(cveId)!;
            }

            // Fetch CVE details from NVD
            const response = await axios.get(`https://services.nvd.nist.gov/rest/json/cve/1.0/${cveId}`);
            
            // Cast the response data to the expected type
            interface NVDResponse {
                result: {
                    CVE_Items: any[];
                };
            }
            
            const cveData = (response.data as NVDResponse).result.CVE_Items[0];

            // Generate remediation based on CVE data
            const remediation = this.generateRemediation(cveId, cveData);
            
            // Cache the result
            this.remediationCache.set(cveId, remediation);
            
            return remediation;
        } catch (error) {
            this.logger.error(`Failed to fetch remediation for CVE ${cveId}`, error);
            throw error;
        }
    }

    private generateRemediation(cveId: string, cveData: any): Remediation {
        const severity = this.calculateSeverity(cveData.impact);
        const description = cveData.cve.description.description_data[0].value;
        
        return {
            cveId,
            description,
            severity,
            remediationSteps: this.generateRemediationSteps(cveData),
            playbook: this.generatePlaybook(cveData, severity)
        };
    }

    private calculateSeverity(impact: any): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
        // Simplified severity calculation based on CVSS scores
        const baseScore = impact?.baseMetricV3?.cvssV3?.baseScore || 
                         impact?.baseMetricV2?.cvssV2?.baseScore || 0;

        if (baseScore >= 9.0) return 'CRITICAL';
        if (baseScore >= 7.0) return 'HIGH';
        if (baseScore >= 4.0) return 'MEDIUM';
        return 'LOW';
    }

    private generateRemediationSteps(cveData: any): string[] {
        // This would be expanded based on the specific CVE
        return [
            'Apply the latest security patches',
            'Update affected software to the latest version',
            'Implement recommended configuration changes',
            'Monitor for any suspicious activity'
        ];
    }

    private generatePlaybook(cveData: any, severity: string): IncidentResponsePlaybook {
        return {
            steps: [
                'Identify affected systems',
                'Isolate compromised systems if necessary',
                'Apply security patches',
                'Verify patch effectiveness',
                'Monitor for recurrence',
                'Document incident and response'
            ],
            requiredRoles: ['Security Analyst', 'System Administrator', 'Network Engineer'],
            estimatedTime: this.getEstimatedTime(severity),
            prerequisites: [
                'Access to affected systems',
                'Latest security patches',
                'Backup of critical data'
            ]
        };
    }

    private getEstimatedTime(severity: string): string {
        switch (severity) {
            case 'CRITICAL': return '4-8 hours';
            case 'HIGH': return '2-4 hours';
            case 'MEDIUM': return '1-2 hours';
            case 'LOW': return '30 minutes - 1 hour';
            default: return '1-2 hours';
        }
    }
} 