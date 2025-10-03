"use strict";
/**
 * @fileoverview Manages Decentralized Identifiers (DIDs) and their associated documents.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DidManager = exports.base64UrlToString = exports.base64UrlToUint8Array = exports.stringToBase64Url = exports.uint8ArrayToBase64Url = void 0;
const ed25519_1 = require("@noble/curves/ed25519");
const base58_1 = require("multiformats/bases/base58"); // z prefix for base58btc
const key_manager_1 = require("../crypto/key-manager"); // Added KeyManager import
// Multicodec prefix for Ed25519 public keys (0xed for ed25519-pub)
// More accurately, 0xed is the code for ed25519-pub. The full prefix including varint encoding of the code itself might be just 0xed if no further length specifier for the code itself is needed by multicodec.
// For did:key, the raw public key bytes are prefixed with the multicodec code for the key type.
// ed25519-pub has code 0xed. So, we prepend [0xed, 0x01] traditionally, but often just 0xed is used for direct ed25519 keys.
// Let's verify common practice for did:key:z(Ed25519).
// According to https://w3c-ccg.github.io/did-method-key/#format, for Ed25519 the multicodec is 0xed then the 32-byte public key.
// The varint encoding of 0xed is just 0xed if it's < 128. Some libraries might add 0x01 as a version or sub-type, but pure 0xed is common for Ed25519 keys.
// The did:key spec example shows `did:key:z6Mk...` which implies a multicodec prefix is used before base58btc encoding.
// The multicodec table shows ed25519-pub as 0xed. Let's use this directly.
const ED25519_PUBKEY_MULTI_CODEC = new Uint8Array([0xed]);
// Helper function to convert Uint8Array to Base64URL string
function uint8ArrayToBase64Url(bytes) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
        .replace(new RegExp('\\+', 'g'), '-')
        .replace(new RegExp('/', 'g'), '_')
        .replace(new RegExp('=', 'g'), '');
}
exports.uint8ArrayToBase64Url = uint8ArrayToBase64Url;
// Helper function to convert string to Base64URL string
function stringToBase64Url(str) {
    return uint8ArrayToBase64Url(new TextEncoder().encode(str));
}
exports.stringToBase64Url = stringToBase64Url;
// Helper function to convert Base64URL string to Uint8Array
function base64UrlToUint8Array(str) {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    // Pad with '=' characters until length is a multiple of 4
    while (base64.length % 4) {
        base64 += '=';
    }
    const binary_string = atob(base64);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes;
}
exports.base64UrlToUint8Array = base64UrlToUint8Array;
// Helper function to convert Base64URL string to string
function base64UrlToString(str) {
    const bytes = base64UrlToUint8Array(str);
    return new TextDecoder().decode(bytes);
}
exports.base64UrlToString = base64UrlToString;
// --- End VC Structures ---
class DidManager {
    /**
     * Generates a new 'did:key' identifier based on an Ed25519 key pair.
     * The public key is multicodec-prefixed (0xed for Ed25519) and then base58btc-encoded.
     * The generated keys are stored using the provided KeyManager instance.
     * @param keyManager Instance of KeyManager to store the generated keys.
     * @returns {Promise<DidKeyComponents>} An object containing the DID, public key, IDs for KeyManager, and DID document.
     */
    static async generateDidKey(keyManager) {
        const privateKeyBytes = ed25519_1.ed25519.utils.randomPrivateKey();
        const publicKeyBytes = ed25519_1.ed25519.getPublicKey(privateKeyBytes);
        // Store keys in KeyManager
        // For DIDs, keys are typically long-lived unless explicitly rotated.
        // We can set a very long lifetime or null if KeyManager supports it for no expiry.
        // Let's assume a default long lifetime for now or rely on KeyManager's default if lifetime is omitted.
        const privateKeyManagerId = await keyManager.importKey(privateKeyBytes, { type: key_manager_1.KeyType.DID_ED25519_PRIVATE_KEY, keyLength: privateKeyBytes.length }, // No specific lifetime, rely on KM default or non-expiring
        'did_ed25519_priv' // Optional prefix for the keyId that KeyManager might use
        );
        const publicKeyManagerId = await keyManager.importKey(publicKeyBytes, { type: key_manager_1.KeyType.DID_ED25519_PUBLIC_KEY, keyLength: publicKeyBytes.length }, 'did_ed25519_pub');
        // Prepend the multicodec prefix for Ed25519 public keys to the raw public key
        const prefixedPublicKey = new Uint8Array(ED25519_PUBKEY_MULTI_CODEC.length + publicKeyBytes.length);
        prefixedPublicKey.set(ED25519_PUBKEY_MULTI_CODEC);
        prefixedPublicKey.set(publicKeyBytes, ED25519_PUBKEY_MULTI_CODEC.length);
        // Encode the prefixed public key using base58btc (multiformats 'z' prefix is added by the library)
        const publicKeyMultibase = base58_1.base58btc.encode(prefixedPublicKey);
        const did = `did:key:${publicKeyMultibase}`;
        const didDocument = DidManager.createDidKeyDocument(did, publicKeyMultibase);
        return {
            did,
            publicKey: publicKeyBytes,
            privateKeyManagerId,
            publicKeyManagerId,
            didDocument,
        };
    }
    /**
     * Creates a DID Document for a 'did:key' identifier.
     * @param did The 'did:key' string (e.g., "did:key:z...").
     * @param publicKeyMultibase The multibase encoded public key part of the DID (e.g., "z...").
     * @returns {DidDocument} The generated DID Document.
     */
    static createDidKeyDocument(did, publicKeyMultibase) {
        const verificationMethodId = `${did}#${publicKeyMultibase}`;
        // Note: For Ed25519VerificationKey2020, publicKeyBase58 was common, but publicKeyMultibase is more current.
        // The context 'https://w3id.org/security/suites/ed25519-2020/v1' aligns with Ed25519VerificationKey2020.
        // If using 'Multikey' type, context would be different, and format more like publicKeyJwk or publicKeyMultibase.
        return {
            '@context': [
                'https://www.w3.org/ns/did/v1',
                'https://w3id.org/security/suites/ed25519-2020/v1'
            ],
            id: did,
            verificationMethod: [{
                    id: verificationMethodId,
                    type: 'Ed25519VerificationKey2020',
                    controller: did,
                    publicKeyMultibase: publicKeyMultibase, // Standard property for this encoding
                }],
            authentication: [verificationMethodId],
            assertionMethod: [verificationMethodId],
            capabilityDelegation: [verificationMethodId],
            capabilityInvocation: [verificationMethodId],
            // keyAgreement: [verificationMethodId], // Ed25519 is for signing. For ECDH, a separate X25519 key/verificationMethod would be listed here.
            // If we derive X25519 from Ed25519, it needs different type and context.
        };
    }
    /**
     * Signs data using the private key associated with a DID (via its KeyManager ID).
     * @param keyManager Instance of KeyManager to retrieve the private key.
     * @param privateKeyManagerId The ID of the private key in KeyManager.
     * @param data The data to sign.
     * @returns {Promise<Uint8Array>} The signature.
     * @throws Error if the private key cannot be retrieved or signing fails.
     */
    static async sign(keyManager, privateKeyManagerId, data) {
        const privateKey = await keyManager.getKey(privateKeyManagerId);
        if (!privateKey) {
            throw new Error(`Private key not found in KeyManager for ID: ${privateKeyManagerId}`);
        }
        try {
            return await ed25519_1.ed25519.sign(data, privateKey);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Signing failed: ${errorMessage}`);
        }
    }
    /**
     * Verifies a signature against data using the public key from a 'did:key' identifier.
     * @param did The 'did:key' string containing the public key.
     * @param data The data that was signed.
     * @param signature The signature to verify.
     * @returns {Promise<boolean>} True if the signature is valid, false otherwise.
     * @throws Error if the DID format is invalid or public key extraction fails.
     */
    static async verify(did, data, signature) {
        if (!did.startsWith('did:key:z')) {
            throw new Error('Invalid did:key format. Must start with \'did:key:z\'.');
        }
        const publicKeyMultibase = did.substring('did:key:'.length);
        try {
            const prefixedPublicKey = base58_1.base58btc.decode(publicKeyMultibase);
            // Verify the multicodec prefix
            if (prefixedPublicKey.length < ED25519_PUBKEY_MULTI_CODEC.length ||
                !ED25519_PUBKEY_MULTI_CODEC.every((val, index) => val === prefixedPublicKey[index])) {
                throw new Error('Invalid Ed25519 multicodec prefix in did:key.');
            }
            const publicKey = prefixedPublicKey.slice(ED25519_PUBKEY_MULTI_CODEC.length);
            if (publicKey.length !== 32) { // Ed25519 public keys are 32 bytes
                throw new Error('Extracted public key is not 32 bytes long for Ed25519.');
            }
            return await ed25519_1.ed25519.verify(signature, data, publicKey);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            // Don't throw a new error here, as verify should return boolean or throw for truly exceptional cases.
            // Log the error and return false for verification failure.
            console.error(`Verification failed for ${did}: ${errorMessage}`);
            return false;
        }
    }
    /**
     * Creates and signs a Verifiable Credential asserting trust.
     * Uses a simplified JWS approach for the proof (detached signature).
     * @param keyManager Instance of KeyManager to retrieve the private key.
     * @param issuerDidComponents The DID components of the issuer (needs privateKeyManagerId and did).
     * @param subjectDid The DID of the subject the trust assertion is about.
     * @param trustValue A numerical trust value (e.g., 0.0 to 1.0).
     * @param trustContext Optional context string for the trust assertion.
     * @returns {Promise<VerifiableCredential>} The signed Verifiable Credential.
     */
    static async createSignedTrustVc(keyManager, issuerDidComponents, subjectDid, trustValue, trustContext) {
        const now = new Date().toISOString();
        const vcId = `urn:uuid:${crypto.randomUUID()}`; // Generate a unique ID for the VC
        // Determine the verificationMethodId
        // If not provided, construct it assuming a standard did:key format where the ID includes the multibase public key.
        let verificationMethod = issuerDidComponents.verificationMethodId;
        if (!verificationMethod) {
            // Extract publicKeyMultibase from the issuer's DID
            // did:key:z<publicKeyMultibase>
            const didParts = issuerDidComponents.did.split(':');
            if (didParts.length < 3 || didParts[0] !== 'did' || didParts[1] !== 'key') {
                throw new Error(`Invalid issuer DID format: ${issuerDidComponents.did}`);
            }
            const publicKeyMultibase = didParts[2];
            verificationMethod = `${issuerDidComponents.did}#${publicKeyMultibase}`;
        }
        // 1. Construct the JOSE Header
        const protectedHeader = {
            alg: 'EdDSA',
            typ: 'VC+JWT',
            kid: verificationMethod, // Key ID: DID URL pointing to the verification key
        };
        const protectedHeaderBase64Url = stringToBase64Url(JSON.stringify(protectedHeader));
        // 2. Construct the VC Payload (without the proof)
        const vcPayload = {
            '@context': [
                'https://www.w3.org/2018/credentials/v1',
                // Potentially add a custom context if TrustAssertionSubject has specific terms
            ],
            id: vcId,
            type: ['VerifiableCredential', 'TrustAssertionCredential'],
            issuer: issuerDidComponents.did,
            issuanceDate: now,
            credentialSubject: {
                id: subjectDid,
                trustValue: trustValue,
                ...(trustContext && { trustContext: trustContext }),
            },
            // Proof will be added after signing
        };
        const vcPayloadBase64Url = stringToBase64Url(JSON.stringify(vcPayload));
        // 3. Prepare Signing Input: BASE64URL(ProtectedHeader) + "." + BASE64URL(Payload)
        const signingInputString = `${protectedHeaderBase64Url}.${vcPayloadBase64Url}`;
        const signingInputBytes = new TextEncoder().encode(signingInputString);
        // 4. Sign the input
        const signatureBytes = await DidManager.sign(keyManager, issuerDidComponents.privateKeyManagerId, signingInputBytes);
        const signatureBase64Url = uint8ArrayToBase64Url(signatureBytes);
        // 5. Construct Detached JWS: BASE64URL(ProtectedHeader) + ".." + BASE64URL(Signature)
        const detachedJws = `${protectedHeaderBase64Url}..${signatureBase64Url}`;
        // 6. Assemble Final VC with Proof
        vcPayload.proof = {
            type: 'Ed25519Signature2020',
            created: now,
            verificationMethod: verificationMethod,
            proofPurpose: 'assertionMethod',
            jws: detachedJws, // The detached JWS
        };
        return vcPayload;
    }
    /**
     * Resolves a 'did:key' identifier to its DID Document.
     * For 'did:key', resolution is local as all information is in the identifier.
     * @param did The 'did:key' string to resolve.
     * @returns {Promise<DidDocument | null>} The DID Document if the DID is valid, otherwise null.
     */
    static async resolveDidKey(did) {
        if (!did.startsWith('did:key:z')) {
            console.error('Invalid did:key format. Must start with \'did:key:z\'.');
            return null;
        }
        const publicKeyMultibase = did.substring('did:key:'.length);
        try {
            const prefixedPublicKey = base58_1.base58btc.decode(publicKeyMultibase);
            // Verify the multicodec prefix for Ed25519
            if (prefixedPublicKey.length < ED25519_PUBKEY_MULTI_CODEC.length ||
                !ED25519_PUBKEY_MULTI_CODEC.every((val, index) => val === prefixedPublicKey[index])) {
                console.error('Invalid Ed25519 multicodec prefix in did:key.');
                return null;
            }
            // Extract the raw public key
            const publicKey = prefixedPublicKey.slice(ED25519_PUBKEY_MULTI_CODEC.length);
            if (publicKey.length !== 32) { // Ed25519 public keys are 32 bytes
                console.error('Extracted public key is not 32 bytes long for Ed25519.');
                return null;
            }
            // If all checks pass, create and return the DID Document
            return DidManager.createDidKeyDocument(did, publicKeyMultibase);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error(`Error resolving did:key ${did}: ${errorMessage}`);
            return null;
        }
    }
}
exports.DidManager = DidManager;
