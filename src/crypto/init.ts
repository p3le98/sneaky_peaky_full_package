/**
 * @fileoverview Crypto Architecture Initialization
 * Initializes the crypto architecture for the application
 */

import { SecureStorage } from './secure-storage';
import { 
  CryptoProvider, 
  registerCryptoProviders, 
  createOptimalProviderAsync,
  HardwareSecuredProvider,
  QuantumResistantProvider
} from './providers';
import { KeyManager } from './key-manager';
import { RatchetSessionManager } from './ratchet-session-manager';
import { ProtocolVersionManager, CURRENT_PROTOCOL_VERSION } from './protocol-version';

/**
 * Application crypto context
 */
export interface CryptoContext {
  storage: SecureStorage;
  provider: CryptoProvider;
  keyManager: KeyManager;
  sessionManager: RatchetSessionManager;
  protocolVersion: typeof CURRENT_PROTOCOL_VERSION;
}

/**
 * Initialize crypto architecture with optimal security settings
 * @deprecated Use initCryptoAsync instead
 */
export async function initCrypto(
  options: {
    requireQuantumResistance?: boolean;
    useHardwareSecurity?: boolean;
  } = {}
): Promise<CryptoContext> {
  return initCryptoAsync(options);
}

/**
 * Initialize crypto architecture with optimal security settings and proper async initialization
 */
export async function initCryptoAsync(
  options: {
    requireQuantumResistance?: boolean;
    useHardwareSecurity?: boolean;
  } = {}
): Promise<CryptoContext> {
  // Initialize storage
  const storage = new SecureStorage();
  
  // Register crypto providers
  registerCryptoProviders(storage);
  
  // Create optimal provider with async initialization
  const provider = await createOptimalProviderAsync(
    storage,
    options.requireQuantumResistance
  );
  
  // Initialize key manager
  const keyManager = new KeyManager(storage, provider);
  
  // Initialize session manager
  const sessionManager = new RatchetSessionManager(storage, keyManager, provider);
  await sessionManager.initialize();
  
  return {
    storage,
    provider,
    keyManager,
    sessionManager,
    protocolVersion: CURRENT_PROTOCOL_VERSION
  };
}

/**
 * Check if hardware security is available on this device
 */
export async function isHardwareSecurityAvailable(
  storage: SecureStorage
): Promise<boolean> {
  try {
    // Create a hardware provider to check availability
    const provider = new HardwareSecuredProvider(storage);
    await provider.initialize();
    return await provider.isHardwareSecurityAvailable();
  } catch (error) {
    console.warn('Hardware security not available:', error);
    return false;
  }
}

/**
 * Check if post-quantum cryptography is available
 */
export async function isQuantumResistanceAvailable(
  storage: SecureStorage
): Promise<boolean> {
  try {
    // Create a quantum-resistant provider
    const provider = await createOptimalProviderAsync(storage, true);
    
    // Generate a test key pair to verify support
    await provider.generateKeyPair();
    
    return true;
  } catch (error) {
    console.warn('Quantum-resistant cryptography not available:', error);
    return false;
  }
}

/**
 * Check if a session is using quantum-resistant cryptography
 */
export async function isSessionQuantumResistant(
  crypto: CryptoContext,
  chatId: string,
  peerId: string
): Promise<boolean> {
  try {
    const sessions = await crypto.sessionManager.listSessions();
    const session = sessions.find(s => s.chatId === chatId && s.peerId === peerId);
    return session ? session.quantumResistant : false;
  } catch (error) {
    console.warn('Failed to check session quantum resistance:', error);
    return false;
  }
}

/**
 * Upgrade a session to use quantum-resistant cryptography
 * This initiates a rekeying process that maintains forward secrecy
 * while upgrading the security parameters of the session.
 */
