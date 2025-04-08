const { createAttestation } = require('@in-toto/attestation');
const { generateKeyPair } = require('@in-toto/attestation/crypto');
const fs = require('fs');
const path = require('path');
const { calculateDirectoryDigest, calculateFileDigest } = require('./calculate-digest');

async function generateAttestations() {
  // Generate key pair for signing
  const { privateKey, publicKey } = await generateKeyPair();

  // Calculate digests
  const distDigest = calculateDirectoryDigest('dist');
  const bomDigest = calculateFileDigest('bom.xml');

  // Create build attestation
  const buildAttestation = createAttestation({
    type: 'https://in-toto.io/Statement/v0.1',
    subject: {
      name: 'build-artifacts',
      digest: {
        sha256: distDigest.split(':')[1]
      }
    },
    predicateType: 'https://slsa.dev/provenance/v0.2',
    predicate: {
      buildType: 'https://github.com/Attestations/GitHubActionsWorkflow@v1',
      builder: {
        id: 'https://github.com/actions/runner'
      },
      invocation: {
        configSource: {
          uri: process.env.GITHUB_REPOSITORY,
          digest: {
            sha1: process.env.GITHUB_SHA
          }
        }
      },
      metadata: {
        buildInvocationId: process.env.GITHUB_RUN_ID,
        completeness: {
          parameters: true,
          environment: true,
          materials: true
        }
      },
      materials: [
        {
          uri: process.env.GITHUB_REPOSITORY,
          digest: {
            sha1: process.env.GITHUB_SHA
          }
        }
      ]
    }
  });

  // Sign the attestation
  const signedAttestation = await buildAttestation.sign(privateKey);

  // Create SBOM attestation
  const sbomAttestation = createAttestation({
    type: 'https://in-toto.io/Statement/v0.1',
    subject: {
      name: 'sbom',
      digest: {
        sha256: bomDigest.split(':')[1]
      }
    },
    predicateType: 'https://spdx.dev/Document',
    predicate: {
      spdxVersion: 'SPDX-2.3',
      dataLicense: 'CC0-1.0',
      SPDXID: 'SPDXRef-DOCUMENT',
      documentNamespace: `https://spdx.org/spdxdocs/${process.env.GITHUB_REPOSITORY}-${process.env.GITHUB_SHA}`,
      creationInfo: {
        creators: ['Tool: CycloneDX'],
        created: new Date().toISOString()
      }
    }
  });

  // Sign the SBOM attestation
  const signedSbomAttestation = await sbomAttestation.sign(privateKey);

  // Create output directory if it doesn't exist
  const outputDir = 'attestations';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }

  // Write attestations to files
  fs.writeFileSync(
    path.join(outputDir, 'build.attestation.json'),
    JSON.stringify(signedAttestation, null, 2)
  );
  fs.writeFileSync(
    path.join(outputDir, 'sbom.attestation.json'),
    JSON.stringify(signedSbomAttestation, null, 2)
  );

  // Write public key
  fs.writeFileSync(path.join(outputDir, 'public.pem'), publicKey);

  console.log('Attestations generated successfully in', outputDir);
}

generateAttestations().catch(error => {
  console.error('Error generating attestations:', error);
  process.exit(1);
}); 