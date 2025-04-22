/**
 * @file Post-Quantum Cryptography Type Definitions per BSI TR-02102-1 §6.2
 * @description Type definitions for liboqs-node binding to Open Quantum Safe library
 * @security [BSI-PQC-Profile] Compliant with BSI recommendations for post-quantum cryptography
 * @reference NIST FIPS 203 (Draft), NIST FIPS 204 (Draft)
 * @compliance BSI TR-02102-1 §6.2 (Post-Quantum Cryptography)
 */

declare module '@open-quantum-safe/liboqs-node' {
    /**
     * @interface KeyPair
     * @description Represents a quantum-resistant key pair
     * @security Contains both public and private key material for PQC algorithms
     */
    export interface KeyPair {
        publicKey: Uint8Array;
        privateKey: Uint8Array;
    }

    /**
     * @interface EncapsulationResult
     * @description Result of a key encapsulation operation
     * @security Contains both the ciphertext and shared secret
     * @compliance BSI TR-02102-1 §6.2.5 (Key Encapsulation Mechanisms)
     */
    export interface EncapsulationResult {
        ciphertext: Uint8Array;
        sharedSecret: Uint8Array;
    }

    /**
     * @namespace kyber
     * @description CRYSTALS-Kyber implementation (lattice-based KEM)
     * @security BSI-approved post-quantum KEM algorithm
     * @compliance BSI TR-02102-1 §6.2.2 (Parameter Selection)
     */
    export const kyber: {
        /**
         * @method keypair
         * @description Generates a Kyber key pair
         * @param {string} params - Parameter set ('kyber512', 'kyber768', 'kyber1024')
         * @returns {Promise<KeyPair>} Generated key pair
         * @security BSI recommends kyber768 or higher
         */
        keypair(params: string): Promise<KeyPair>;
        
        /**
         * @method encapsulate
         * @description Encapsulates a shared secret using recipient's public key
         * @param {string} params - Parameter set ('kyber512', 'kyber768', 'kyber1024')
         * @param {Uint8Array} publicKey - Recipient's public key
         * @returns {Promise<EncapsulationResult>} Ciphertext and shared secret
         */
        encapsulate(params: string, publicKey: Uint8Array): Promise<EncapsulationResult>;
        
        /**
         * @method decapsulate
         * @description Decapsulates a shared secret using recipient's private key
         * @param {string} params - Parameter set ('kyber512', 'kyber768', 'kyber1024')
         * @param {Uint8Array} ciphertext - Encapsulated ciphertext
         * @param {Uint8Array} privateKey - Recipient's private key
         * @returns {Promise<Uint8Array>} Decapsulated shared secret
         */
        decapsulate(params: string, ciphertext: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array>;
        
        /**
         * @property {number} publicKeyLength - Length of Kyber public key in bytes
         * @constant
         */
        publicKeyLength: number;
    };

    /**
     * @namespace dilithium
     * @description CRYSTALS-Dilithium implementation (lattice-based signature)
     * @security BSI-approved post-quantum signature algorithm
     * @compliance BSI TR-02102-1 §6.2.2 (Parameter Selection)
     */
    export const dilithium: {
        /**
         * @method keypair
         * @description Generates a Dilithium key pair
         * @param {string} params - Parameter set ('dilithium2', 'dilithium3', 'dilithium5')
         * @returns {Promise<KeyPair>} Generated key pair
         * @security BSI recommends dilithium3 or higher
         */
        keypair(params: string): Promise<KeyPair>;
        
        /**
         * @method sign
         * @description Signs a message using the private key
         * @param {string} params - Parameter set ('dilithium2', 'dilithium3', 'dilithium5')
         * @param {Uint8Array} message - Message to sign
         * @param {Uint8Array} privateKey - Signer's private key
         * @returns {Promise<Uint8Array>} Cryptographic signature
         */
        sign(params: string, message: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array>;
        
        /**
         * @method verify
         * @description Verifies a signature using the public key
         * @param {string} params - Parameter set ('dilithium2', 'dilithium3', 'dilithium5')
         * @param {Uint8Array} message - Original message
         * @param {Uint8Array} signature - Signature to verify
         * @param {Uint8Array} publicKey - Signer's public key
         * @returns {Promise<boolean>} Verification result
         */
        verify(params: string, message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): Promise<boolean>;
        
        /**
         * @property {number} publicKeyLength - Length of Dilithium public key in bytes
         * @constant
         */
        publicKeyLength: number;
    };
} 