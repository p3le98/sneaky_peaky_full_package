import { Logger } from '../threat-aware/Logger';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface TimestampProfile {
    accessTime: Date;
    modifyTime: Date;
    changeTime: Date;
    birthTime: Date;
}

export class TimestampScrambler {
    private logger: Logger;
    private metadataKey: Buffer;
    private metadataIV: Buffer;

    constructor(metadataKey: Buffer, metadataIV: Buffer) {
        this.logger = new Logger('TimestampScrambler');
        this.metadataKey = metadataKey;
        this.metadataIV = metadataIV;
    }

    public async scrambleTimestamps(
        filePath: string,
        profile?: TimestampProfile
    ): Promise<void> {
        try {
            const stats = await fs.promises.stat(filePath);
            const currentProfile: TimestampProfile = {
                accessTime: stats.atime,
                modifyTime: stats.mtime,
                changeTime: stats.ctime,
                birthTime: stats.birthtime
            };

            // Generate random timestamps if no profile provided
            const targetProfile = profile || this.generateRandomProfile();

            // Encrypt metadata
            const encryptedMetadata = this.encryptMetadata(targetProfile);

            // Write encrypted metadata to eCryptfs extended attributes
            await this.writeEncryptedMetadata(filePath, encryptedMetadata);

            // Update file timestamps
            await this.updateFileTimestamps(filePath, targetProfile);

            this.logger.info('Timestamps scrambled successfully', {
                filePath,
                originalProfile: currentProfile,
                newProfile: targetProfile
            });
        } catch (error) {
            this.logger.error('Failed to scramble timestamps', error);
            throw error;
        }
    }

    public generateRandomProfile(): TimestampProfile {
        const now = new Date();
        const randomOffset = (days: number) => {
            const ms = days * 24 * 60 * 60 * 1000;
            return Math.floor(Math.random() * ms) - (ms / 2);
        };

        return {
            accessTime: new Date(now.getTime() + randomOffset(30)),
            modifyTime: new Date(now.getTime() + randomOffset(30)),
            changeTime: new Date(now.getTime() + randomOffset(30)),
            birthTime: new Date(now.getTime() + randomOffset(365))
        };
    }

    private encryptMetadata(profile: TimestampProfile): Buffer {
        const metadata = JSON.stringify(profile);
        const cipher = crypto.createCipheriv('aes-256-gcm', this.metadataKey, this.metadataIV);
        
        let encrypted = cipher.update(metadata, 'utf8', 'binary');
        encrypted += cipher.final('binary');
        
        const authTag = cipher.getAuthTag();
        return Buffer.concat([
            Buffer.from(encrypted, 'binary'),
            authTag
        ]);
    }

    private async writeEncryptedMetadata(
        filePath: string,
        encryptedMetadata: Buffer
    ): Promise<void> {
        const xattrPath = path.join('/.ecryptfs', path.basename(filePath) + '.metadata');
        await fs.promises.writeFile(xattrPath, encryptedMetadata);
    }

    private async updateFileTimestamps(
        filePath: string,
        profile: TimestampProfile
    ): Promise<void> {
        await fs.promises.utimes(
            filePath,
            profile.accessTime,
            profile.modifyTime
        );
    }

    public async restoreOriginalTimestamps(filePath: string): Promise<void> {
        try {
            const xattrPath = path.join('/.ecryptfs', path.basename(filePath) + '.metadata');
            const encryptedMetadata = await fs.promises.readFile(xattrPath);
            
            const decipher = crypto.createDecipheriv('aes-256-gcm', this.metadataKey, this.metadataIV);
            const authTag = encryptedMetadata.slice(-16);
            decipher.setAuthTag(authTag);
            
            const decrypted = decipher.update(
                encryptedMetadata.slice(0, -16),
                undefined,
                'utf8'
            ) + decipher.final('utf8');
            
            const profile: TimestampProfile = JSON.parse(decrypted);
            await this.updateFileTimestamps(filePath, profile);

            this.logger.info('Original timestamps restored', {
                filePath,
                profile
            });
        } catch (error) {
            this.logger.error('Failed to restore original timestamps', error);
            throw error;
        }
    }
} 