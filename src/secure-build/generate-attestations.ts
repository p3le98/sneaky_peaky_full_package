import { BuildTransparency } from './attestation';
import * as fs from 'fs';
import * as path from 'path';

async function generateAttestations() {
    try {
        // Create attestations directory if it doesn't exist
        const attestationsDir = path.join(process.cwd(), 'attestations');
        if (!fs.existsSync(attestationsDir)) {
            fs.mkdirSync(attestationsDir);
        }

        // Initialize build transparency
        const buildTransparency = new BuildTransparency();

        // Get list of build artifacts (for this example, we'll use the dist directory)
        const distPath = path.join(process.cwd(), 'dist');
        if (!fs.existsSync(distPath)) {
            throw new Error('dist directory not found. Please run build first.');
        }

        // Get all files in the dist directory
        const artifacts = getAllFiles(distPath);

        // Generate attestation
        const { attestation, signature } = await buildTransparency.generateAttestation(artifacts);

        // Save attestation and signature
        fs.writeFileSync(
            path.join(attestationsDir, 'build.attestation.json'),
            JSON.stringify(attestation, null, 2)
        );
        fs.writeFileSync(
            path.join(attestationsDir, 'build.signature.txt'),
            signature
        );
        fs.writeFileSync(
            path.join(attestationsDir, 'public.pem'),
            buildTransparency.getPublicKeyPEM()
        );

        console.log('Successfully generated attestations:');
        console.log('- build.attestation.json');
        console.log('- build.signature.txt');
        console.log('- public.pem');
    } catch (error) {
        console.error('Error generating attestations:', error);
        process.exit(1);
    }
}

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
    const files = fs.readdirSync(dirPath);

    files.forEach((file) => {
        const fullPath = path.join(dirPath, file);
        if (fs.statSync(fullPath).isDirectory()) {
            arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
        } else {
            arrayOfFiles.push(fullPath);
        }
    });

    return arrayOfFiles;
}

generateAttestations().catch(console.error); 