export async function upgradeSessionToQuantumResistant(
  crypto: CryptoContext,
  chatId: string,
  peerId: string,
  peerPqcPublicKeyBytes: Uint8Array
): Promise<{ success: boolean; pqcCiphertext?: Uint8Array }> {
  try {
    // First check if already quantum resistant
    if (await isSessionQuantumResistant(crypto, chatId, peerId)) {
      // Consider if we need to signal that no upgrade (and thus no ciphertext) was generated.
      // For now, returning success: true without ciphertext seems reasonable.
      return { success: true };
    }

    // Ensure the current provider supports PQC KEM operations (encapsulate)
    // This relies on initCryptoAsync having set up the correct provider.
    // A more robust check might involve checking provider.name or capabilities.
    if (!('encapsulate' in crypto.provider && typeof crypto.provider.encapsulate === 'function')) {
      console.error('Crypto provider does not support PQC KEM encapsulation.');
      // This cast is made assuming the check above or prior logic ensures it's a QRP.
      // However, a direct cast without a runtime check is risky.
      // Let's assume for now that if we are here, the provider is QuantumResistantProvider.
      // This is a simplification; proper type guarding or a dedicated PQC provider instance might be better.
      throw new Error('Current provider is not a QuantumResistantProvider or does not have encapsulate method.');
    }
    const pqcProvider = crypto.provider as QuantumResistantProvider;


    // Perform PQC KEM encapsulation with the peer's PQC public key
    const { sharedSecret: pqcSharedSecret, encapsulatedDataBytes: pqcCiphertext } = await pqcProvider.encapsulate(peerPqcPublicKeyBytes);
    
    // Delete the current session (if it exists, though getSessionState would have thrown if not)
    // It's possible the session was deleted between the check and here in a concurrent environment.
    // For simplicity, we'll proceed assuming it still exists or deleteSession handles non-existence gracefully.
    try {
    await crypto.sessionManager.deleteSession(chatId, peerId);
    } catch (e) {
      // If session didn't exist, that's fine for creating a new one.
      console.warn(`Attempted to delete session ${chatId}-${peerId} during PQC upgrade, but it might not have existed:`, e);
    }
    
    // Create a new session with quantum resistance using the KEM-derived shared secret
    await crypto.sessionManager.initializeSession(chatId, peerId, true, { // Assuming initiator role for upgrade logic for now
      sharedSecret: pqcSharedSecret,
      requireQuantumResistance: true
      // Other session parameters (like peerRatchetKey) might need to be preserved or re-negotiated.
      // For now, focusing on the PQC secret establishment.
    });
    
    // Return success and the PQC ciphertext to be sent to the peer
    return { success: true, pqcCiphertext: pqcCiphertext };
  } catch (error) {
    console.error('Failed to upgrade session to quantum-resistant:', error);
    return { success: false };
  }
}

/**
 * Completes a PQC session upgrade on the responder side after receiving KEM data.
 * @param crypto The crypto context.
 * @param chatId The chat ID.
 * @param peerId The peer ID (initiator of the upgrade).
 * @param pqcCiphertext The KEM ciphertext received from the initiator.
 * @param ownPqcPrivateKeyBytes The responder's own PQC private key.
 * @returns Promise resolving to an object indicating success.
 */
export async function completePqcSessionUpgrade(
  crypto: CryptoContext,
  chatId: string,
  peerId: string, // This is the ID of the peer who initiated the upgrade
  pqcCiphertext: Uint8Array,
  ownPqcPrivateKeyBytes: Uint8Array
): Promise<{ success: boolean }> {
  try {
    if (!('decapsulate' in crypto.provider && typeof crypto.provider.decapsulate === 'function')) {
      console.error('Crypto provider does not support PQC KEM decapsulation for upgrade.');
      return { success: false };
    }
    const pqcProvider = crypto.provider as QuantumResistantProvider;

    // Decapsulate the KEM data to get the shared secret
    const sharedSecret = await pqcProvider.decapsulate(pqcCiphertext, ownPqcPrivateKeyBytes);

    if (!sharedSecret) {
      console.error('PQC KEM decapsulation failed during upgrade completion.');
      return { success: false };
    }

    // It's important to fetch existing session parameters to carry them over if needed,
    // e.g., other ratchet state or configurations not directly part of the shared secret.
    // For simplicity, we are just re-initializing with the new secret and PQC flag.
    // A more robust implementation might preserve parts of the old session state if applicable
    // or ensure the RatchetSessionManager handles this transition smoothly.
    
    // Delete the current session before re-initializing as PQC responder
    try {
      await crypto.sessionManager.deleteSession(chatId, peerId);
    } catch (e) {
      console.warn(`Attempted to delete session ${chatId}-${peerId} during PQC upgrade completion, but it might not have existed or failed:`, e);
      // Proceeding, as the goal is to establish the new PQC session.
    }

    // Initialize the session as a PQC responder with the new shared secret
    await crypto.sessionManager.initializeSession(chatId, peerId, false, { // false for isInitiator (responder)
      sharedSecret: sharedSecret,
      requireQuantumResistance: true,
      // Other session parameters might need to be preserved or re-negotiated if this were a full migration framework.
      // For this PQC upgrade, the core is the new shared secret and PQC flag.
    });

    console.log(`PQC session upgrade completed for responder with ${peerId} in chat ${chatId}.`);
    return { success: true };

  } catch (error) {
    console.error(`Failed to complete PQC session upgrade for responder with ${peerId}:`, error);
    return { success: false };
  }
}

