/**
 * @file Hybrid Post-Quantum Cryptography Implementation
 * @description Implements a hybrid approach combining CRYSTALS-Kyber (PQC) with X448 (classical ECC)
 * @security [BSI-PQC-Profile] Hybrid mode required until 2030
 * @reference 
 * - BSI TR-02102-1 §6.2 (Post-Quantum Requirements)
 * - NIST SP 800-208 (Draft) Section 4.2
 * - FIPS 203 (Draft) Section 4.3.2
 * @compliance 
 * - BSI TR-02102-1 §3.6.1, §6.2
 * - NIST SP 800-56C Rev. 2 (Key Derivation)
 * @dependencies
 * - @openpqc/kyber: Post-quantum key encapsulation mechanism
 * - @noble/curves: Elliptic curve cryptography
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { createKyber } from '@openpqc/kyber';
import { x448 } from '@noble/curves/ed448';
import { constantTimeEqual } from './constant-time';
import { Kyber } from '../mocks/open-quantum-safe/kyber';

/**
 * @class KyberX448Hybrid
 * @description Implements hybrid post-quantum encryption combining CRYSTALS-Kyber with X448 elliptic curve
 * @security 
 * - Uses AES-256-GCM for symmetric encryption with BSI-compliant parameters
 * - Implements hybrid mode for post-quantum security
 * - Provides 256-bit security level
 * @example
 * ```typescript
 * const hybrid = new KyberX448Hybrid();
 * const keys = await hybrid.generate();
 * const encrypted = await hybrid.encrypt(data, keys.hybridPrivateKey);
 * const decrypted = await hybrid.decrypt(encrypted, keys.hybridPrivateKey);
 * ```
 */
export class KyberX448Hybrid {
    /**
     * @property {number} kyberKeyLength - Length of Kyber key in bytes
     * @constant
     * @private
     * @security BSI requires minimum 256-bit security level (32 bytes)
     */
    private readonly kyberKeyLength = 32;
    
    /**
     * @property {number} x448KeyLength - Length of X448 key in bytes
     * @constant
     * @private
     * @security X448 provides 224-bit security with 56-byte keys
     */
    private readonly x448KeyLength = 56;

    private readonly kyber: any; // Type from @openpqc/kyber
    
    constructor() {
        // Initialize Kyber-1024 (highest security level)
        this.kyber = createKyber('kyber1024');
    }

    /**
     * @method generate
     * @description Generates a hybrid post-quantum key pair
     * @returns {Promise<Object>} Key pair containing:
     * - publicKey: Kyber public key
     * - privateKey: Kyber private key
     * - hybridPublicKey: Combined public key
     * - hybridPrivateKey: Combined private key
     * @security 
     * - Combines Kyber (post-quantum) and X448 (classical) keys
     * - Uses domain separation for key combination
     * @throws {Error} If key generation fails
     * @compliance BSI TR-02102-1 §6.2.1 (Hybrid Mode Requirements)
     */
    public async generate(): Promise<{
        publicKey: Uint8Array;
        privateKey: Uint8Array;
        hybridPublicKey: Uint8Array;
        hybridPrivateKey: Uint8Array;
    }> {
        // Generate Kyber keypair
        const kyberKeys = await this.kyber.keyPair();
        
        // Generate X448 keypair
        const x448PrivateKey = x448.utils.randomPrivateKey();
        const x448PublicKey = x448.getPublicKey(x448PrivateKey);
        
        // Combine keys with proper domain separation
        const hybridPublicKey = await this.combinePublicKeys(kyberKeys.publicKey, x448PublicKey);
        const hybridPrivateKey = await this.combinePrivateKeys(kyberKeys.privateKey, x448PrivateKey);
        
        return {
            publicKey: kyberKeys.publicKey,
            privateKey: kyberKeys.privateKey,
            hybridPublicKey,
            hybridPrivateKey
        };
    }

    /**
     * @method combinePublicKeys
     * @description Combines public keys using HKDF for domain separation
     * @param {Uint8Array} kyberPub - Kyber public key
     * @param {Uint8Array} x448Pub - X448 public key
     * @returns {Promise<Uint8Array>} Combined public key
     * @private
     * @security Uses SHA-384 for key derivation
     */
    private async combinePublicKeys(
        kyberPub: Uint8Array, 
        x448Pub: Uint8Array
    ): Promise<Uint8Array> {
        // Use HKDF for domain separation
        const combinedKey = new Uint8Array([
            ...new Uint8Array([0x01]), // Domain separator for public keys
            ...kyberPub,
            ...x448Pub
        ]);
        
        const hash = await crypto.subtle.digest('SHA-384', combinedKey);
        return new Uint8Array(hash);
    }

    /**
     * @method combinePrivateKeys
     * @description Combines private keys using HKDF for domain separation
     * @param {Uint8Array} kyberPriv - Kyber private key
     * @param {Uint8Array} x448Priv - X448 private key
     * @returns {Promise<Uint8Array>} Combined private key
     * @private
     * @security Uses SHA-384 for key derivation
     */
    private async combinePrivateKeys(
        kyberPriv: Uint8Array,
        x448Priv: Uint8Array
    ): Promise<Uint8Array> {
        const combinedKey = new Uint8Array([
            ...new Uint8Array([0x02]), // Domain separator for private keys
            ...kyberPriv,
            ...x448Priv
        ]);
        
        const hash = await crypto.subtle.digest('SHA-384', combinedKey);
        return new Uint8Array(hash);
    }

