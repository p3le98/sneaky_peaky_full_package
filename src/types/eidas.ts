export interface EUCitizen {
  id: string;
  country: string;
  assuranceLevel: string;
  attributes: CitizenAttributes;
}

export interface CitizenAttributes {
  givenName?: string;
  familyName?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  currentAddress?: string;
  gender?: string;
}

export interface EidasToken {
  raw: string;
  issuerCountry: string;
  assuranceLevel: string;
  attributes: CitizenAttributes;
  signature: string;
  validUntil: Date;
}

export interface EidasValidationResult {
  isValid: boolean;
  issuerCountry: string;
  assuranceLevel: string;
  validationTime: Date;
  tokenHash: string;
  error?: string;
}

export interface BsiAuditEntry {
  timestamp: Date;
  eventType: 'auth_attempt' | 'token_validation' | 'error';
  details: {
    userId?: string;
    country?: string;
    assuranceLevel?: string;
    validationResult?: EidasValidationResult;
    error?: string;
  };
} 