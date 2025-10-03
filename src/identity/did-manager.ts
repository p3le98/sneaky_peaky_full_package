/**
 * @fileoverview Manages Decentralized Identifiers (DIDs) and their associated documents.
 */

import { ed25519 } from '@noble/curves/ed25519';
import { base58btc } from 'multiformats/bases/base58'; // z prefix for base58btc
import { KeyManager, KeyType } from '../crypto/key-manager'; // Added KeyManager import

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
export function uint8ArrayToBase64Url(bytes: Uint8Array): string {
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

// Helper function to convert string to Base64URL string
export function stringToBase64Url(str: string): string {
  return uint8ArrayToBase64Url(new TextEncoder().encode(str));
}

// Helper function to convert Base64URL string to Uint8Array
export function base64UrlToUint8Array(str: string): Uint8Array {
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

// Helper function to convert Base64URL string to string
export function base64UrlToString(str: string): string {
  const bytes = base64UrlToUint8Array(str);
  return new TextDecoder().decode(bytes);
}

export interface DidKeyComponents {
  did: string;
  publicKey: Uint8Array; // Still return raw public key for convenience (e.g. DID creation)
  // privateKey: Uint8Array; // Raw private key no longer returned directly
  privateKeyManagerId: string; // ID for retrieving private key from KeyManager
  publicKeyManagerId: string; // ID for retrieving public key from KeyManager (optional, as pubkey is in DID)
  didDocument: DidDocument;
}

// Basic structure for a DID Document (can be expanded)
// See: https://www.w3.org/TR/did-core/
export interface DidDocument {
  '@context': string | string[];
  id: string;
  verificationMethod?: VerificationMethod[];
  authentication?: (string | VerificationMethod)[];
  assertionMethod?: (string | VerificationMethod)[];
  keyAgreement?: (string | VerificationMethod)[]; // For X25519 keys used for encryption
  capabilityInvocation?: (string | VerificationMethod)[];
  capabilityDelegation?: (string | VerificationMethod)[];
  service?: ServiceEndpoint[];
}

export interface VerificationMethod {
  id: string;
  type: string; // e.g., 'Ed25519VerificationKey2020' or 'JsonWebKey2020'
  controller: string;
  publicKeyJwk?: JsonWebKey; // For JWK representation
  publicKeyMultibase?: string; // For multibase representation (used in did:key)
}

export interface JsonWebKey {
  kty: string;
  crv?: string;
  x?: string;
  y?: string;
  // ... other JWK params
}

export interface ServiceEndpoint {
  id: string;
  type: string;
  serviceEndpoint: string | Record<string, unknown> | Record<string, unknown>[];
  description?: string;
}

// --- Verifiable Credential Structures ---
export interface VerifiableCredential {
  '@context': string | string[];
  id?: string; // VC ID, typically a UUID or HTTP URI
  type: string[]; // e.g., ["VerifiableCredential", "TrustAssertionCredential"]
  issuer: string; // Issuer's DID
  issuanceDate: string; // ISO8601 datetime
  credentialSubject: Record<string, any>; // Subject's DID and claims about them
  proof?: Proof; // Signature/proof details
}

export interface Proof {
  type: string; // e.g., "Ed25519Signature2020" (if using detached JWS with Ed25519)
  created?: string; // ISO8601 datetime of signature
  verificationMethod: string; // Issuer's verification method (key ID from DID doc)
  proofPurpose: string; // e.g., "assertionMethod"
  jws?: string; // The detached JWS signature
}

export interface TrustAssertionSubject {
  id: string; // Subject's DID (who the claim is about)
  trustValue?: number; // Normalized trust score (e.g., 0.0 to 1.0)
  trustContext?: string; // Optional context (e.g., "1on1ChatInteraction")
  // ... other specific claims can be added
}
// --- End VC Structures ---

export class DidManager {

  /**
   * Generates a new 'did:key' identifier based on an Ed25519 key pair.
   * The public key is multicodec-prefixed (0xed for Ed25519) and then base58btc-encoded.
   * The generated keys are stored using the provided KeyManager instance.
   * @param keyManager Instance of KeyManager to store the generated keys.
   * @returns {Promise<DidKeyComponents>} An object containing the DID, public key, IDs for KeyManager, and DID document.
   */
  static async generateDidKey(keyManager: KeyManager): Promise<DidKeyComponents> {
    const privateKeyBytes = ed25519.utils.randomPrivateKey();
    const publicKeyBytes = ed25519.getPublicKey(privateKeyBytes);

    // Store keys in KeyManager
    // For DIDs, keys are typically long-lived unless explicitly rotated.
    // We can set a very long lifetime or null if KeyManager supports it for no expiry.
    // Let's assume a default long lifetime for now or rely on KeyManager's default if lifetime is omitted.
    const privateKeyManagerId = await keyManager.importKey(
      privateKeyBytes,
      { type: KeyType.DID_ED25519_PRIVATE_KEY, keyLength: privateKeyBytes.length }, // No specific lifetime, rely on KM default or non-expiring
      'did_ed25519_priv' // Optional prefix for the keyId that KeyManager might use
    );
    const publicKeyManagerId = await keyManager.importKey(
      publicKeyBytes,
      { type: KeyType.DID_ED25519_PUBLIC_KEY, keyLength: publicKeyBytes.length },
      'did_ed25519_pub'
    );

    // Prepend the multicodec prefix for Ed25519 public keys to the raw public key
    const prefixedPublicKey = new Uint8Array(ED25519_PUBKEY_MULTI_CODEC.length + publicKeyBytes.length);
    prefixedPublicKey.set(ED25519_PUBKEY_MULTI_CODEC);
    prefixedPublicKey.set(publicKeyBytes, ED25519_PUBKEY_MULTI_CODEC.length);

    // Encode the prefixed public key using base58btc (multiformats 'z' prefix is added by the library)
    const publicKeyMultibase = base58btc.encode(prefixedPublicKey);
    
    const did = `did:key:${publicKeyMultibase}`;
    
    const didDocument = DidManager.createDidKeyDocument(did, publicKeyMultibase);

    return {
      did,
      publicKey: publicKeyBytes, // Return raw public key for immediate use in DID construction / verificationMethod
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
  static createDidKeyDocument(did: string, publicKeyMultibase: string): DidDocument {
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
  static async sign(keyManager: KeyManager, privateKeyManagerId: string, data: Uint8Array): Promise<Uint8Array> {
    const privateKey = await keyManager.getKey(privateKeyManagerId);
    if (!privateKey) {
      throw new Error(`Private key not found in KeyManager for ID: ${privateKeyManagerId}`);
    }
    try {
      return await ed25519.sign(data, privateKey);
    } catch (error) {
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
  static async verify(did: string, data: Uint8Array, signature: Uint8Array): Promise<boolean> {
    if (!did.startsWith('did:key:z')) {
      throw new Error('Invalid did:key format. Must start with \'did:key:z\'.');
    }
    const publicKeyMultibase = did.substring('did:key:'.length);
    
    try {
      const prefixedPublicKey = base58btc.decode(publicKeyMultibase);
      // Verify the multicodec prefix
      if (prefixedPublicKey.length < ED25519_PUBKEY_MULTI_CODEC.length || 
          !ED25519_PUBKEY_MULTI_CODEC.every((val, index) => val === prefixedPublicKey[index])) {
        throw new Error('Invalid Ed25519 multicodec prefix in did:key.');
      }
      const publicKey = prefixedPublicKey.slice(ED25519_PUBKEY_MULTI_CODEC.length);
      
      if (publicKey.length !== 32) { // Ed25519 public keys are 32 bytes
          throw new Error('Extracted public key is not 32 bytes long for Ed25519.');
      }

      return await ed25519.verify(signature, data, publicKey);
    } catch (error) {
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
  static async createSignedTrustVc(
    keyManager: KeyManager,
    issuerDidComponents: { did: string; privateKeyManagerId: string; verificationMethodId?: string },
    subjectDid: string,
    trustValue: number,
    trustContext?: string
  ): Promise<VerifiableCredential> {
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
      alg: 'EdDSA', // EdDSA is the algorithm for Ed25519 in JWS
      typ: 'VC+JWT', // Standard type for Verifiable Credentials using JWT representation
      kid: verificationMethod, // Key ID: DID URL pointing to the verification key
    };
    const protectedHeaderBase64Url = stringToBase64Url(JSON.stringify(protectedHeader));

    // 2. Construct the VC Payload (without the proof)
    const vcPayload: VerifiableCredential = {
      '@context': [
        'https://www.w3.org/2018/credentials/v1',
        // Potentially add a custom context if TrustAssertionSubject has specific terms
      ],
      id: vcId,
      type: ['VerifiableCredential', 'TrustAssertionCredential'], // Example type
      issuer: issuerDidComponents.did,
      issuanceDate: now,
      credentialSubject: {
        id: subjectDid,
        trustValue: trustValue,
        ...(trustContext && { trustContext: trustContext }),
      } as TrustAssertionSubject,
      // Proof will be added after signing
    };
    const vcPayloadBase64Url = stringToBase64Url(JSON.stringify(vcPayload));

    // 3. Prepare Signing Input: BASE64URL(ProtectedHeader) + "." + BASE64URL(Payload)
    const signingInputString = `${protectedHeaderBase64Url}.${vcPayloadBase64Url}`;
    const signingInputBytes = new TextEncoder().encode(signingInputString);

    // 4. Sign the input
    const signatureBytes = await DidManager.sign(
      keyManager,
      issuerDidComponents.privateKeyManagerId,
      signingInputBytes
    );
    const signatureBase64Url = uint8ArrayToBase64Url(signatureBytes);

    // 5. Construct Detached JWS: BASE64URL(ProtectedHeader) + ".." + BASE64URL(Signature)
    const detachedJws = `${protectedHeaderBase64Url}..${signatureBase64Url}`;

    // 6. Assemble Final VC with Proof
    vcPayload.proof = {
      type: 'Ed25519Signature2020', // Standard suite for Ed25519 signatures
      created: now,
      verificationMethod: verificationMethod, // The DID URL of the key
      proofPurpose: 'assertionMethod', // Purpose of the proof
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
  static async resolveDidKey(did: string): Promise<DidDocument | null> {
    if (!did.startsWith('did:key:z')) {
      console.error('Invalid did:key format. Must start with \'did:key:z\'.');
      return null;
    }
    const publicKeyMultibase = did.substring('did:key:'.length);

    try {
      const prefixedPublicKey = base58btc.decode(publicKeyMultibase);
      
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
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`Error resolving did:key ${did}: ${errorMessage}`);
      return null;
    }
  }

  // TODO: Add methods for:
  // - Deriving X25519 key from Ed25519 key for keyAgreement if desired.
} 