import { BuildTransparency } from './attestation';
import * as fs from 'fs';
import * as path from 'path';
import * as forge from 'node-forge';

async function verifyAttestations() {
    try {
        // Check if attestations directory exists
        const attestationsDir = path.join(process.cwd(), 'attestations');
        if (!fs.existsSync(attestationsDir)) {
            throw new Error('Attestations directory not found. Please generate attestations first.');
        }

        // Read attestation files
        const attestationPath = path.join(attestationsDir, 'build.attestation.json');
        const signaturePath = path.join(attestationsDir, 'build.signature.txt');
        const publicKeyPath = path.join(attestationsDir, 'public.pem');

        if (!fs.existsSync(attestationPath) || !fs.existsSync(signaturePath) || !fs.existsSync(publicKeyPath)) {
            throw new Error('Missing attestation files. Please generate attestations first.');
        }

        const attestation = JSON.parse(fs.readFileSync(attestationPath, 'utf8'));
        const signature = fs.readFileSync(signaturePath, 'utf8');
        const publicKeyPem = fs.readFileSync(publicKeyPath, 'utf8');

        // Create build transparency instance with the public key
        const buildTransparency = new BuildTransparency();
        const publicKey = forge.pki.publicKeyFromPem(publicKeyPem);

        // Override the public key in the instance
        (buildTransparency as any).keyPair = { publicKey };

        // Verify attestation
        const isValid = buildTransparency.verifyAttestation(signature, attestation);

        if (isValid) {
            console.log('✅ Attestation verification successful!');
            console.log('Build artifacts:');
            attestation.predicate.materials.forEach((material: any) => {
                console.log(`- ${material.uri}`);
                console.log(`  SHA-256: ${material.digest.sha256}`);
            });
        } else {
            console.error('❌ Attestation verification failed!');
            process.exit(1);
        }

        // Verify that the artifacts still match their digests
        console.log('\nVerifying artifact digests...');
        const buildTransparencyForDigests = new BuildTransparency();
        
        for (const material of attestation.predicate.materials) {
            const filePath = material.uri.replace('file://', '');
            if (fs.existsSync(filePath)) {
                const currentDigest = await buildTransparencyForDigests.calculateDigest(filePath);
                const isMatch = buildTransparencyForDigests.verifyReproducibility(
                    material.digest.sha256,
                    currentDigest
                );
                
                if (isMatch) {
                    console.log(`✅ ${filePath}: digest verified`);
                } else {
                    console.error(`❌ ${filePath}: digest mismatch!`);
                    console.error(`   Expected: ${material.digest.sha256}`);
                    console.error(`   Current:  ${currentDigest}`);
                    process.exit(1);
                }
            } else {
                console.warn(`⚠️  ${filePath}: file not found`);
            }
        }

        console.log('\n✅ All verifications passed successfully!');
    } catch (error) {
        console.error('Error verifying attestations:', error);
        process.exit(1);
    }
}

verifyAttestations().catch(console.error); 