/**
 * @file Cryptographic Validation Utilities
 * @description Provides validation functions for cryptographic operations
 * @security
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * @reference
 * - NIST SP 800-56B Rev. 2 (Key Establishment)
 * - NIST SP 800-57 Part 1 Rev. 5 (Key Management)
 */

/**
 * @class CryptoValidation
 * @description Provides validation functions for cryptographic operations
 * @security Ensures proper key lengths and formats
 */
export class CryptoValidation {
    /**
     * @method validateKeyLength
     * @description Validates the length of a cryptographic key
     * @param {Uint8Array} key - The key to validate
     * @param {number} expectedLength - The expected length in bytes
     * @param {string} name - The name of the key for error messages
     * @throws {Error} If key length is invalid
     */
    static validateKeyLength(key: Uint8Array, expectedLength: number, name: string): void {
        if (key.length !== expectedLength) {
            throw new Error(
                `Invalid ${name} length: expected ${expectedLength}, got ${key.length}`
            );
        }
    }

    /**
     * @method validateEncryptedData
     * @description Validates the structure of encrypted data
     * @param {Uint8Array} data - The encrypted data to validate
     * @throws {Error} If data structure is invalid
     * @security Ensures proper IV and authentication tag presence
     */
    static validateEncryptedData(data: Uint8Array): void {
        if (data.length < 28) { // IV(12) + MIN_DATA(1) + AUTH_TAG(16)
            throw new Error('Invalid encrypted data length');
        }
    }

    /**
     * @method validateKeyFormat
     * @description Validates the format and usages of a CryptoKey
     * @param {CryptoKey} key - The key to validate
     * @param {KeyUsage[]} expectedUsages - The expected key usages
     * @throws {Error} If key format is invalid
     * @security Ensures proper key usage restrictions
     */
    static async validateKeyFormat(key: CryptoKey, expectedUsages: KeyUsage[]): Promise<void> {
        const missingUsages = expectedUsages.filter(usage => !key.usages.includes(usage));
        if (missingUsages.length > 0) {
            throw new Error(`Key missing required usages: ${missingUsages.join(', ')}`);
        }
    }

    /**
     * @method validateKeyAlgorithm
     * @description Validates the algorithm of a CryptoKey
     * @param {CryptoKey} key - The key to validate
     * @param {string} expectedAlgorithm - The expected algorithm name
     * @throws {Error} If key algorithm is invalid
     */
    static validateKeyAlgorithm(key: CryptoKey, expectedAlgorithm: string): void {
        if (key.algorithm.name !== expectedAlgorithm) {
            throw new Error(
                `Invalid key algorithm: expected ${expectedAlgorithm}, got ${key.algorithm.name}`
            );
        }
    }

    /**
     * @method validateKeyExtractable
     * @description Validates if a key can be extracted
     * @param {CryptoKey} key - The key to validate
     * @param {boolean} expectedExtractable - The expected extractable state
     * @throws {Error} If key extractable state is invalid
     */
    static validateKeyExtractable(key: CryptoKey, expectedExtractable: boolean): void {
        if (key.extractable !== expectedExtractable) {
            throw new Error(
                `Invalid key extractable state: expected ${expectedExtractable}, got ${key.extractable}`
            );
        }
    }
} 