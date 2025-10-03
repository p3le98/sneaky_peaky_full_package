"use strict";
/**
 * Hybrid Post-Quantum / Classical Encryption Module
 *
 * This module implements hybrid encryption using:
 * - Kyber for post-quantum key encapsulation
 * - SPHINCS+ for post-quantum signatures
 * - RSA for classical encryption/signatures
 * - Custom hybrid packet format
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.HybridEncryption = void 0;
const perf_hooks_1 = require("perf_hooks");
const kyber_1 = require("./kyber");
const sphincs_1 = require("./sphincs");
const classical_1 = require("./classical");
// Constants for packet layout
const PACKET_VERSION = 0x01;
const KYBER_CT_SIZE = 32; // Size of Kyber ciphertext in bytes
const SPHINCS_SIG_SIZE = 32; // Size of SPHINCS+ signature in bytes
/**
 * Hybrid encryption using Kyber + Classical crypto
 */
class HybridEncryption {
    constructor() {
        this.metrics = {
            kyberKeyGen: 0,
            sphincsKeyGen: 0,
            kyberEncrypt: 0,
            kyberDecrypt: 0,
            sphincsSign: 0,
            sphincsVerify: 0,
            classicEncrypt: 0,
            classicDecrypt: 0
        };
        this.kyber = new kyber_1.KyberAlgorithm();
        this.sphincs = new sphincs_1.SphincsAlgorithm();
        this.classical = new classical_1.ClassicalCrypto();
    }
    /**
     * Generate Kyber key pair
     * @returns {Promise<{publicKey: Uint8Array, secretKey: Uint8Array}>}
     */
    async generateKyberKeyPair() {
        const start = perf_hooks_1.performance.now();
        // Generate Kyber key pair
        const keyPair = await this.kyber.generateKeyPair();
        const end = perf_hooks_1.performance.now();
        this.metrics.kyberKeyGen = end - start;
        return keyPair;
    }
    /**
     * Generate SPHINCS+ key pair
     * @returns {Promise<{publicKey: Uint8Array, secretKey: Uint8Array}>}
     */
    async generateSphincsKeyPair() {
        const start = perf_hooks_1.performance.now();
        // Generate SPHINCS+ key pair
        const keyPair = await this.sphincs.generateKeyPair();
        const end = perf_hooks_1.performance.now();
        this.metrics.sphincsKeyGen = end - start;
        return keyPair;
    }
    /**
     * Generate hybrid key pair (both Kyber and SPHINCS+)
     * @returns {Promise<{kyberKeys: {publicKey: Uint8Array, secretKey: Uint8Array}, sphincsKeys: {publicKey: Uint8Array, secretKey: Uint8Array}}>}
     */
    async generateHybridKeyPair() {
        // Generate both key pairs in parallel
        const [kyberKeys, sphincsKeys] = await Promise.all([
            this.generateKyberKeyPair(),
            this.generateSphincsKeyPair()
        ]);
        return {
            kyberKeys,
            sphincsKeys
        };
    }
    /**
     * Encrypt data using hybrid encryption (Kyber + Classical)
     * @param {Uint8Array} data - Data to encrypt
     * @param {Uint8Array} kyberPublicKey - Kyber public key
     * @returns {Promise<KyberCiphertext>} - Hybrid ciphertext
     */
    async encrypt(data, kyberPublicKey) {
        const start = perf_hooks_1.performance.now();
        // 1. Encapsulate with Kyber to get shared secret and ciphertext
        const { sharedSecret, ciphertext } = await this.kyber.encapsulate(kyberPublicKey);
        // Use shared secret as session key for data encryption
        const sessionKey = sharedSecret;
        // 2. Encrypt data with classical encryption
        const classicCiphertext = await this.classicEncrypt(data, sessionKey);
        // 3. Construct hybrid packet
        const hybridPacket = {
            version: 1,
            kyberCiphertext: ciphertext,
            classicCiphertext
        };
        const end = perf_hooks_1.performance.now();
        this.metrics.kyberEncrypt = end - start;
        return hybridPacket;
    }
    /**
     * Decrypt data using hybrid decryption (Kyber + Classical)
     * @param {KyberCiphertext} hybridPacket - Hybrid ciphertext
     * @param {Uint8Array} kyberSecretKey - Kyber secret key
     * @returns {Promise<Uint8Array>} - Decrypted data
     */
    async decrypt(hybridPacket, kyberSecretKey) {
        const start = perf_hooks_1.performance.now();
        // Verify version
        if (hybridPacket.version !== 1) {
            throw new Error(`Unsupported hybrid packet version: ${hybridPacket.version}`);
        }
        // 1. Decapsulate with Kyber to recover shared secret
        const kyberSharedSecret = await this.kyber.decapsulate(hybridPacket.kyberCiphertext, kyberSecretKey);
        // Use shared secret as session key for data decryption
        const sessionKey = kyberSharedSecret;
        // 2. Decrypt data with classical decryption
        const decryptedData = await this.classicDecrypt(hybridPacket.classicCiphertext, kyberSharedSecret);
        const end = perf_hooks_1.performance.now();
        this.metrics.kyberDecrypt = end - start;
        return decryptedData;
    }
    /**
     * Sign data using hybrid signature scheme (SPHINCS+ + Classical)
     * @param {Uint8Array} data - Data to sign
     * @param {Uint8Array} sphincsSecretKey - SPHINCS+ secret key
     * @returns {Promise<SphincsSignature>} - Hybrid signature
     */
    async sign(data, sphincsSecretKey) {
        const start = perf_hooks_1.performance.now();
        // 1. Sign with SPHINCS+
        const sphincsSignature = await this.sphincs.sign(data, sphincsSecretKey);
        // 2. Sign the data using classical crypto
        const classicSignature = await this.classicSign(data, sphincsSecretKey);
        // 3. Construct hybrid signature
        const hybridSignature = {
            version: 1,
            sphincsSignature,
            classicSignature
        };
        const end = perf_hooks_1.performance.now();
        this.metrics.sphincsSign = end - start;
        return hybridSignature;
    }
    /**
     * Verify a hybrid signature
     * @param {Uint8Array} data - The signed data
     * @param {SphincsSignature} signaturePacket - The hybrid signature
     * @param {Uint8Array} sphincsPublicKey - SPHINCS+ public key
     * @returns {Promise<boolean>} - Whether the signature is valid
     */
    async verify(data, signaturePacket, sphincsPublicKey) {
        const start = perf_hooks_1.performance.now();
        // Verify version
        if (signaturePacket.version !== 1) {
            throw new Error(`Unsupported signature packet version: ${signaturePacket.version}`);
        }
        // 1. Verify SPHINCS+ signature
        const sphincsValid = await this.sphincs.verify(data, signaturePacket.sphincsSignature, sphincsPublicKey);
        // 2. Verify the signature using classical crypto
        const classicValid = await this.classicVerify(data, signaturePacket.classicSignature, sphincsPublicKey);
        const end = perf_hooks_1.performance.now();
        this.metrics.sphincsVerify = end - start;
        // Both signatures must be valid
        return sphincsValid && classicValid;
    }
    /**
     * Encrypt data using classical cryptography
     * @param {Uint8Array} data - Data to encrypt
     * @param {Uint8Array} key - Encryption key
     * @returns {Promise<Uint8Array>} - Encrypted data
     */
    async classicEncrypt(data, key) {
        const start = perf_hooks_1.performance.now();
        // Use the classical crypto module
        const result = await this.classical.encrypt(data, key);
        const end = perf_hooks_1.performance.now();
        this.metrics.classicEncrypt = end - start;
        return result;
    }
    /**
     * Decrypt data using classical cryptography
     * @param {Uint8Array} encryptedData - Encrypted data
     * @param {Uint8Array} key - Decryption key
     * @returns {Promise<Uint8Array>} - Decrypted data
     */
    async classicDecrypt(encryptedData, key) {
        const start = perf_hooks_1.performance.now();
        // Use the classical crypto module
        const result = await this.classical.decrypt(encryptedData, key);
        const end = perf_hooks_1.performance.now();
        this.metrics.classicDecrypt = end - start;
        return result;
    }
    /**
     * Sign data using classical cryptography
     * @param {Uint8Array} data - Data to sign
     * @param {Uint8Array} key - Signing key
     * @returns {Promise<Uint8Array>} - Signature
     */
    async classicSign(data, key) {
        // In a real implementation, this would use a classical crypto library
        // For this example, we'll simulate classical signing
        return this.classical.sign(data, key);
    }
    /**
     * Verify a classical signature
     * @param {Uint8Array} data - The signed data
     * @param {Uint8Array} signature - The signature
     * @param {Uint8Array} key - Verification key
     * @returns {Promise<boolean>} - Whether the signature is valid
     */
    async classicVerify(data, signature, key) {
        // In a real implementation, this would use a classical crypto library
        // For this example, we'll simulate classical verification
        return this.classical.verify(data, signature, key);
    }
    /**
     * Serialize a Kyber ciphertext packet to binary
     * @param {KyberCiphertext} packet - The Kyber ciphertext packet
     * @returns {Uint8Array} - Serialized packet
     */
    serializeKyberCiphertext(packet) {
        // Calculate total size
        const totalSize = 1 + packet.kyberCiphertext.length + packet.classicCiphertext.length;
        // Create output buffer
        const serialized = new Uint8Array(totalSize);
        // Write version
        serialized[0] = packet.version;
        // Write Kyber ciphertext
        serialized.set(packet.kyberCiphertext, 1);
        // Write classical ciphertext
        const offset = 1 + packet.kyberCiphertext.length;
        serialized.set(packet.classicCiphertext, offset);
        return serialized;
    }
    /**
     * Deserialize a Kyber ciphertext packet from binary
     * @param {Uint8Array} data - Serialized packet
     * @returns {KyberCiphertext} - Deserialized packet
     */
    deserializeKyberCiphertext(data) {
        // Read version
        const version = data[0];
        // Read Kyber ciphertext (fixed size of 32 bytes)
        const kyberCiphertext = data.slice(1, 1 + 32);
        // Read classical ciphertext
        const offset = 1 + kyberCiphertext.length;
        const classicCiphertext = data.slice(offset);
        return {
            version,
            kyberCiphertext,
            classicCiphertext
        };
    }
    /**
     * Serialize a SPHINCS+ signature packet to binary
     * @param {SphincsSignature} packet - The SPHINCS+ signature packet
     * @returns {Uint8Array} - Serialized packet
     */
    serializeSphincsSignature(packet) {
        // Calculate total size
        const totalSize = 1 + packet.sphincsSignature.length + packet.classicSignature.length;
        // Create output buffer
        const serialized = new Uint8Array(totalSize);
        // Write version
        serialized[0] = packet.version;
        // Write SPHINCS+ signature
        serialized.set(packet.sphincsSignature, 1);
        // Write classical signature
        const offset = 1 + packet.sphincsSignature.length;
        serialized.set(packet.classicSignature, offset);
        return serialized;
    }
    /**
     * Deserialize a SPHINCS+ signature packet from binary
     * @param {Uint8Array} data - Serialized packet
     * @returns {SphincsSignature} - Deserialized packet
     */
    deserializeSphincsSignature(data) {
        // Read version
        const version = data[0];
        // Read SPHINCS+ signature (fixed size for specific parameter sets)
        // Here we use a placeholder size of 32 bytes
        const sphincsSignature = data.slice(1, 1 + 32);
        // Read classical signature
        const offset = 1 + sphincsSignature.length;
        const classicSignature = data.slice(offset);
        return {
            version,
            sphincsSignature,
            classicSignature
        };
    }
}
exports.HybridEncryption = HybridEncryption;
