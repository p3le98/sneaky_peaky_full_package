/**
 * Error Handling Tests for Core Components
 * 
 * Tests the error handling of:
 * - Recovery mechanisms
 * - Graceful degradation
 * - Error propagation
 * - State recovery
 * - Logging and monitoring
 */

import { expect } from 'chai';
import { AES } from '../../dist/src/crypto/aes.js';
import { KeyRotationManager } from '../../dist/src/crypto/key-rotation.js';
import { MetadataProtection } from '../../dist/src/messaging/metadata-protection.js';
import { SelfDestructManager } from '../../dist/src/messaging/self-destruct.js';
import { FeatureLoader } from '../../dist/src/feature-loader.js';

describe('Error Handling', () => {
  let aes;
  let keyManager;
  let metadataProtection;
  let selfDestruct;
  let featureLoader;

  beforeEach(async () => {
    aes = new AES();
    keyManager = new KeyRotationManager();
    metadataProtection = new MetadataProtection();
    selfDestruct = new SelfDestructManager();
    featureLoader = new FeatureLoader();

    await featureLoader.initialize();
  });

  describe('Recovery Mechanisms', () => {
    it('should recover from encryption failures', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Simulate encryption failure
      const originalEncrypt = aes.encrypt;
      aes.encrypt = async () => {
        throw new Error('Encryption failed');
      };

      // Attempt encryption with retry
      const result = await encryptWithRetry(message, key.data, 3);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);

      // Restore original method
      aes.encrypt = originalEncrypt;
    });

    it('should recover from key rotation failures', async () => {
      const key = await keyManager.generateKey();

      // Simulate key rotation failure
      const originalRotate = keyManager.rotateKey;
      keyManager.rotateKey = async () => {
        throw new Error('Rotation failed');
      };

      // Attempt rotation with retry
      const result = await rotateKeyWithRetry(key.id, 3);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);

      // Restore original method
      keyManager.rotateKey = originalRotate;
    });

    it('should recover from feature loading failures', async () => {
      // Simulate feature loading failure
      const originalLoad = featureLoader.loadFeature;
      featureLoader.loadFeature = async () => {
        throw new Error('Loading failed');
      };

      // Attempt loading with retry
      const result = await loadFeatureWithRetry('core-encryption', 3);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);

      // Restore original method
      featureLoader.loadFeature = originalLoad;
    });
  });

  describe('Graceful Degradation', () => {
    it('should degrade gracefully when encryption is unavailable', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Simulate encryption unavailability
      const originalEncrypt = aes.encrypt;
      aes.encrypt = async () => {
        throw new Error('Encryption unavailable');
      };

      // Attempt message processing
      const result = await processMessageWithFallback(message, key.data);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
      expect(result).to.have.property('degraded', true);

      // Restore original method
      aes.encrypt = originalEncrypt;
    });

    it('should degrade gracefully when key rotation is unavailable', async () => {
      const key = await keyManager.generateKey();

      // Simulate key rotation unavailability
      const originalRotate = keyManager.rotateKey;
      keyManager.rotateKey = async () => {
        throw new Error('Rotation unavailable');
      };

      // Attempt key rotation
      const result = await rotateKeyWithFallback(key.id);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
      expect(result).to.have.property('degraded', true);

      // Restore original method
      keyManager.rotateKey = originalRotate;
    });

    it('should degrade gracefully when feature loading is unavailable', async () => {
      // Simulate feature loading unavailability
      const originalLoad = featureLoader.loadFeature;
      featureLoader.loadFeature = async () => {
        throw new Error('Loading unavailable');
      };

      // Attempt feature loading
      const result = await loadFeatureWithFallback('core-encryption');
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
      expect(result).to.have.property('degraded', true);

      // Restore original method
      featureLoader.loadFeature = originalLoad;
    });
  });

  describe('Error Propagation', () => {
    it('should propagate encryption errors correctly', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Simulate encryption error
      const originalEncrypt = aes.encrypt;
      aes.encrypt = async () => {
        throw new Error('Encryption error');
      };

      // Attempt message processing
      await expect(processMessage(message, key.data))
        .to.be.rejectedWith('Encryption error');

      // Restore original method
      aes.encrypt = originalEncrypt;
    });

    it('should propagate key rotation errors correctly', async () => {
      const key = await keyManager.generateKey();

      // Simulate key rotation error
      const originalRotate = keyManager.rotateKey;
      keyManager.rotateKey = async () => {
        throw new Error('Rotation error');
      };

      // Attempt key rotation
      await expect(keyManager.rotateKey(key.id))
        .to.be.rejectedWith('Rotation error');

      // Restore original method
      keyManager.rotateKey = originalRotate;
    });

    it('should propagate feature loading errors correctly', async () => {
      // Simulate feature loading error
      const originalLoad = featureLoader.loadFeature;
      featureLoader.loadFeature = async () => {
        throw new Error('Loading error');
      };

      // Attempt feature loading
      await expect(featureLoader.loadFeature('core-encryption'))
        .to.be.rejectedWith('Loading error');

      // Restore original method
      featureLoader.loadFeature = originalLoad;
    });
  });

  describe('State Recovery', () => {
    it('should recover state after encryption failure', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Simulate encryption failure
      const originalEncrypt = aes.encrypt;
      aes.encrypt = async () => {
        throw new Error('Encryption failed');
      };

      // Attempt encryption
      await expect(processMessage(message, key.data))
        .to.be.rejectedWith('Encryption failed');

      // Restore original method
      aes.encrypt = originalEncrypt;

      // Verify state is recovered
      const result = await processMessage(message, key.data);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
    });

    it('should recover state after key rotation failure', async () => {
      const key = await keyManager.generateKey();

      // Simulate key rotation failure
      const originalRotate = keyManager.rotateKey;
      keyManager.rotateKey = async () => {
        throw new Error('Rotation failed');
      };

      // Attempt rotation
      await expect(keyManager.rotateKey(key.id))
        .to.be.rejectedWith('Rotation failed');

      // Restore original method
      keyManager.rotateKey = originalRotate;

      // Verify state is recovered
      const result = await keyManager.rotateKey(key.id);
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
    });

    it('should recover state after feature loading failure', async () => {
      // Simulate feature loading failure
      const originalLoad = featureLoader.loadFeature;
      featureLoader.loadFeature = async () => {
        throw new Error('Loading failed');
      };

      // Attempt loading
      await expect(featureLoader.loadFeature('core-encryption'))
        .to.be.rejectedWith('Loading failed');

      // Restore original method
      featureLoader.loadFeature = originalLoad;

      // Verify state is recovered
      const result = await featureLoader.loadFeature('core-encryption');
      expect(result).to.be.an('object');
      expect(result).to.have.property('success', true);
    });
  });

  describe('Logging and Monitoring', () => {
    it('should log encryption errors', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Simulate encryption error
      const originalEncrypt = aes.encrypt;
      aes.encrypt = async () => {
        throw new Error('Encryption error');
      };

      // Attempt encryption
      await expect(processMessage(message, key.data))
        .to.be.rejectedWith('Encryption error');

      // Verify error is logged
      const logs = await getErrorLogs();
      expect(logs).to.include('Encryption error');

      // Restore original method
      aes.encrypt = originalEncrypt;
    });

    it('should log key rotation errors', async () => {
      const key = await keyManager.generateKey();

      // Simulate key rotation error
      const originalRotate = keyManager.rotateKey;
      keyManager.rotateKey = async () => {
        throw new Error('Rotation error');
      };

      // Attempt rotation
      await expect(keyManager.rotateKey(key.id))
        .to.be.rejectedWith('Rotation error');

      // Verify error is logged
      const logs = await getErrorLogs();
      expect(logs).to.include('Rotation error');

      // Restore original method
      keyManager.rotateKey = originalRotate;
    });

    it('should log feature loading errors', async () => {
      // Simulate feature loading error
      const originalLoad = featureLoader.loadFeature;
      featureLoader.loadFeature = async () => {
        throw new Error('Loading error');
      };

      // Attempt loading
      await expect(featureLoader.loadFeature('core-encryption'))
        .to.be.rejectedWith('Loading error');

      // Verify error is logged
      const logs = await getErrorLogs();
      expect(logs).to.include('Loading error');

      // Restore original method
      featureLoader.loadFeature = originalLoad;
    });
  });
});

