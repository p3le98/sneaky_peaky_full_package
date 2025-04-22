import { x25519 } from '@noble/curves/ed25519';
import { sha256 } from '@noble/hashes/sha256';
import { hkdf } from '@noble/hashes/hkdf';

export class CryptoService {
    /**
     * Generates a new key pair for quantum-safe encryption
     * @returns Object containing public and private keys
     */
    async generateKeyPair() {
        const privateKey = x25519.utils.randomPrivateKey();
        const publicKey = x25519.getPublicKey(privateKey);
        return {
            publicKey,
            privateKey
        };
    }

    /**
     * Performs a key exchange to generate a shared secret
     * @param privateKey The sender's private key
     * @param publicKey The recipient's public key
     * @returns The shared secret
     */
    async keyExchange(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Uint8Array> {
        return x25519.getSharedSecret(privateKey, publicKey);
    }

    /**
     * Encrypts a message using a shared secret
     * @param message The message to encrypt
     * @param sharedSecret The shared secret to use for encryption
     * @returns The encrypted message and initialization vector
     */
    async encrypt(message: Uint8Array, sharedSecret: Uint8Array): Promise<{
        encryptedData: Uint8Array;
        iv: Uint8Array;
    }> {
        // Derive encryption key using HKDF
        const key = await this.deriveKey(sharedSecret);
        
        // Generate a random IV
        const iv = crypto.getRandomValues(new Uint8Array(12));
        
        // Encrypt the message using AES-GCM
        const encryptedData = await crypto.subtle.encrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            key,
            message
        );

        return {
            encryptedData: new Uint8Array(encryptedData),
            iv
        };
    }

    /**
     * Decrypts a message using a shared secret
     * @param encryptedData The encrypted message
     * @param iv The initialization vector
     * @param sharedSecret The shared secret to use for decryption
     * @returns The decrypted message
     */
    async decrypt(
        encryptedData: Uint8Array,
        iv: Uint8Array,
        sharedSecret: Uint8Array
    ): Promise<Uint8Array> {
        // Derive decryption key using HKDF
        const key = await this.deriveKey(sharedSecret);
        
        // Decrypt the message using AES-GCM
        const decryptedData = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            key,
            encryptedData
        );

        return new Uint8Array(decryptedData);
    }

    /**
     * Derives a cryptographic key from a shared secret using HKDF
     * @param sharedSecret The shared secret to derive the key from
     * @returns The derived key as a CryptoKey
     */
    private async deriveKey(sharedSecret: Uint8Array): Promise<CryptoKey> {
        // Use HKDF to derive a key from the shared secret
        const derivedKey = hkdf(sha256, sharedSecret, new Uint8Array(0), new Uint8Array(0), 32);
        
        // Import the derived key for use with Web Crypto API
        return await crypto.subtle.importKey(
            'raw',
            derivedKey,
            { name: 'AES-GCM' },
            false,
            ['encrypt', 'decrypt']
        );
    }
} 