import { expect } from 'chai';
import { CryptoService } from '../../src/services/crypto.service';

describe('CryptoService', () => {
    let cryptoService: CryptoService;

    beforeEach(() => {
        cryptoService = new CryptoService();
    });

    describe('Key Generation', () => {
        it('should generate a valid key pair', async () => {
            const keyPair = await cryptoService.generateKeyPair();
            expect(keyPair).to.have.property('publicKey');
            expect(keyPair).to.have.property('privateKey');
            expect(keyPair.publicKey).to.be.instanceOf(Uint8Array);
            expect(keyPair.privateKey).to.be.instanceOf(Uint8Array);
        });
    });

    describe('Key Exchange', () => {
        it('should perform a successful key exchange', async () => {
            // Generate key pairs for two parties
            const aliceKeyPair = await cryptoService.generateKeyPair();
            const bobKeyPair = await cryptoService.generateKeyPair();

            // Perform key exchange in both directions
            const aliceSharedSecret = await cryptoService.keyExchange(
                aliceKeyPair.privateKey,
                bobKeyPair.publicKey
            );
            const bobSharedSecret = await cryptoService.keyExchange(
                bobKeyPair.privateKey,
                aliceKeyPair.publicKey
            );

            // Verify that both parties derived the same shared secret
            expect(aliceSharedSecret).to.deep.equal(bobSharedSecret);
        });
    });

    describe('Message Encryption', () => {
        it('should encrypt and decrypt a message', async () => {
            // Generate key pairs for two parties
            const aliceKeyPair = await cryptoService.generateKeyPair();
            const bobKeyPair = await cryptoService.generateKeyPair();

            // Perform key exchange
            const sharedSecret = await cryptoService.keyExchange(
                aliceKeyPair.privateKey,
                bobKeyPair.publicKey
            );

            // Create a test message
            const message = new TextEncoder().encode('Hello, Quantum World!');

            // Encrypt the message
            const { encryptedData, iv } = await cryptoService.encrypt(
                message,
                sharedSecret
            );

            // Decrypt the message
            const decryptedMessage = await cryptoService.decrypt(
                encryptedData,
                iv,
                sharedSecret
            );

            // Verify that the decrypted message matches the original
            expect(decryptedMessage).to.deep.equal(message);
        });
    });
}); 