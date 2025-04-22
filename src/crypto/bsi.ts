import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';

export class BsiCrypto {
    private readonly algorithm = 'aes-256-gcm';
    private readonly key: Buffer;
    private readonly ivLength = 12;
    private static readonly HASH_ALGORITHM = 'sha256';

    constructor() {
        // In a real implementation, this would be loaded from secure storage
        this.key = Buffer.from(process.env.BSI_CRYPTO_KEY || '', 'hex');
    }

    /**
     * Encrypts data using BSI-approved algorithms
     * @param data The data to encrypt
     * @returns The encrypted data
     */
    public async encrypt(data: Uint8Array): Promise<Uint8Array> {
        const iv = randomBytes(this.ivLength);
        const cipher = createCipheriv(this.algorithm, this.key, iv);
        
        const encrypted = Buffer.concat([
            cipher.update(data),
            cipher.final()
        ]);

        const authTag = cipher.getAuthTag();
        
        // Combine IV, encrypted data, and auth tag
        return Buffer.concat([iv, encrypted, authTag]);
    }

    /**
     * Decrypts data using BSI-approved algorithms
     * @param encryptedData The data to decrypt
     * @returns The decrypted data
     */
    public async decrypt(encryptedData: Uint8Array): Promise<Uint8Array> {
        const iv = encryptedData.slice(0, this.ivLength);
        const authTag = encryptedData.slice(-16);
        const encrypted = encryptedData.slice(this.ivLength, -16);

        const decipher = createDecipheriv(this.algorithm, this.key, iv);
        decipher.setAuthTag(authTag);

        return Buffer.concat([
            decipher.update(encrypted),
            decipher.final()
        ]);
    }

    /**
     * Generates a hash of the input data using BSI-approved algorithm
     * @param data The data to hash
     * @returns The hash as a hex string
     */
    public static hash(data: string): string {
        return createHash('sha256').update(data).digest('hex');
    }

    /**
     * Verifies the integrity of data against a hash
     * @param data The data to verify
     * @param hash The expected hash
     * @returns True if the hash matches, false otherwise
     */
    public static verifyHash(data: string, hash: string): boolean {
        return this.hash(data) === hash;
    }

    /**
     * Generates a new cryptographic key
     * @returns The generated key as a base64 string
     */
    public static async generateKey(): Promise<string> {
        // In a real implementation, this would use a TPM or HSM
        const key = randomBytes(32);
        return key.toString('base64');
    }
} 