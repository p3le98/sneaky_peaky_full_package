import { exec } from 'child_process';
import { promisify } from 'util';
import { Logger } from './Logger';
import * as fs from 'fs';
import * as path from 'path';

const execAsync = promisify(exec);

export class GPGRevocationGenerator {
    private logger: Logger;
    private gpgPath: string;

    constructor(gpgPath: string = 'gpg') {
        this.logger = new Logger('GPGRevocationGenerator');
        this.gpgPath = gpgPath;
    }

    public async generateRevocationCertificate(
        keyId: string,
        reason: 'key-compromised' | 'key-superseded' | 'key-retired' | 'user-id-no-longer-valid',
        outputPath: string
    ): Promise<string> {
        try {
            // Create the revocation certificate
            const command = `${this.gpgPath} --gen-revoke --output ${outputPath} ${keyId}`;
            
            // Execute GPG command
            const { stdout, stderr } = await execAsync(command);
            
            if (stderr) {
                this.logger.warn('GPG command produced warnings', { stderr });
            }

            // Verify the certificate was created
            if (!fs.existsSync(outputPath)) {
                throw new Error('Failed to create revocation certificate');
            }

            this.logger.info('Revocation certificate generated successfully', {
                keyId,
                reason,
                outputPath
            });

            return outputPath;
        } catch (error) {
            this.logger.error('Failed to generate revocation certificate', error);
            throw error;
        }
    }

    public async revokeKey(
        keyId: string,
        revocationCertPath: string
    ): Promise<void> {
        try {
            // Import the revocation certificate
            const command = `${this.gpgPath} --import ${revocationCertPath}`;
            
            const { stdout, stderr } = await execAsync(command);
            
            if (stderr) {
                this.logger.warn('GPG import produced warnings', { stderr });
            }

            this.logger.info('Key revoked successfully', {
                keyId,
                revocationCertPath
            });
        } catch (error) {
            this.logger.error('Failed to revoke key', error);
            throw error;
        }
    }

    public async listRevokedKeys(): Promise<string[]> {
        try {
            const command = `${this.gpgPath} --list-keys --with-colons | grep "^rev"`;
            const { stdout } = await execAsync(command);
            
            // Parse the output to extract revoked key IDs
            const revokedKeys = stdout
                .split('\n')
                .filter(line => line.trim())
                .map(line => {
                    const parts = line.split(':');
                    return parts[4]; // Key ID is in the 5th field
                });

            return revokedKeys;
        } catch (error) {
            this.logger.error('Failed to list revoked keys', error);
            throw error;
        }
    }
} 