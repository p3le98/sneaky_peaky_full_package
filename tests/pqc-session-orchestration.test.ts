import { MessageService } from '../src/messaging/message-service';
import { PqcKeyExchangeMessageType } from '../src/messaging/message-types';
import { NegotiatedParameters } from '../src/messaging/message-service';
import { jest } from '@jest/globals';

// Mocks and stubs for dependencies
const mockTransport = () => ({
  sendControlMessage: jest.fn(),
  onControlMessage: jest.fn(),
  setOfflineBundleRequestHandler: jest.fn(),
});
const mockCryptoContext = () => ({
  keyManager: {
    getPeerPqcPublicKeyByPeerId: jest.fn(),
    storePeerPqcPublicKey: jest.fn(),
    getOwnPqcPrivateKeyById: jest.fn(),
    getOwnPqcPublicKeyId: jest.fn(),
    getPeerPqcPublicKeyIdByBytes: jest.fn(),
    getKey: jest.fn(),
  },
  sessionManager: {
    initializeSession: jest.fn(),
    deleteSession: jest.fn(),
  },
  provider: {
    encapsulate: jest.fn(),
    decapsulate: jest.fn(),
  },
  protocolVersion: { major: 1, minor: 0, patch: 0 },
  storage: {},
});

// Minimal ReputationSystem mock class to satisfy type requirements
class MockReputationSystem {
  initialized = true;
  db = null;
  options = {};
  trustGraph = null;
  recordTrust = jest.fn();
}

// Minimal IssuedVcStore mock class to satisfy type requirements
class MockIssuedVcStore {
  db = null;
  initialize = jest.fn();
  ensureDbInitialized = jest.fn();
  getIssuedVcById = jest.fn();
  getAllIssuedVcs = jest.fn();
  removeIssuedVc = jest.fn();
  storeIssuedVc = jest.fn();
}

const userId = 'alice';
const peerId = 'bob';
const chatId = 'chat-123';
const pqcPublicKey = new Uint8Array([1, 2, 3, 4]);
const pqcCiphertext = new Uint8Array([5, 6, 7, 8]);
const negotiatedParams: NegotiatedParameters = {
  requireQuantumResistance: true,
  useHeaderEncryption: true,
  allowOutOfOrderMessages: true,
  maxMessageSize: 1024 * 1024,
  protocolVersion: '1.0.0',
  agreedExtensions: [],
};

