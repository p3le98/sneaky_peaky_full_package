# Secure Build Pipeline Documentation

## Overview
This document describes the secure build pipeline implementation that provides:
- SLSA Level 3 provenance for all artifacts
- Sigstore cosign verification in GitHub Actions
- Ephemeral build environments with no persistent storage

## Components

### 1. SLSA Level 3 Provenance
The build pipeline generates SLSA Level 3 provenance for all artifacts through:
- GitHub Actions workflow (`slsa-provenance.yml`)
- In-toto attestations
- Sigstore cosign signing

### 2. Tekton Chains for Kubernetes Builds
The pipeline uses Tekton Chains to:
- Generate and sign attestations
- Store attestations in OCI registry
- Enable transparency through Rekor

### 3. SBOM Generation
Software Bill of Materials (SBOM) is generated using:
- CycloneDX format
- SPDX 2.3 specification
- In-toto attestations for SBOM integrity

## Implementation Details

### GitHub Actions Workflow
```yaml
# .github/workflows/slsa-provenance.yml
name: SLSA Level 3 Provenance
on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]
```

### Tekton Chains Configuration
```yaml
# scripts/tekton-chains-config.yaml
apiVersion: tekton.dev/v1alpha1
kind: Chains
spec:
  artifacts:
    taskrun:
      format: in-toto
      storage:
        - oci
        - tekton
```

### In-toto Attestations
The pipeline generates two types of attestations:
1. Build Attestation
   - SLSA provenance
   - Build environment details
   - Material hashes

2. SBOM Attestation
   - SPDX 2.3 format
   - Component details
   - License information

## Security Measures

### Ephemeral Environments
- Build environments are created fresh for each run
- No persistent storage between builds
- Clean workspace for each job

### Verification Steps
1. Source code verification
2. Dependency verification
3. Build process verification
4. Artifact signing
5. Attestation generation

## Usage

### Generating SBOM
```bash
npm run generate-sbom
```

### Generating Attestations
```bash
npm run generate-attestations
```

### Verifying Builds
```bash
cosign verify-blob --key cosign.pub build.attestation.json
```

## Dependencies
- @in-toto/attestation
- @cyclonedx/cyclonedx-npm
- @sigstore/sign
- @sigstore/crypto

## References
- [SLSA Framework](https://slsa.dev)
- [in-toto Specification](https://in-toto.io)
- [SPDX Specification](https://spdx.dev)
- [Sigstore Documentation](https://docs.sigstore.dev) 