export interface DataSubject {
  id: string;
  name: string;
  email: string;
  dataCategories: string[];
  consentStatus: Record<string, boolean>;
  lastUpdated: Date;
}

export interface DataProcessingRecord {
  activityId: string;
  subjectId: string;
  timestamp: Date;
  purpose: string;
  legalBasis: string;
  dataCategories: string[];
}

export interface DataRetentionPolicy {
  activityId: string;
  retentionPeriod: number;
  deletionTrigger: string;
  archivalPolicy?: {
    enabled: boolean;
    location: string;
    encryptionRequired: boolean;
  };
}

export interface DataTransferRecord {
  source: string;
  destination: string;
  dataCategories: string[];
  legalBasis: string;
  safeguards: string[];
  timestamp: Date;
}

export interface DataBreachRecord {
  id: string;
  timestamp: Date;
  affectedSubjects: string[];
  dataCategories: string[];
  severity: 'low' | 'medium' | 'high';
  status: 'detected' | 'investigating' | 'contained' | 'resolved';
  description: string;
  mitigationSteps: string[];
}

export interface DataProtectionImpactAssessment {
  activityId: string;
  timestamp: Date;
  riskLevel: 'low' | 'medium' | 'high';
  dataCategories: string[];
  processingPurposes: string[];
  risks: {
    description: string;
    likelihood: 'low' | 'medium' | 'high';
    impact: 'low' | 'medium' | 'high';
    mitigation: string;
  }[];
  safeguards: string[];
  reviewer: string;
  status: 'draft' | 'review' | 'approved' | 'rejected';
} 