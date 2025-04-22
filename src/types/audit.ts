export enum AuditOperationType {
    ACCESS = 'ACCESS',
    MODIFICATION = 'MODIFICATION',
    DELETION = 'DELETION',
    ENCRYPTION = 'ENCRYPTION',
    DECRYPTION = 'DECRYPTION',
    AUTH = 'AUTH'
}

export interface AuditEntry {
    timestamp: Date;
    operation: AuditOperationType;
    userId: string;
    resourceId: string;
    metadata: Record<string, any>;
}

export interface AuditReport {
    entries: AuditEntry[];
    startTime: Date;
    endTime: Date;
    version: string;
    metadata: {
        systemId: string;
        environment: string;
        complianceLevel: string;
    };
} 