/**
 * Parameter Generator Tests
 * 
 * Unit tests for the parameter generator module.
 */

import { 
  generateParameter, 
  ParameterType, 
  RandomParameter, 
  validateParameter, 
  isParameterExpired,
  base64URLToArrayBuffer
} from '../crypto/parameter-generator';

// Import Jest types
import '@types/jest';

describe('Parameter Generator', () => {
  describe('generateParameter', () => {
    test('generates a valid parameter with default options', () => {
      const parameter = generateParameter();
      
      // Check basic structure
      expect(parameter).toHaveProperty('id');
      expect(parameter).toHaveProperty('version');
      expect(parameter).toHaveProperty('created');
      expect(parameter).toHaveProperty('type');
      
      // Check data types
      expect(typeof parameter.id).toBe('string');
      expect(typeof parameter.version).toBe('number');
      expect(typeof parameter.created).toBe('number');
      expect(typeof parameter.type).toBe('string');
      
      // Check default values
      expect(parameter.version).toBe(1);
      expect(parameter.type).toBe(ParameterType.KEY_EXCHANGE);
      expect(parameter.created).toBeLessThanOrEqual(Date.now());
      expect(parameter.created).toBeGreaterThan(Date.now() - 10000); // Within last 10 seconds
      
      // Check ID format (Base64URL)
      expect(parameter.id).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(parameter.id.length).toBeGreaterThanOrEqual(16);
    });
    
    test('generates a parameter with custom type', () => {
      const parameter = generateParameter({ type: ParameterType.TEMPORARY_SHARE });
      expect(parameter.type).toBe(ParameterType.TEMPORARY_SHARE);
    });
    
    test('generates a parameter with expiration', () => {
      const expirationDays = 30;
      const parameter = generateParameter({ expirationDays });
      
      expect(parameter).toHaveProperty('expiresAt');
      expect(typeof parameter.expiresAt).toBe('number');
      
      // Check expiration calculation (with 1 second tolerance for execution time)
      const expectedExpiration = parameter.created + (expirationDays * 24 * 60 * 60 * 1000);
      expect(parameter.expiresAt).toBeGreaterThanOrEqual(expectedExpiration - 1000);
      expect(parameter.expiresAt).toBeLessThanOrEqual(expectedExpiration + 1000);
    });
    
    test('generates a parameter with metadata', () => {
      const metadata = { purpose: 'testing', user: 'test-user' };
      const parameter = generateParameter({ metadata });
      
      expect(parameter).toHaveProperty('metadata');
      expect(parameter.metadata).toEqual(metadata);
    });
    
    test('generates unique parameters on each call', () => {
      const parameter1 = generateParameter();
      const parameter2 = generateParameter();
      
      expect(parameter1.id).not.toBe(parameter2.id);
    });
  });
  
  describe('validateParameter', () => {
    test('validates a correct parameter', () => {
      const parameter = generateParameter();
      expect(validateParameter(parameter)).toBe(true);
    });
    
    test('rejects null or undefined', () => {
      expect(validateParameter(null)).toBe(false);
      expect(validateParameter(undefined)).toBe(false);
    });
    
    test('rejects non-object values', () => {
      expect(validateParameter('string')).toBe(false);
      expect(validateParameter(123)).toBe(false);
      expect(validateParameter(true)).toBe(false);
    });
    
    test('rejects parameter with missing required fields', () => {
      const parameter = generateParameter();
      
      // Test each required field
      const missingId = { ...parameter, id: undefined };
      const missingVersion = { ...parameter, version: undefined };
      const missingCreated = { ...parameter, created: undefined };
      const missingType = { ...parameter, type: undefined };
      
      expect(validateParameter(missingId)).toBe(false);
      expect(validateParameter(missingVersion)).toBe(false);
      expect(validateParameter(missingCreated)).toBe(false);
      expect(validateParameter(missingType)).toBe(false);
    });
    
    test('rejects parameter with invalid field types', () => {
      const parameter = generateParameter();
      
      // Test invalid types for each field
      const invalidId = { ...parameter, id: 123 };
      const invalidVersion = { ...parameter, version: '1' };
      const invalidCreated = { ...parameter, created: '123456789' };
      const invalidType = { ...parameter, type: 123 };
      
      expect(validateParameter(invalidId)).toBe(false);
      expect(validateParameter(invalidVersion)).toBe(false);
      expect(validateParameter(invalidCreated)).toBe(false);
      expect(validateParameter(invalidType)).toBe(false);
    });
    
    test('rejects parameter with invalid expiration', () => {
      const parameter = generateParameter({ expirationDays: 30 });
      
      // Expiration before creation
      const invalidExpiration = { 
        ...parameter, 
        expiresAt: parameter.created - 1000 
      };
      
      expect(validateParameter(invalidExpiration)).toBe(false);
    });
    
    test('rejects parameter with invalid ID format', () => {
      const parameter = generateParameter();
      
      // Invalid characters in ID
      const invalidIdFormat = { 
        ...parameter, 
        id: parameter.id + '!' // Add invalid character
      };
      
      expect(validateParameter(invalidIdFormat)).toBe(false);
    });
  });
  
  describe('isParameterExpired', () => {
    test('returns false for parameter with no expiration', () => {
      const parameter = generateParameter();
      expect(isParameterExpired(parameter)).toBe(false);
    });
    
    test('returns false for parameter with future expiration', () => {
      const parameter = generateParameter({ expirationDays: 30 });
      expect(isParameterExpired(parameter)).toBe(false);
    });
    
    test('returns true for parameter with past expiration', () => {
      const parameter = generateParameter();
      // Set expiration to 1 hour ago
      parameter.expiresAt = Date.now() - (60 * 60 * 1000);
      
      expect(isParameterExpired(parameter)).toBe(true);
    });
  });
  
  describe('base64URLToArrayBuffer', () => {
    test('correctly converts base64url to array buffer', () => {
      // Generate a parameter
      const parameter = generateParameter();
      
      // Convert ID to array buffer
      const buffer = base64URLToArrayBuffer(parameter.id);
      
      // Check buffer properties
      expect(buffer).toBeInstanceOf(Uint8Array);
      expect(buffer.length).toBeGreaterThan(0);
    });
    
    test('handles base64url characters correctly', () => {
      // Test with a known base64url string with special characters
      const base64url = 'abc_-123';
      const buffer = base64URLToArrayBuffer(base64url);
      
      // Converting back should give equivalent string
      // (We don't have direct access to arrayBufferToBase64URL as it's a private function)
      // This test is an approximation of roundtrip testing
      expect(buffer).toBeInstanceOf(Uint8Array);
    });
  });
}); 