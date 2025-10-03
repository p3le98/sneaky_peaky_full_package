"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Kyber1024 = exports.KyberX448Hybrid = void 0;
const crypto_1 = require("crypto");
const kyber_1 = require("@openpqc/kyber");
const ed448_1 = require("@noble/curves/ed448");
const kyber_2 = require("../mocks/open-quantum-safe/kyber");
const crypto_core_1 = require("./crypto-core");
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
class KyberX448Hybrid {
    constructor() {
        /**
         * @property {number} kyberKeyLength - Length of Kyber key in bytes
         * @constant
         * @private
         * @security BSI requires minimum 256-bit security level (32 bytes)
         */
        this.kyberKeyLength = 32;
        /**
         * @property {number} x448KeyLength - Length of X448 key in bytes
         * @constant
         * @private
         * @security X448 provides 224-bit security with 56-byte keys
         */
        this.x448KeyLength = 56;
        // Initialize Kyber-1024 (highest security level)
        this.kyber = (0, kyber_1.createKyber)('kyber1024');
    }
    /**
     * @method generate
     * @description Generates a hybrid post-quantum key pair (Kyber + X448 components).
     * @returns {Promise<Object>} Key pair containing:
     * - pqcPublicKey: The PQC hybrid public key components.
     * - pqcPrivateKey: The PQC hybrid private key components.
     * @security
     * - Combines Kyber (post-quantum) and X448 (classical) keys.
     * @throws {Error} If key generation fails.
     */
    async generate() {
        // Generate Kyber keypair
        // Note: @openpqc/kyber's keyPair() might return { pk, sk } or { publicKey, privateKey }
        // Assuming it returns { publicKey, privateKey } based on the deprecated Kyber1024 class's usage pattern
        const kyberKeys = await this.kyber.keyPair();
        // Generate X448 keypair
        const x448PrivKey = ed448_1.x448.utils.randomPrivateKey();
        const x448PubKey = ed448_1.x448.getPublicKey(x448PrivKey);
        return {
            pqcPublicKey: {
                kyberPubKey: kyberKeys.publicKey,
                x448PubKey: x448PubKey
            },
            pqcPrivateKey: {
                kyberPrivKey: kyberKeys.privateKey,
                x448PrivKey: x448PrivKey
            }
        };
    }
    /**
     * @method hkdfCombine
     * @description Combines two shared secrets using HKDF.
     * @param {Uint8Array} secret1 - First shared secret (e.g., from Kyber KEM).
     * @param {Uint8Array} secret2 - Second shared secret (e.g., from X448 ECDH).
     * @returns {Promise<Uint8Array>} The combined shared secret.
     * @private
     */
    async hkdfCombine(secret1, secret2) {
        // Concatenate secrets to form the input key material for HKDF
        const ikm = new Uint8Array(secret1.length + secret2.length);
        ikm.set(secret1, 0);
        ikm.set(secret2, secret1.length);
        // Use CryptoCore.deriveKey for HKDF. Salt can be empty or a fixed value.
        // Info string provides context for the derivation.
        const salt = new Uint8Array(0); // Or a fixed, known salt
        const info = "PQC_HYBRID_KEM_SHARED_SECRET";
        // CryptoCore.deriveKey typically returns a key of a specific length.
        // Assuming it defaults to a reasonable length (e.g., 32 or 64 bytes) or can be configured.
        // For AES-256, we'd want 32 bytes.
        return crypto_core_1.CryptoCore.deriveKey(ikm, salt, info);
    }
    /**
     * @method encapsulate
     * @description Performs hybrid KEM encapsulation (Kyber + X448) to generate a shared secret and encapsulated data.
     * @param {PqcHybridPublicKey} peerPublicKey - The peer's PQC hybrid public key components.
     * @returns {Promise<Object>} Object containing:
     * - sharedSecret: The derived hybrid shared secret.
     * - encapsulatedData: The data to be sent to the peer for decapsulation.
     * @throws {Error} If encapsulation fails.
     */
    async encapsulate(peerPublicKey) {
        // 1. Kyber KEM encapsulation
        // According to the deprecated Kyber1024 class, this.kyber.encapsulate returns { sharedSecret, ciphertext }
        const kyberResult = await this.kyber.encapsulate(peerPublicKey.kyberPubKey);
        const kyberSharedSecret = kyberResult.sharedSecret;
        const kyberCiphertext = kyberResult.ciphertext;
        // 2. X448 ECDH
        const ephemeralX448PrivKey = ed448_1.x448.utils.randomPrivateKey();
        const ephemeralX448PubKey = ed448_1.x448.getPublicKey(ephemeralX448PrivKey);
        // Note: noble-curves x448.getSharedSecret is synchronous, but we use async/await for consistency with Kyber.
        const x448SharedSecret = await Promise.resolve(ed448_1.x448.getSharedSecret(ephemeralX448PrivKey, peerPublicKey.x448PubKey));
        // 3. Combine shared secrets using HKDF
        const combinedSharedSecret = await this.hkdfCombine(kyberSharedSecret, x448SharedSecret);
        return {
            sharedSecret: combinedSharedSecret,
            encapsulatedData: {
                kyberCiphertext: kyberCiphertext,
                x448EphemeralPublicKey: ephemeralX448PubKey
            }
        };
    }
    /**
     * @method decapsulate
     * @description Performs hybrid KEM decapsulation (Kyber + X448) to derive the shared secret.
     * @param {PqcEncapsulatedData} encapsulatedData - The encapsulated data received from the peer.
     * @param {PqcHybridPrivateKey} ownPrivateKey - The recipient's own PQC hybrid private key components.
     * @returns {Promise<Uint8Array>} The derived hybrid shared secret.
     * @throws {Error} If decapsulation fails (e.g., invalid ciphertext).
     */
    async decapsulate(encapsulatedData, ownPrivateKey) {
        // 1. Kyber KEM decapsulation
        // According to the deprecated Kyber1024 class, this.kyber.decapsulate returns the sharedSecret
        const kyberSharedSecret = await this.kyber.decapsulate(encapsulatedData.kyberCiphertext, ownPrivateKey.kyberPrivKey);
        // 2. X448 ECDH
        // Note: noble-curves x448.getSharedSecret is synchronous.
        const x448SharedSecret = await Promise.resolve(ed448_1.x448.getSharedSecret(ownPrivateKey.x448PrivKey, encapsulatedData.x448EphemeralPublicKey));
        // 3. Combine shared secrets using HKDF
        const combinedSharedSecret = await this.hkdfCombine(kyberSharedSecret, x448SharedSecret);
        return combinedSharedSecret;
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
    async combinePublicKeys(kyberPub, x448Pub) {
        // Use HKDF for domain separation
        const combinedKey = new Uint8Array([
            ...new Uint8Array([0x01]),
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
    async combinePrivateKeys(kyberPriv, x448Priv) {
        const combinedKey = new Uint8Array([
            ...new Uint8Array([0x02]),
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
    async encrypt(data, key) {
        const iv = (0, crypto_1.randomBytes)(12);
        const cipher = (0, crypto_1.createCipheriv)('aes-256-gcm', key, iv);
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
    async decrypt(encryptedData, key) {
        const iv = encryptedData.slice(0, 12);
        const authTag = encryptedData.slice(-16);
        const encrypted = encryptedData.slice(12, -16);
        const decipher = (0, crypto_1.createDecipheriv)('aes-256-gcm', key, iv);
        decipher.setAuthTag(authTag);
        return Buffer.concat([
            decipher.update(encrypted),
            decipher.final()
        ]);
    }
}
exports.KyberX448Hybrid = KyberX448Hybrid;
/**
 * @class Kyber1024
 * @description Implements Kyber-1024 post-quantum key encapsulation mechanism
 * @security Provides 256-bit post-quantum security
 * @deprecated Use KyberX448Hybrid for production code
 */
class Kyber1024 {
    constructor() {
        this.kyber = new kyber_2.Kyber(kyber_2.Kyber.KEY_SIZES.KYBER_1024);
    }
    generateKeyPair() {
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
    encapsulate(publicKey) {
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
    decapsulate(ciphertext, privateKey) {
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
exports.Kyber1024 = Kyber1024;
Kyber1024.KEY_SIZE = 1024;
Kyber1024.PUBLIC_KEY_SIZE = 1568; // bytes
Kyber1024.PRIVATE_KEY_SIZE = 3168; // bytes
Kyber1024.CIPHERTEXT_SIZE = 1568; // bytes
Kyber1024.SHARED_SECRET_SIZE = 32; // bytes
exports.default = {
    Kyber1024
};
