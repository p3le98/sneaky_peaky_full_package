import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

interface EncryptionConfig {
    keySize: number;
    ivSize: number;
    algorithm: string;
}

// Extend the Cipher and Decipher types to include GCM methods
interface GCMCipher extends crypto.Cipher {
    getAuthTag(): Buffer;
}

interface GCMDecipher extends crypto.Decipher {
    setAuthTag(buffer: Buffer): void;
}

export class AssetEncryption {
    private static readonly DEFAULT_CONFIG: EncryptionConfig = {
        keySize: 32, // 256 bits
        ivSize: 16,  // 128 bits
        algorithm: 'aes-256-gcm'
    };

    /**
     * Generates a unique encryption key for the user
     */
    static async generateUserKey(userId: string, salt?: string): Promise<Buffer> {
        const userSalt = salt || crypto.randomBytes(16).toString('hex');
        return crypto.pbkdf2Sync(
            userId,
            userSalt,
            100000,
            AssetEncryption.DEFAULT_CONFIG.keySize,
            'sha512'
        );
    }

    /**
     * Encrypts an asset file
     */
    static async encryptAsset(
        filePath: string,
        userKey: Buffer,
        config: Partial<EncryptionConfig> = {}
    ): Promise<{ encryptedData: Buffer; iv: Buffer; authTag: Buffer }> {
        const mergedConfig = { ...AssetEncryption.DEFAULT_CONFIG, ...config };
        const iv = crypto.randomBytes(mergedConfig.ivSize);
        
        const cipher = crypto.createCipheriv(
            mergedConfig.algorithm,
            userKey,
            iv
        ) as GCMCipher;

        const fileData = await promisify(fs.readFile)(filePath);
        const encryptedData = Buffer.concat([
            cipher.update(fileData),
            cipher.final()
        ]);

        return {
            encryptedData,
            iv,
            authTag: cipher.getAuthTag()
        };
    }

    /**
     * Decrypts an asset file
     */
    static async decryptAsset(
        encryptedData: Buffer,
        userKey: Buffer,
        iv: Buffer,
        authTag: Buffer,
        config: Partial<EncryptionConfig> = {}
    ): Promise<Buffer> {
        const mergedConfig = { ...AssetEncryption.DEFAULT_CONFIG, ...config };
        
        const decipher = crypto.createDecipheriv(
            mergedConfig.algorithm,
            userKey,
            iv
        ) as GCMDecipher;
        decipher.setAuthTag(authTag);

        return Buffer.concat([
            decipher.update(encryptedData),
            decipher.final()
        ]);
    }

    /**
     * Encrypts an entire asset catalog
     */
    static async encryptAssetCatalog(
        catalogPath: string,
        userKey: Buffer,
        outputPath: string
    ): Promise<void> {
        const files = await promisify(fs.readdir)(catalogPath);
        
        for (const file of files) {
            const filePath = path.join(catalogPath, file);
            const stats = await promisify(fs.stat)(filePath);
            
            if (stats.isFile()) {
                const { encryptedData, iv, authTag } = await AssetEncryption.encryptAsset(
                    filePath,
                    userKey
                );

                const outputFilePath = path.join(outputPath, `${file}.enc`);
                await promisify(fs.writeFile)(outputFilePath, JSON.stringify({
                    data: encryptedData.toString('base64'),
                    iv: iv.toString('base64'),
                    authTag: authTag.toString('base64')
                }));
            }
        }
    }

    /**
     * Decrypts an entire asset catalog
     */
    static async decryptAssetCatalog(
        encryptedCatalogPath: string,
        userKey: Buffer,
        outputPath: string
    ): Promise<void> {
        const files = await promisify(fs.readdir)(encryptedCatalogPath);
        
        for (const file of files) {
            if (file.endsWith('.enc')) {
                const filePath = path.join(encryptedCatalogPath, file);
                const encryptedData = JSON.parse(await promisify(fs.readFile)(filePath, 'utf8'));
                
                const decryptedData = await AssetEncryption.decryptAsset(
                    Buffer.from(encryptedData.data, 'base64'),
                    userKey,
                    Buffer.from(encryptedData.iv, 'base64'),
                    Buffer.from(encryptedData.authTag, 'base64')
                );

                const outputFilePath = path.join(
                    outputPath,
                    file.replace('.enc', '')
                );
                await promisify(fs.writeFile)(outputFilePath, decryptedData);
            }
        }
    }
} 