// Helper functions
async function encryptWithRetry(message, key, maxRetries) {
  let retries = 0;
  while (retries < maxRetries) {
    try {
      const result = await aes.encrypt(Buffer.from(message), key);
      return { success: true, data: result };
    } catch (error) {
      retries++;
      if (retries === maxRetries) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

async function rotateKeyWithRetry(keyId, maxRetries) {
  let retries = 0;
  while (retries < maxRetries) {
    try {
      const result = await keyManager.rotateKey(keyId);
      return { success: true, data: result };
    } catch (error) {
      retries++;
      if (retries === maxRetries) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

async function loadFeatureWithRetry(featureId, maxRetries) {
  let retries = 0;
  while (retries < maxRetries) {
    try {
      const result = await featureLoader.loadFeature(featureId);
      return { success: true, data: result };
    } catch (error) {
      retries++;
      if (retries === maxRetries) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

async function processMessageWithFallback(message, key) {
  try {
    const result = await processMessage(message, key);
    return { success: true, data: result };
  } catch (error) {
    // Fallback to basic processing
    const result = await processMessageBasic(message);
    return { success: true, degraded: true, data: result };
  }
}

async function rotateKeyWithFallback(keyId) {
  try {
    const result = await keyManager.rotateKey(keyId);
    return { success: true, data: result };
  } catch (error) {
    // Fallback to basic rotation
    const result = await keyManager.rotateKeyBasic(keyId);
    return { success: true, degraded: true, data: result };
  }
}

async function loadFeatureWithFallback(featureId) {
  try {
    const result = await featureLoader.loadFeature(featureId);
    return { success: true, data: result };
  } catch (error) {
    // Fallback to basic loading
    const result = await featureLoader.loadFeatureBasic(featureId);
    return { success: true, degraded: true, data: result };
  }
}

async function processMessage(message, key) {
  const protectedMessage = await metadataProtection.protectMessage(message);
  const encryptedMessage = await aes.encrypt(
    Buffer.from(JSON.stringify(protectedMessage)),
    key
  );
  return selfDestruct.createMessage(
    encryptedMessage.toString('base64'),
    {
      ttl: 3600000,
      readOnce: true
    }
  );
}

async function processMessageBasic(message) {
  return selfDestruct.createMessage(
    JSON.stringify(message),
    {
      ttl: 3600000,
      readOnce: true
    }
  );
}

async function getErrorLogs() {
  // Implementation to retrieve error logs
  return [];
} 