/**
 * Create a new secure messaging session
 */
export async function createSecureSession(
  crypto: CryptoContext,
  chatId: string,
  peerId: string,
  options: {
    isInitiator: boolean;
    sharedSecret?: Uint8Array;
    peerRatchetKey?: Uint8Array;
    requireQuantumResistance?: boolean;
    useHeaderEncryption?: boolean;
    allowOutOfOrderMessages?: boolean;
    protocolVersion?: string;
    maxMessageSize?: number;
    agreedExtensions?: string[];

    // PQC KEM specific options
    peerPqcPublicKeyBytes?: Uint8Array;   // Initiator: Peer's PQC public key
    pqcCiphertextBytes?: Uint8Array;      // Responder: Ciphertext received from initiator
    ownPqcPrivateKeyBytes?: Uint8Array;   // Responder: Own PQC private key for decapsulation
  }
): Promise<{ success: boolean; pqcCiphertext?: Uint8Array; finalSharedSecret?: Uint8Array }> {
  // Check for protocol version compatibility
  if (options.protocolVersion) {
    const currentVersionObj = crypto.protocolVersion;
    const currentVersion = `${currentVersionObj.major}.${currentVersionObj.minor}.${currentVersionObj.patch}`;
    
    if (options.protocolVersion !== currentVersion) {
      console.warn(`Using different protocol version: ${options.protocolVersion} (current: ${currentVersion})`);
      // In a production implementation, you would apply protocol version specific behavior here
    }
  }
  
  let finalSharedSecret = options.sharedSecret;
  let pqcCiphertextForPeer: Uint8Array | undefined = undefined;

  if (options.requireQuantumResistance && !finalSharedSecret) {
    if (!('encapsulate' in crypto.provider && 'decapsulate' in crypto.provider && typeof crypto.provider.encapsulate === 'function' && typeof crypto.provider.decapsulate === 'function')) {
      console.error('Crypto provider does not support all required PQC KEM operations (encapsulate/decapsulate).');
      return { success: false };
    }
    const pqcProvider = crypto.provider as QuantumResistantProvider;

    try {
      if (options.isInitiator) {
        if (!options.peerPqcPublicKeyBytes) {
          console.error('PQC Initiator: Missing peerPqcPublicKeyBytes.');
          return { success: false };
        }
        const kemResult = await pqcProvider.encapsulate(options.peerPqcPublicKeyBytes);
        finalSharedSecret = kemResult.sharedSecret;
        pqcCiphertextForPeer = kemResult.encapsulatedDataBytes;
      } else { // Responder
        if (!options.pqcCiphertextBytes) {
          console.error('PQC Responder: Missing pqcCiphertextBytes.');
          return { success: false };
        }
        if (!options.ownPqcPrivateKeyBytes) {
          console.error('PQC Responder: Missing ownPqcPrivateKeyBytes for decapsulation.');
          return { success: false };
        }
        finalSharedSecret = await pqcProvider.decapsulate(options.pqcCiphertextBytes, options.ownPqcPrivateKeyBytes);
      }
    } catch (error) {
      console.error('PQC KEM operation failed:', error);
      return { success: false };
    }
  }

  if (!finalSharedSecret && options.isInitiator && !options.peerRatchetKey && options.requireQuantumResistance) {
    // If PQC was required, KEM was attempted, and it failed to produce a finalSharedSecret for the initiator.
    console.error('Cannot create PQC session: KEM failed to produce a shared secret for initiator.');
    return { success: false };
  }
  if (!finalSharedSecret && !options.isInitiator && options.requireQuantumResistance) {
    // If PQC was required for responder, KEM was attempted and failed.
    console.error('Cannot create PQC session: KEM failed to produce a shared secret for responder.');
    return { success: false };
  }
  // If not requiring quantum resistance, and no sharedSecret provided, RatchetSessionManager handles DHR.
  // If options.sharedSecret was provided, that will be used.

  const sessionConfig = {
    sharedSecret: finalSharedSecret,
    peerRatchetKey: options.peerRatchetKey,
    requireQuantumResistance: options.requireQuantumResistance,
    useHeaderEncryption: options.useHeaderEncryption !== false,
    allowOutOfOrderMessages: options.allowOutOfOrderMessages !== false,
    maxMessageSize: options.maxMessageSize || 100 * 1024 * 1024,
    agreedExtensions: options.agreedExtensions || [],
    protocolVersion: options.protocolVersion || `${crypto.protocolVersion.major}.${crypto.protocolVersion.minor}.${crypto.protocolVersion.patch}`
  };
  
  // In createSecureSession, after KEM or decapsulation, gather PQC metadata
  let pqcMetadata: any = {};
  if (options.requireQuantumResistance) {
    pqcMetadata.pqcAlgorithm = 'KyberX448Hybrid'; // Or make this dynamic if needed
    if (crypto.keyManager && typeof crypto.keyManager.getOwnPqcPublicKeyId === 'function') {
      pqcMetadata.localPqcPublicKeyId = await crypto.keyManager.getOwnPqcPublicKeyId();
    }
    if (options.peerPqcPublicKeyBytes && typeof crypto.keyManager.getPeerPqcPublicKeyIdByBytes === 'function') {
      pqcMetadata.peerPqcPublicKeyId = await crypto.keyManager.getPeerPqcPublicKeyIdByBytes(options.peerPqcPublicKeyBytes);
    }
    if (pqcCiphertextForPeer) {
      pqcMetadata.kemCiphertext = pqcCiphertextForPeer;
    }
  }
  
  try {
    // Ensure a shared secret is available if this isn't a DHR initiation by the RatchetSessionManager itself.
    // RatchetSessionManager.initializeSession expects a sharedSecret if isInitiator is true AND no peerRatchetKey is given,
    // OR if isInitiator is false.
    // The KEM above provides this for PQC cases. For non-PQC, options.sharedSecret is used.
    // If finalSharedSecret is STILL undefined here, it means no pre-shared, no PQC KEM success,
    // and if it's a responder, or an initiator without a peerRatchetKey, it's an issue.
    if (!finalSharedSecret && (options.isInitiator ? !options.peerRatchetKey : true) ) {
        console.error('Cannot initialize session: No shared secret available or derived, and not a DHR initial exchange setup.');
        return { success: false };
    }

  await crypto.sessionManager.initializeSession(
    chatId,
    peerId,
    options.isInitiator,
      {
        ...sessionConfig,
        ...pqcMetadata
      }
  );
  } catch (error) {
    console.error(`Failed to initialize session with RatchetSessionManager:`, error);
    return { success: false };
  }
  
  console.log(`Created secure session with ${peerId} in chat ${chatId} with parameters:`, {
    requireQuantumResistance: sessionConfig.requireQuantumResistance,
    useHeaderEncryption: sessionConfig.useHeaderEncryption,
    allowOutOfOrderMessages: sessionConfig.allowOutOfOrderMessages,
    protocolVersion: sessionConfig.protocolVersion,
    extensionsCount: sessionConfig.agreedExtensions.length,
    pqcInitiated: (options.requireQuantumResistance && !options.sharedSecret)
  });

  return { success: true, pqcCiphertext: pqcCiphertextForPeer, finalSharedSecret };
}

/**
 * Encrypt a message for secure transmission
 */
export async function encryptMessage(
  crypto: CryptoContext,
  chatId: string,
  peerId: string,
  message: Uint8Array
): Promise<Uint8Array> {
  return crypto.sessionManager.encryptMessage(chatId, peerId, message);
}

/**
 * Decrypt a received secure message
 */
export async function decryptMessage(
  crypto: CryptoContext,
  chatId: string,
  peerId: string,
  encryptedMessage: Uint8Array
): Promise<Uint8Array> {
  return crypto.sessionManager.decryptMessage(chatId, peerId, encryptedMessage);
}

/**
 * List all secure sessions
 */
export async function listSecureSessions(crypto: CryptoContext): Promise<any[]> {
  return crypto.sessionManager.listSessions();
}

/**
 * Delete a secure session
 */
export async function deleteSecureSession(
  crypto: CryptoContext,
  chatId: string,
  peerId: string
): Promise<void> {
  return crypto.sessionManager.deleteSession(chatId, peerId);
} 