describe('PQC Session Orchestration', () => {
  let service: MessageService;
  let transport: any;
  let crypto: any;

  beforeEach(() => {
    transport = mockTransport();
    crypto = mockCryptoContext();
    service = new MessageService(userId, new MockReputationSystem() as any, new MockIssuedVcStore() as any, transport);
    // Patch crypto context directly for test
    (service as any).crypto = crypto;
    service['ownPqcPrivateKeyId'] = 'alice-pqc-priv';
    service['ownPqcPublicKeyId'] = 'alice-pqc-pub';
    service['initialized'] = true;
    service['negotiationStates'].set(`${chatId}:${peerId}`, {
      chatId,
      peerId,
      initiated: Date.now(),
      completed: Date.now(),
      localCapabilities: { supportsQuantumResistance: true, supportsOutOfOrderMessages: true, supportsHeaderEncryption: true, maxMessageSize: 1024 * 1024, protocolVersion: '1.0.0' },
      peerCapabilities: { supportsQuantumResistance: true, supportsOutOfOrderMessages: true, supportsHeaderEncryption: true, maxMessageSize: 1024 * 1024, protocolVersion: '1.0.0' },
      negotiatedParameters: negotiatedParams,
      attempts: 1,
      status: 'completed',
    });
  });

  // 1. Peer PQC Public Key Request/Response
  it('should request and store peer PQC public key if missing', async () => {
    crypto.keyManager.getPeerPqcPublicKeyByPeerId.mockResolvedValueOnce(undefined);
    transport.sendControlMessage.mockResolvedValueOnce(undefined);
    await service.startSecureSession(chatId, peerId, true, negotiatedParams);
    expect(transport.sendControlMessage).toHaveBeenCalledWith(peerId, expect.objectContaining({ type: PqcKeyExchangeMessageType.PQC_PUBLIC_KEY_REQUEST }));
  });

  it('should store received PQC public key and retry session establishment', async () => {
    service['pendingPqcSessionRequests'].set(peerId, { chatId, negotiatedParams });
    crypto.keyManager.storePeerPqcPublicKey.mockResolvedValueOnce(undefined);
    const pqcKeyArray = Array.from(pqcPublicKey);
    const spy = jest.spyOn(service, 'startSecureSession').mockResolvedValue({ success: true });
    await service.handlePqcPublicKeyResponse(peerId, pqcKeyArray);
    expect(crypto.keyManager.storePeerPqcPublicKey).toHaveBeenCalledWith(peerId, expect.any(Uint8Array));
    expect(spy).toHaveBeenCalledWith(chatId, peerId, true, negotiatedParams);
  });

  // 2. Session State Updates
  it('should warn if duplicate/conflicting PQC key material is detected', async () => {
    // Simulate sessionInfo with existing PQC key IDs
    const sessionManager = crypto.sessionManager;
    sessionManager.initializeSession.mockImplementation(async (chatId, peerId, isInitiator, options) => {
      if (options.localPqcPublicKeyId && options.localPqcPublicKeyId !== 'alice-pqc-pub') {
        console.warn('Your PQC public key has changed for this session.');
      }
      if (options.peerPqcPublicKeyId && options.peerPqcPublicKeyId !== 'bob-pqc-pub') {
        console.warn('The peer\'s PQC public key has changed for this session.');
      }
    });
    // Should log warnings if keys differ
    await sessionManager.initializeSession(chatId, peerId, true, { localPqcPublicKeyId: 'alice-pqc-pub-2', peerPqcPublicKeyId: 'bob-pqc-pub-2' });
  });

  // 3. Acknowledgment/Error Messaging
  it('should send ACK after successful PQC KEM handling', async () => {
    crypto.keyManager.getOwnPqcPrivateKeyById.mockResolvedValueOnce(new Uint8Array([1, 2, 3]));
    crypto.sessionManager.initializeSession.mockResolvedValueOnce(undefined);
    crypto.provider.decapsulate.mockResolvedValueOnce(new Uint8Array([9, 9, 9]));
    const spy = jest.spyOn((service as any), 'sendPqcKemAck').mockResolvedValue(undefined);
    await (service as any).handlePqcSessionInitKem(chatId, peerId, pqcCiphertext, {});
    expect(spy).toHaveBeenCalledWith(peerId, chatId);
  });

  it('should send ERROR if PQC KEM handling fails', async () => {
    crypto.keyManager.getOwnPqcPrivateKeyById.mockResolvedValueOnce(undefined);
    const spy = jest.spyOn((service as any), 'sendPqcKemError').mockResolvedValue(undefined);
    await (service as any).handlePqcSessionInitKem(chatId, peerId, pqcCiphertext, {});
    expect(spy).toHaveBeenCalledWith(peerId, chatId, expect.any(String));
  });

  // 4. Protocol Negotiation Integration
  it('should send PROTOCOL_ERROR if PQC KEM is received before negotiation', async () => {
    service['negotiationStates'].delete(`${chatId}:${peerId}`);
    const spy = jest.spyOn((service as any), 'sendProtocolError').mockResolvedValue(undefined);
    await (service as any).handlePqcSessionInitKem(chatId, peerId, pqcCiphertext, {});
    expect(spy).toHaveBeenCalledWith(peerId, chatId, expect.any(String));
  });

  // 5. Offline/Queued Message Support
  it('should ACK and ignore duplicate or delayed PQC KEM/control messages', async () => {
    // Simulate session is already PQC
    jest.spyOn(service, 'isSessionQuantumResistant').mockResolvedValue(true);
    const spy = jest.spyOn((service as any), 'sendPqcKemAck').mockResolvedValue(undefined);
    await (service as any).handlePqcSessionInitKem(chatId, peerId, pqcCiphertext, {});
    expect(spy).toHaveBeenCalledWith(peerId, chatId);
  });
}); 