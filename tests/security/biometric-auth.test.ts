import { describe, it, expect, beforeEach, jest, afterEach } from '@jest/globals';
import {
  BiometricAuthType,
  BiometricAuthStatus,
  BiometricAuth,
  SecurityRequirements,
  WebAuthnSupport
} from '../../src/biometric-auth';

// Mock the WebAuthn API
const mockCredentialCreate = jest.fn();
const mockCredentialGet = jest.fn();

// Mock subtle crypto for hash testing
const mockDigest = jest.fn();

global.navigator.credentials = {
  create: mockCredentialCreate,
  get: mockCredentialGet
} as any;

global.crypto.subtle = {
  digest: mockDigest
} as any;

describe('BiometricAuth', () => {
  let biometricAuth: BiometricAuth;
  
  beforeEach(() => {
    biometricAuth = new BiometricAuth();
    jest.clearAllMocks();
  });
  
  afterEach(() => {
    jest.resetAllMocks();
  });
  
  describe('checkWebAuthnAvailability', () => {
    it('should return SUPPORTED when WebAuthn is available', async () => {
      // Mock PublicKeyCredential exists
      (global as any).PublicKeyCredential = function() {};
      (global.PublicKeyCredential as any).isUserVerifyingPlatformAuthenticatorAvailable = 
        jest.fn().mockResolvedValue(true);
      
      const result = await biometricAuth.checkWebAuthnAvailability();
      expect(result).toBe(WebAuthnSupport.SUPPORTED);
    });
    
    it('should return PLATFORM_AUTHENTICATOR_UNAVAILABLE when platform authenticator is unavailable', async () => {
      // Mock PublicKeyCredential exists but platform authenticator isn't available
      (global as any).PublicKeyCredential = function() {};
      (global.PublicKeyCredential as any).isUserVerifyingPlatformAuthenticatorAvailable = 
        jest.fn().mockResolvedValue(false);
      
      const result = await biometricAuth.checkWebAuthnAvailability();
      expect(result).toBe(WebAuthnSupport.PLATFORM_AUTHENTICATOR_UNAVAILABLE);
    });
    
    it('should return UNSUPPORTED when PublicKeyCredential is not available', async () => {
      // Remove PublicKeyCredential
      (global as any).PublicKeyCredential = undefined;
      
      const result = await biometricAuth.checkWebAuthnAvailability();
      expect(result).toBe(WebAuthnSupport.UNSUPPORTED);
    });
  });
  
  describe('checkBiometricAvailability', () => {
    it('should return AVAILABLE on supported platforms', async () => {
      // Mock platform check and successful WebAuthn check
      Object.defineProperty(navigator, 'platform', { value: 'iPhone', configurable: true });
      jest.spyOn(biometricAuth, 'checkWebAuthnAvailability')
        .mockResolvedValue(WebAuthnSupport.SUPPORTED);
      
      const result = await biometricAuth.checkBiometricAvailability();
      expect(result).toBe(BiometricAuthStatus.AVAILABLE);
    });
    
    it('should return UNSUPPORTED on unsupported platforms', async () => {
      // Mock platform check for unsupported platform
      Object.defineProperty(navigator, 'platform', { value: 'Unknown', configurable: true });
      jest.spyOn(biometricAuth, 'checkWebAuthnAvailability')
        .mockResolvedValue(WebAuthnSupport.UNSUPPORTED);
      
      const result = await biometricAuth.checkBiometricAvailability();
      expect(result).toBe(BiometricAuthStatus.UNSUPPORTED);
    });
  });
  
  describe('registerWebAuthn', () => {
    it('should successfully register a WebAuthn credential', async () => {
      const mockCredential = { id: 'credential-id', rawId: new ArrayBuffer(8) };
      mockCredentialCreate.mockResolvedValue(mockCredential);
      
      const result = await biometricAuth.registerWebAuthn('test-user');
      
      expect(mockCredentialCreate).toHaveBeenCalled();
      expect(result).toBeTruthy();
    });
    
    it('should handle registration failure', async () => {
      mockCredentialCreate.mockRejectedValue(new Error('Registration failed'));
      
      await expect(biometricAuth.registerWebAuthn('test-user'))
        .rejects.toThrow('WebAuthn registration failed');
    });
  });
  
  describe('authenticateWithWebAuthn', () => {
    it('should successfully authenticate with WebAuthn', async () => {
      const mockCredential = { id: 'credential-id', rawId: new ArrayBuffer(8) };
      mockCredentialGet.mockResolvedValue(mockCredential);
      
      const result = await biometricAuth.authenticateWithWebAuthn();
      
      expect(mockCredentialGet).toHaveBeenCalled();
      expect(result).toBeTruthy();
    });
    
    it('should handle authentication failure', async () => {
      mockCredentialGet.mockRejectedValue(new Error('Authentication failed'));
      
      await expect(biometricAuth.authenticateWithWebAuthn())
        .rejects.toThrow('WebAuthn authentication failed');
    });
  });
  
  describe('authenticateWithPIN', () => {
    it('should authenticate with correct PIN', async () => {
      // Mock the Argon2id hash verification
      jest.spyOn(biometricAuth as any, 'hashPIN')
        .mockResolvedValue('hashed-pin');
        
      // Setup the stored hash
      (biometricAuth as any).storedPINHash = 'hashed-pin';
      
      const result = await biometricAuth.authenticateWithPIN('1234');
      expect(result).toBe(true);
    });
    
    it('should reject with incorrect PIN', async () => {
      // Mock the Argon2id hash verification
      jest.spyOn(biometricAuth as any, 'hashPIN')
        .mockResolvedValue('wrong-hash');
        
      // Setup the stored hash
      (biometricAuth as any).storedPINHash = 'hashed-pin';
      
      const result = await biometricAuth.authenticateWithPIN('wrong-pin');
      expect(result).toBe(false);
    });
  });
  
  describe('hashPIN', () => {
    it('should hash PIN using SHA-256', async () => {
      const textEncoder = new TextEncoder();
      const pinData = textEncoder.encode('1234');
      const mockHashResult = new ArrayBuffer(32);
      
      mockDigest.mockResolvedValue(mockHashResult);
      
      // Call the private method using any type casting
      const result = await (biometricAuth as any).hashPIN('1234');
      
      expect(mockDigest).toHaveBeenCalledWith('SHA-256', pinData);
      expect(result).toBeDefined();
    });
  });
  
  describe('getSecurityRequirements', () => {
    it('should return Android requirements for Android platform', () => {
      Object.defineProperty(navigator, 'platform', { value: 'Android', configurable: true });
      
      const result = biometricAuth.getSecurityRequirements();
      expect(result).toBe(SecurityRequirements.ANDROID);
    });
    
    it('should return iOS requirements for iPhone platform', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPhone', configurable: true });
      
      const result = biometricAuth.getSecurityRequirements();
      expect(result).toBe(SecurityRequirements.IOS);
    });
    
    it('should return Web requirements for other platforms', () => {
      Object.defineProperty(navigator, 'platform', { value: 'Windows', configurable: true });
      
      const result = biometricAuth.getSecurityRequirements();
      expect(result).toBe(SecurityRequirements.WEB);
    });
  });
}); 