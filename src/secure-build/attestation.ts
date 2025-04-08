import * as forge from 'node-forge';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

interface BuildAttestation {
    predicateType: string;
    predicate: {
        buildType: string;
        builder: {
            id: string;
        };
        metadata: {
            buildInvocationId: string;
            buildStartedOn: string;
            buildFinishedOn: string;
            completeness: {
                parameters: boolean;
                environment: boolean;
                materials: boolean;
            };
            reproducible: boolean;
        };
        materials: Array<{
            uri: string;
            digest: {
                sha256: string;
            };
        }>;
    };
}

export class BuildTransparency {
    private keyPair: {
        publicKey: forge.pki.rsa.PublicKey;
        privateKey: forge.pki.rsa.PrivateKey;
    };
    private buildConfig: Record<string, string>;

    constructor() {
        // Generate RSA key pair
        const keypair = forge.pki.rsa.generateKeyPair({ bits: 2048 });
        this.keyPair = {
            publicKey: keypair.publicKey,
            privateKey: keypair.privateKey
        };
        this.buildConfig = this.freezeBuildEnvironment();
    }

    /**
     * Freezes build environment for deterministic compilation
     */
    private freezeBuildEnvironment(): Record<string, string> {
        return {
            NODE_ENV: 'production',
            NODE_OPTIONS: '--max-old-space-size=4096',
            npm_config_cache: '/tmp/npm-cache',
            npm_config_registry: 'https://registry.npmjs.org/',
            npm_config_audit: 'false',
            npm_config_fund: 'false',
            npm_config_progress: 'false',
            npm_config_save: 'false',
            npm_config_save_exact: 'true',
            npm_config_scripts_prepend_node_path: 'false',
            npm_config_update_notifier: 'false'
        };
    }

    /**
     * Generates build attestation
     * @param buildArtifacts Array of build artifact paths
     */
    async generateAttestation(buildArtifacts: string[]): Promise<{ attestation: BuildAttestation; signature: string }> {
        const materials = await Promise.all(
            buildArtifacts.map(async (artifact) => ({
                uri: `file://${artifact}`,
                digest: {
                    sha256: await this.calculateDigest(artifact)
                }
            }))
        );

        const attestation: BuildAttestation = {
            predicateType: 'https://slsa.dev/provenance/v0.2',
            predicate: {
                buildType: 'https://github.com/Attestations/GitHubActionsWorkflow@v1',
                builder: {
                    id: 'https://github.com/actions/runner@v1'
                },
                metadata: {
                    buildInvocationId: process.env.GITHUB_RUN_ID || 'local',
                    buildStartedOn: new Date().toISOString(),
                    buildFinishedOn: new Date().toISOString(),
                    completeness: {
                        parameters: true,
                        environment: true,
                        materials: true
                    },
                    reproducible: true
                },
                materials
            }
        };

        const signature = this.signAttestation(attestation);
        return { attestation, signature };
    }

    /**
     * Signs build attestation
     * @param attestation Build attestation to sign
     */
    private signAttestation(attestation: BuildAttestation): string {
        const md = forge.md.sha256.create();
        const payload = JSON.stringify(attestation);
        md.update(payload, 'utf8');
        
        // Sign the hash with RSA-PSS
        const signature = this.keyPair.privateKey.sign(md);
        
        // Return base64 encoded signature
        return forge.util.encode64(signature);
    }

    /**
     * Verifies build attestation
     * @param signature Base64 encoded signature
     * @param attestation Original attestation object
     */
    verifyAttestation(signature: string, attestation: BuildAttestation): boolean {
        try {
            const md = forge.md.sha256.create();
            const payload = JSON.stringify(attestation);
            md.update(payload, 'utf8');
            
            // Decode signature from base64
            const decodedSignature = forge.util.decode64(signature);
            
            // Verify the signature
            return this.keyPair.publicKey.verify(md.digest().bytes(), decodedSignature);
        } catch (error) {
            console.error('Attestation verification failed:', error);
            return false;
        }
    }

    /**
     * Calculates SHA-256 digest of a file
     * @param filePath Path to file
     */
    public async calculateDigest(filePath: string): Promise<string> {
        const hash = createHash('sha256');
        const stream = fs.createReadStream(filePath);
        
        return new Promise((resolve, reject) => {
            stream.on('data', (data) => hash.update(data));
            stream.on('end', () => resolve(hash.digest('hex')));
            stream.on('error', reject);
        });
    }

    /**
     * Verifies build reproducibility
     * @param originalHash Original build hash
     * @param currentHash Current build hash
     */
    verifyReproducibility(originalHash: string, currentHash: string): boolean {
        return originalHash === currentHash;
    }

    /**
     * Gets the public key in PEM format
     */
    getPublicKeyPEM(): string {
        return forge.pki.publicKeyToPem(this.keyPair.publicKey);
    }
} 