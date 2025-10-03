"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { expect } = require('chai');
const Dilithium = require('./dilithium').default;

describe('Dilithium Post-Quantum Signature', () => {
    let dilithium;

    beforeEach(async () => {
        dilithium = new Dilithium();
        await dilithium.initialize();
    });

    afterEach(async () => {
        await dilithium.destroy();
    });

    describe('Initialization', () => {
        it('should initialize with highest security level', () => {
            expect(dilithium.keySize).to.equal(Dilithium.KEY_SIZES.DILITHIUM_5);
        });

        it('should throw error when using uninitialized instance', async () => {
            const uninitializedDilithium = new Dilithium();
            await expect(uninitializedDilithium.generateKeyPair()).to.be.rejectedWith('Dilithium not initialized');
        });
    });

    describe('Key Generation', () => {
        it('should generate valid key pairs', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
            expect(publicKey.length).to.equal(Dilithium.PUBLIC_KEY_SIZE);
            expect(privateKey.length).to.equal(Dilithium.PRIVATE_KEY_SIZE);
        });

        it('should generate different key pairs each time', async () => {
            const keyPair1 = await dilithium.generateKeyPair();
            const keyPair2 = await dilithium.generateKeyPair();
            
            expect(keyPair1.publicKey).to.not.deep.equal(keyPair2.publicKey);
            expect(keyPair1.privateKey).to.not.deep.equal(keyPair2.privateKey);
        });
    });

    describe('Signing/Verification', () => {
        it('should successfully sign and verify message', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            const message = new TextEncoder().encode('Test message');
            const signature = await dilithium.sign(message, privateKey);
            const isValid = await dilithium.verify(message, signature, publicKey);

            expect(signature).to.be.instanceof(Uint8Array);
            expect(signature.length).to.equal(Dilithium.SIGNATURE_SIZE);
            expect(isValid).to.be.true;
        });

        it('should fail verification with wrong public key', async () => {
            const { privateKey } = await dilithium.generateKeyPair();
            const wrongKeyPair = await dilithium.generateKeyPair();
            const message = new TextEncoder().encode('Test message');
            const signature = await dilithium.sign(message, privateKey);
            const isValid = await dilithium.verify(message, signature, wrongKeyPair.publicKey);

            expect(isValid).to.be.false;
        });

        it('should fail verification with modified message', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            const message = new TextEncoder().encode('Test message');
            const signature = await dilithium.sign(message, privateKey);
            const modifiedMessage = new TextEncoder().encode('Modified message');
            const isValid = await dilithium.verify(modifiedMessage, signature, publicKey);

            expect(isValid).to.be.false;
        });

        it('should fail verification with modified signature', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            const message = new TextEncoder().encode('Test message');
            const signature = await dilithium.sign(message, privateKey);
            signature[0] = signature[0] ^ 0xFF; // Flip some bits
            const isValid = await dilithium.verify(message, signature, publicKey);

            expect(isValid).to.be.false;
        });
    });

    describe('Resource Management', () => {
        it('should properly clean up resources after destroy', async () => {
            await dilithium.destroy();
            expect(dilithium.initialized).to.be.false;
            expect(dilithium.dilithium).to.be.null;
        });

        it('should handle multiple initialize/destroy cycles', async () => {
            await dilithium.destroy();
            await dilithium.initialize();
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
        });
    });

    describe('Security Levels', () => {
        it('should support different security levels', async () => {
            const dilithium3 = new Dilithium(Dilithium.KEY_SIZES.DILITHIUM_3);
            await dilithium3.initialize();
            const { publicKey, privateKey } = await dilithium3.generateKeyPair();
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
            await dilithium3.destroy();
        });
    });

    describe('Edge Cases', () => {
        it('should handle empty messages', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            const message = new Uint8Array(0);
            const signature = await dilithium.sign(message, privateKey);
            const isValid = await dilithium.verify(message, signature, publicKey);
            expect(isValid).to.be.true;
        });

        it('should handle large messages', async () => {
            const { publicKey, privateKey } = await dilithium.generateKeyPair();
            const message = new Uint8Array(1024 * 1024); // 1MB message
            const signature = await dilithium.sign(message, privateKey);
            const isValid = await dilithium.verify(message, signature, publicKey);
            expect(isValid).to.be.true;
        });
    });
}); 