const { verifyAttestation } = require('@in-toto/attestation');
const fs = require('fs');
const path = require('path');
const { calculateDirectoryDigest, calculateFileDigest } = require('./calculate-digest');

async function verifyAttestations() {
  try {
    // Read attestations and public key
    const buildAttestation = JSON.parse(
      fs.readFileSync(path.join('attestations', 'build.attestation.json'), 'utf8')
    );
    const sbomAttestation = JSON.parse(
      fs.readFileSync(path.join('attestations', 'sbom.attestation.json'), 'utf8')
    );
    const publicKey = fs.readFileSync(path.join('attestations', 'public.pem'), 'utf8');

    // Verify build attestation
    const buildVerified = await verifyAttestation(buildAttestation, publicKey);
    if (!buildVerified) {
      throw new Error('Build attestation verification failed');
    }

    // Verify SBOM attestation
    const sbomVerified = await verifyAttestation(sbomAttestation, publicKey);
    if (!sbomVerified) {
      throw new Error('SBOM attestation verification failed');
    }

    // Verify artifact digests
    const distDigest = calculateDirectoryDigest('dist');
    const bomDigest = calculateFileDigest('bom.xml');

    if (buildAttestation.subject.digest.sha256 !== distDigest.split(':')[1]) {
      throw new Error('Build artifact digest mismatch');
    }

    if (sbomAttestation.subject.digest.sha256 !== bomDigest.split(':')[1]) {
      throw new Error('SBOM digest mismatch');
    }

    console.log('All attestations verified successfully');
  } catch (error) {
    console.error('Verification failed:', error);
    process.exit(1);
  }
}

verifyAttestations(); 