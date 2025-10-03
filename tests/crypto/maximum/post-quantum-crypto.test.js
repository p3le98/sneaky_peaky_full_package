"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const { PostQuantumCrypto } = require('../../../js/crypto/maximum/post-quantum-crypto');

describe('PostQuantumCrypto', () => {
    let crypto;
    
    beforeEach(async () => {
        crypto = new PostQuantumCrypto({
            enableKyber: true,
            enableDilithium: true,
            enableHybrid: true,
            keyRotationInterval: 1000, // 1 second for testing
            hybridMode: 'balanced',
            securityLevel: 'high'
        });
        
        await crypto.initialize();
    });
    
    afterEach(async () => {
        await crypto.destroy();
    });
    
    describe('Initialization', () => {
        it('should initialize with correct configuration', () => {
            expect(crypto.config.enableKyber).toBe(true);
            expect(crypto.config.enableDilithium).toBe(true);
            expect(crypto.config.enableHybrid).toBe(true);
            expect(crypto.config.hybridMode).toBe('balanced');
            expect(crypto.config.securityLevel).toBe('high');
        });
        
        it('should generate initial key pairs', () => {
            expect(crypto.kyberKeys.get('current')).toBeDefined();
            expect(crypto.dilithiumKeys.get('current')).toBeDefined();
            expect(crypto.hybridKeys.get('current')).toBeDefined();
        });
    });
    
    describe('Encryption and Decryption', () => {
        it('should encrypt and decrypt with Kyber', async () => {
            const message = 'Test message for Kyber encryption';
            const encrypted = await crypto.encrypt(message);
            
            expect(encrypted.kyber).toBeDefined();
            expect(encrypted.kyber.u).toBeDefined();
            expect(encrypted.kyber.v).toBeDefined();
            
            const decrypted = await crypto.decrypt(encrypted);
            expect(decrypted.message).toBe(message);
        });
        
        it('should sign and verify with Dilithium', async () => {
            const message = 'Test message for Dilithium signature';
            const encrypted = await crypto.encrypt(message);
            
            expect(encrypted.dilithium).toBeDefined();
            expect(encrypted.dilithium.w).toBeDefined();
            expect(encrypted.dilithium.z).toBeDefined();
            
            const isValid = await crypto.verifyDilithiumSignature(encrypted);
            expect(isValid).toBe(true);
        });
        
        it('should encrypt and decrypt with hybrid mode', async () => {
            const message = 'Test message for hybrid encryption';
            const encrypted = await crypto.encrypt(message);
            
            expect(encrypted.hybrid).toBeDefined();
            expect(encrypted.hybrid.kyber).toBeDefined();
            expect(encrypted.hybrid.dilithium).toBeDefined();
            
            const decrypted = await crypto.decrypt(encrypted);
            expect(decrypted.message).toBe(message);
        });
    });
    
    describe('Key Rotation', () => {
        it('should rotate keys after interval', async () => {
            const initialKyberKey = crypto.kyberKeys.get('current');
            const initialDilithiumKey = crypto.dilithiumKeys.get('current');
            const initialHybridKey = crypto.hybridKeys.get('current');
            
            // Wait for key rotation
            await new Promise(resolve => setTimeout(resolve, 1100));
            
            const newKyberKey = crypto.kyberKeys.get('current');
            const newDilithiumKey = crypto.dilithiumKeys.get('current');
            const newHybridKey = crypto.hybridKeys.get('current');
            
            expect(newKyberKey.timestamp).toBeGreaterThan(initialKyberKey.timestamp);
            expect(newDilithiumKey.timestamp).toBeGreaterThan(initialDilithiumKey.timestamp);
            expect(newHybridKey.timestamp).toBeGreaterThan(initialHybridKey.timestamp);
        });
    });
    
    describe('Security Levels', () => {
        it('should use correct parameters for high security level', () => {
            const params = crypto.securityParameters;
            
            expect(params.kyber.k).toBe(4);
            expect(params.kyber.eta1).toBe(2);
            expect(params.kyber.eta2).toBe(2);
            
            expect(params.dilithium.k).toBe(8);
            expect(params.dilithium.l).toBe(7);
            expect(params.dilithium.gamma1).toBe(1 << 19);
        });
        
        it('should use correct parameters for medium security level', () => {
            crypto = new PostQuantumCrypto({
                securityLevel: 'medium'
            });
            
            const params = crypto.securityParameters;
            
            expect(params.kyber.k).toBe(3);
            expect(params.kyber.eta1).toBe(2);
            expect(params.kyber.eta2).toBe(2);
            
            expect(params.dilithium.k).toBe(6);
            expect(params.dilithium.l).toBe(5);
            expect(params.dilithium.gamma1).toBe(1 << 19);
        });
        
        it('should use correct parameters for low security level', () => {
            crypto = new PostQuantumCrypto({
                securityLevel: 'low'
            });
            
            const params = crypto.securityParameters;
            
            expect(params.kyber.k).toBe(2);
            expect(params.kyber.eta1).toBe(3);
            expect(params.kyber.eta2).toBe(2);
            
            expect(params.dilithium.k).toBe(4);
            expect(params.dilithium.l).toBe(4);
            expect(params.dilithium.gamma1).toBe(1 << 17);
        });
    });
    
    describe('Error Handling', () => {
        it('should throw error when no Kyber key pair available', async () => {
            crypto.kyberKeys.clear();
            
            await expect(crypto.encryptWithKyber('test')).rejects.toThrow('No Kyber key pair available');
        });
        
        it('should throw error when no Dilithium key pair available', async () => {
            crypto.dilithiumKeys.clear();
            
            await expect(crypto.signWithDilithium('test')).rejects.toThrow('No Dilithium key pair available');
        });
        
        it('should throw error when no hybrid key pair available', async () => {
            crypto.hybridKeys.clear();
            
            await expect(crypto.encryptWithHybrid('test')).rejects.toThrow('No hybrid key pair available');
        });
        
        it('should throw error for invalid Dilithium signature', async () => {
            const message = 'Test message';
            const encrypted = await crypto.encrypt(message);
            
            // Modify signature
            encrypted.dilithium.z[0] = (encrypted.dilithium.z[0] + 1) % 3329;
            
            await expect(crypto.verifyDilithiumSignature(encrypted)).resolves.toBe(false);
        });
    });
    
    describe('Performance Metrics', () => {
        it('should track operation counts', async () => {
            const message = 'Test message';
            
            await crypto.encrypt(message);
            await crypto.encrypt(message);
            await crypto.encrypt(message);
            
            const stats = crypto.getStats();
            
            expect(stats.kyberOperations).toBe(3);
            expect(stats.dilithiumOperations).toBe(3);
            expect(stats.hybridOperations).toBe(3);
        });
    });
}); 