"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { expect } = require('chai');
const Kyber = require('./kyber').default;

describe('Kyber Post-Quantum KEM', () => {
    let kyber;

    beforeEach(async () => {
        kyber = new Kyber();
        await kyber.initialize();
    });

    afterEach(async () => {
        await kyber.destroy();
    });

    describe('Initialization', () => {
        it('should initialize with highest security level', () => {
            expect(kyber.keySize).to.equal(Kyber.KEY_SIZES.KYBER_1024);
        });

        it('should throw error when using uninitialized instance', async () => {
            const uninitializedKyber = new Kyber();
            await expect(uninitializedKyber.generateKeyPair()).to.be.rejectedWith('Kyber not initialized');
        });
    });

    describe('Key Generation', () => {
        it('should generate valid key pairs', async () => {
            const { publicKey, privateKey } = await kyber.generateKeyPair();
            
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
            expect(publicKey.length).to.equal(Kyber.PUBLIC_KEY_SIZE);
            expect(privateKey.length).to.equal(Kyber.PRIVATE_KEY_SIZE);
        });

        it('should generate different key pairs each time', async () => {
            const keyPair1 = await kyber.generateKeyPair();
            const keyPair2 = await kyber.generateKeyPair();
            
            expect(keyPair1.publicKey).to.not.deep.equal(keyPair2.publicKey);
            expect(keyPair1.privateKey).to.not.deep.equal(keyPair2.privateKey);
        });
    });

    describe('Encapsulation/Decapsulation', () => {
        it('should successfully encapsulate and decapsulate shared secret', async () => {
            const { publicKey, privateKey } = await kyber.generateKeyPair();
            const { sharedSecret, ciphertext } = await kyber.encapsulate(publicKey);
            const decapsulatedSecret = await kyber.decapsulate(ciphertext, privateKey);

            expect(sharedSecret).to.be.instanceof(Uint8Array);
            expect(ciphertext).to.be.instanceof(Uint8Array);
            expect(decapsulatedSecret).to.be.instanceof(Uint8Array);
            expect(sharedSecret.length).to.equal(Kyber.SHARED_SECRET_SIZE);
            expect(ciphertext.length).to.equal(Kyber.CIPHERTEXT_SIZE);
            expect(decapsulatedSecret).to.deep.equal(sharedSecret);
        });

        it('should fail decapsulation with wrong private key', async () => {
            const { publicKey } = await kyber.generateKeyPair();
            const { ciphertext } = await kyber.encapsulate(publicKey);
            const wrongKeyPair = await kyber.generateKeyPair();

            await expect(kyber.decapsulate(ciphertext, wrongKeyPair.privateKey))
                .to.be.rejectedWith('Decapsulation failed');
        });

        it('should fail encapsulation with invalid public key', async () => {
            const invalidKey = new Uint8Array(Kyber.PUBLIC_KEY_SIZE - 1);
            await expect(kyber.encapsulate(invalidKey))
                .to.be.rejectedWith('Encapsulation failed');
        });
    });

    describe('Resource Management', () => {
        it('should properly clean up resources after destroy', async () => {
            await kyber.destroy();
            expect(kyber.initialized).to.be.false;
            expect(kyber.kyber).to.be.null;
        });

        it('should handle multiple initialize/destroy cycles', async () => {
            await kyber.destroy();
            await kyber.initialize();
            const { publicKey, privateKey } = await kyber.generateKeyPair();
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
        });
    });

    describe('Security Levels', () => {
        it('should support different security levels', async () => {
            const kyber768 = new Kyber(Kyber.KEY_SIZES.KYBER_768);
            await kyber768.initialize();
            const { publicKey, privateKey } = await kyber768.generateKeyPair();
            expect(publicKey).to.be.instanceof(Uint8Array);
            expect(privateKey).to.be.instanceof(Uint8Array);
            await kyber768.destroy();
        });
    });
}); 