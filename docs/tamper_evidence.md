# Tamper Evidence Procedures

This document outlines the procedures for detecting and documenting evidence of tampering in the system's secure boot and runtime environment.

## Components

### 1. TPM-based Measured Boot Validation
- Uses PCR (Platform Configuration Register) measurements to validate boot sequence integrity
- PCRs 0-7: Core BIOS and boot loader measurements
- PCRs 8-15: Operating system and runtime measurements
- Validation occurs at startup and after critical system events

### 2. SGX Remote Attestation
- Implements Intel SGX DCAP (Data Center Attestation Primitives)
- Verifies enclave integrity and authenticity
- Performs remote attestation with Intel Attestation Service (IAS)
- Validates hardware and software environment

### 3. Visual Hash Comparison
- Generates visual representation of system state
- Provides human-verifiable integrity check
- Stores evidence of system state changes
- Documents potential tampering incidents

## Evidence Collection

### Physical Access Checks
1. Visual inspection of device seals and tamper-evident stickers
2. Documentation of any physical damage or unauthorized access attempts
3. Photographic evidence of tampering
4. Recording of incident details in tamper_evidence.log

### Digital Evidence
1. TPM PCR measurements
   - Stored in /tamper_evidence/pcr_measurements.log
   - Includes timestamps and validation results
   - Documents any unexpected PCR values

2. SGX Attestation Reports
   - Located in /tamper_evidence/attestation_reports/
   - Contains IAS responses and verification results
   - Records any attestation failures

3. Visual Hash Records
   - Stored as PNG files in /tamper_evidence/visual_hashes/
   - Includes metadata files with timestamps and descriptions
   - Documents system state changes

## Incident Response

### When Evidence is Detected
1. Immediate system integrity verification
2. Documentation of all findings
3. Collection and preservation of evidence
4. Notification of security personnel
5. System quarantine if necessary

### Evidence Preservation
1. All evidence is timestamped and digitally signed
2. Chain of custody documentation
3. Secure backup of evidence files
4. Maintenance of evidence log

## Regular Checks

### Daily
- Visual hash comparison
- TPM PCR validation
- Review of tamper evidence logs

### Weekly
- Full SGX attestation
- Physical inspection
- Evidence archive verification

### Monthly
- Comprehensive system integrity audit
- Review of all evidence collections
- Update of baseline measurements

## Reporting

### Incident Reports
- Date and time of discovery
- Type of tampering detected
- Evidence collected
- Actions taken
- Impact assessment

### Audit Logs
- Regular system state checks
- Validation results
- Changes in measurements
- Authorized modifications

## Security Measures

### Evidence Protection
- Encryption of evidence files
- Access control restrictions
- Secure backup procedures
- Integrity verification of evidence

### Chain of Custody
- Documentation of evidence handling
- Access logs
- Transfer records
- Verification procedures

## References

1. TPM 2.0 Specification
2. Intel SGX DCAP Documentation
3. NIST Guidelines for Media Sanitization
4. Common Criteria Evaluation Methodology 