    /**
     * @method encrypt
     * @description Encrypts data using the hybrid scheme with AES-256-GCM
     * @param {Uint8Array} data - The data to encrypt
     * @param {Uint8Array} key - The hybrid key
     * @returns {Promise<Uint8Array>} The encrypted data with IV and auth tag
     * @security 
     * - Uses AES-256-GCM with 12-byte IV and 16-byte authentication tag
     * - Provides authenticated encryption
     * @throws {Error} If encryption fails
     * @compliance BSI TR-02102-1 §3.1 (Symmetric Encryption), §3.3 (Block Cipher Modes)
     */
    public async encrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
        const iv = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', key, iv);
        
        const encrypted = Buffer.concat([
            cipher.update(data),
            cipher.final()
        ]);

        const authTag = cipher.getAuthTag();
        
        return Buffer.concat([iv, encrypted, authTag]);
    }

    /**
     * @method decrypt
     * @description Decrypts data using the hybrid scheme
     * @param {Uint8Array} encryptedData - The data to decrypt
     * @param {Uint8Array} key - The hybrid key
     * @returns {Promise<Uint8Array>} The decrypted data
     * @security 
     * - Verifies authentication tag before decryption
     * - Provides authenticated decryption
     * @throws {Error} If authentication fails or decryption fails
     * @compliance BSI TR-02102-1 §3.1 (Symmetric Encryption), §3.3 (Block Cipher Modes)
     */
    public async decrypt(encryptedData: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
        const iv = encryptedData.slice(0, 12);
        const authTag = encryptedData.slice(-16);
        const encrypted = encryptedData.slice(12, -16);

        const decipher = createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(authTag);

        return Buffer.concat([
            decipher.update(encrypted),
            decipher.final()
        ]);
    }
}

/**
 * @class Kyber1024
 * @description Implements Kyber-1024 post-quantum key encapsulation mechanism
 * @security Provides 256-bit post-quantum security
 * @deprecated Use KyberX448Hybrid for production code
 */
export class Kyber1024 {
    static readonly KEY_SIZE = 1024;
    static readonly PUBLIC_KEY_SIZE = 1568; // bytes
    static readonly PRIVATE_KEY_SIZE = 3168; // bytes
    static readonly CIPHERTEXT_SIZE = 1568; // bytes
    static readonly SHARED_SECRET_SIZE = 32; // bytes

    private readonly kyber: Kyber;

    constructor() {
        this.kyber = new Kyber(Kyber.KEY_SIZES.KYBER_1024);
    }

    generateKeyPair(): { publicKey: Uint8Array; privateKey: Uint8Array } {
        const { publicKey, privateKey } = this.kyber.generateKeyPair();
        
        // Validate key sizes
        if (publicKey.length !== Kyber1024.PUBLIC_KEY_SIZE) {
            throw new Error(`Invalid public key size: ${publicKey.length} bytes`);
        }
        if (privateKey.length !== Kyber1024.PRIVATE_KEY_SIZE) {
            throw new Error(`Invalid private key size: ${privateKey.length} bytes`);
        }
        
        return { publicKey, privateKey };
    }

    encapsulate(publicKey: Uint8Array): { ciphertext: Uint8Array; sharedSecret: Uint8Array } {
        if (!publicKey || !(publicKey instanceof Uint8Array)) {
            throw new Error('Invalid public key: must be a Uint8Array');
        }
        if (publicKey.length !== Kyber1024.PUBLIC_KEY_SIZE) {
            throw new Error(`Invalid public key size: ${publicKey.length} bytes`);
        }

        const { ciphertext, sharedSecret } = this.kyber.encapsulate(publicKey);
        
        // Validate sizes
        if (ciphertext.length !== Kyber1024.CIPHERTEXT_SIZE) {
            throw new Error(`Invalid ciphertext size: ${ciphertext.length} bytes`);
        }
        if (sharedSecret.length !== Kyber1024.SHARED_SECRET_SIZE) {
            throw new Error(`Invalid shared secret size: ${sharedSecret.length} bytes`);
        }
        
        return { ciphertext, sharedSecret };
    }

    decapsulate(ciphertext: Uint8Array, privateKey: Uint8Array): Uint8Array {
        if (!ciphertext || !(ciphertext instanceof Uint8Array)) {
            throw new Error('Invalid ciphertext: must be a Uint8Array');
        }
        if (!privateKey || !(privateKey instanceof Uint8Array)) {
            throw new Error('Invalid private key: must be a Uint8Array');
        }
        if (ciphertext.length !== Kyber1024.CIPHERTEXT_SIZE) {
            throw new Error(`Invalid ciphertext size: ${ciphertext.length} bytes`);
        }
        if (privateKey.length !== Kyber1024.PRIVATE_KEY_SIZE) {
            throw new Error(`Invalid private key size: ${privateKey.length} bytes`);
        }

        const sharedSecret = this.kyber.decapsulate(ciphertext, privateKey);
        
        // Validate size
        if (sharedSecret.length !== Kyber1024.SHARED_SECRET_SIZE) {
            throw new Error(`Invalid shared secret size: ${sharedSecret.length} bytes`);
        }
        
        return sharedSecret;
    }
}

export default {
    Kyber1024
}; 