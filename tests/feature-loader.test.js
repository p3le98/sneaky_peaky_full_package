/**
 * Feature Loader Tests
 * 
 * Tests for the feature loading and integration system including:
 * - Feature registration
 * - Feature loading/unloading
 * - Dependency management
 * - State persistence
 * - Compatibility checking
 * - Health monitoring
 */

import { 
  registerFeature, 
  initialize, 
  loadFeature, 
  unloadFeature,
  checkFeatureCompatibility,
  getFeatureHealth,
  getFeatureState
} from '../js/feature-loader';
import { expect } from 'chai';

describe('Feature Loader', () => {
  // Mock feature functions
  const mockLoadFn = async () => true;
  const mockUnloadFn = async () => true;
  const mockFailingLoadFn = async () => false;
  const mockFailingUnloadFn = async () => false;
  const mockThrowingLoadFn = async () => { throw new Error('Load failed'); };
  const mockThrowingUnloadFn = async () => { throw new Error('Unload failed'); };

  beforeEach(async () => {
    // Reset the feature loader state
    await initialize();
  });

  describe('Feature Registration', () => {
    it('should register a feature successfully', () => {
      const result = registerFeature(
        'test-feature',
        mockLoadFn,
        mockUnloadFn,
        [],
        'essential'
      );

      expect(result).to.be.true;
    });

    it('should not register a feature with invalid tier', () => {
      const result = registerFeature(
        'test-feature',
        mockLoadFn,
        mockUnloadFn,
        [],
        'invalid-tier'
      );

      expect(result).to.be.false;
    });

    it('should not register a feature twice', () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      const result = registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');

      expect(result).to.be.false;
    });
  });

  describe('Feature Loading', () => {
    it('should load a feature successfully', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      const result = await loadFeature('test-feature');

      expect(result).to.be.true;
    });

    it('should not load an unregistered feature', async () => {
      const result = await loadFeature('non-existent-feature');

      expect(result).to.be.false;
    });

    it('should not load a feature when loader is not initialized', async () => {
      // Force uninitialized state
      await unloadFeature('test-feature');
      const result = await loadFeature('test-feature');

      expect(result).to.be.false;
    });

    it('should handle failing load function', async () => {
      registerFeature('failing-feature', mockFailingLoadFn, mockUnloadFn, [], 'essential');
      const result = await loadFeature('failing-feature');

      expect(result).to.be.false;
    });

    it('should handle throwing load function', async () => {
      registerFeature('throwing-feature', mockThrowingLoadFn, mockUnloadFn, [], 'essential');
      const result = await loadFeature('throwing-feature');

      expect(result).to.be.false;
    });
  });

  describe('Feature Unloading', () => {
    it('should unload a feature successfully', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('test-feature');
      const result = await unloadFeature('test-feature');

      expect(result).to.be.true;
    });

    it('should not unload an unloaded feature', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      const result = await unloadFeature('test-feature');

      expect(result).to.be.true;
    });

    it('should not unload a feature when loader is not initialized', async () => {
      // Force uninitialized state
      await unloadFeature('test-feature');
      const result = await unloadFeature('test-feature');

      expect(result).to.be.false;
    });

    it('should handle failing unload function', async () => {
      registerFeature('failing-feature', mockLoadFn, mockFailingUnloadFn, [], 'essential');
      await loadFeature('failing-feature');
      const result = await unloadFeature('failing-feature');

      expect(result).to.be.false;
    });

    it('should handle throwing unload function', async () => {
      registerFeature('throwing-feature', mockLoadFn, mockThrowingUnloadFn, [], 'essential');
      await loadFeature('throwing-feature');
      const result = await unloadFeature('throwing-feature');

      expect(result).to.be.false;
    });
  });

  describe('Dependency Management', () => {
    it('should load dependencies before loading a feature', async () => {
      registerFeature('dependency', mockLoadFn, mockUnloadFn, [], 'essential');
      registerFeature('dependent', mockLoadFn, mockUnloadFn, ['dependency'], 'essential');

      const result = await loadFeature('dependent');

      expect(result).to.be.true;
    });

    it('should not unload a feature with dependent features', async () => {
      registerFeature('dependency', mockLoadFn, mockUnloadFn, [], 'essential');
      registerFeature('dependent', mockLoadFn, mockUnloadFn, ['dependency'], 'essential');

      await loadFeature('dependent');
      const result = await unloadFeature('dependency');

      expect(result).to.be.false;
    });

    it('should handle circular dependencies', async () => {
      registerFeature('feature-a', mockLoadFn, mockUnloadFn, ['feature-b'], 'essential');
      registerFeature('feature-b', mockLoadFn, mockUnloadFn, ['feature-a'], 'essential');

      const result = await loadFeature('feature-a');

      expect(result).to.be.false;
    });
  });

  describe('State Persistence', () => {
    it('should persist loaded features state', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('test-feature');

      // Reinitialize the loader
      await initialize();

      const state = await getFeatureState('test-feature');
      expect(state).to.have.property('loaded', true);
    });

    it('should restore feature states after reinitialization', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('test-feature');

      // Reinitialize the loader
      await initialize();

      const result = await loadFeature('test-feature');
      expect(result).to.be.true;
    });
  });

  describe('Compatibility Checking', () => {
    it('should check version compatibility', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential', {
        minVersion: '1.0.0'
      });

      const result = await checkFeatureCompatibility('test-feature');
      expect(result).to.be.true;
    });

    it('should check environment compatibility', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential', {
        environment: {
          browser: 'chrome',
          version: 'latest'
        }
      });

      const result = await checkFeatureCompatibility('test-feature');
      expect(result).to.be.true;
    });

    it('should check cross-feature compatibility', async () => {
      registerFeature('dependency', mockLoadFn, mockUnloadFn, [], 'essential', {
        version: '1.0.0'
      });
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, ['dependency'], 'essential', {
        features: {
          'dependency': '1.0.0'
        }
      });

      await loadFeature('dependency');
      const result = await checkFeatureCompatibility('test-feature');
      expect(result).to.be.true;
    });
  });

  describe('Health Monitoring', () => {
    it('should track feature health metrics', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('test-feature');
      await unloadFeature('test-feature');

      const health = await getFeatureHealth('test-feature');
      expect(health).to.have.property('loadTime');
      expect(health).to.have.property('unloadTime');
      expect(health).to.have.property('errorCount');
      expect(health).to.have.property('resourceUsage');
    });

    it('should track resource usage', async () => {
      registerFeature('test-feature', mockLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('test-feature');

      const health = await getFeatureHealth('test-feature');
      expect(health.resourceUsage).to.have.property('memory');
      expect(health.resourceUsage).to.have.property('cpu');
    });

    it('should track error counts', async () => {
      registerFeature('failing-feature', mockFailingLoadFn, mockUnloadFn, [], 'essential');
      await loadFeature('failing-feature');

      const health = await getFeatureHealth('failing-feature');
      expect(health.errorCount).to.be.greaterThan(0);
    });
  });

  describe('Performance', () => {
    it('should handle multiple feature registrations efficiently', async () => {
      const startTime = performance.now();
      
      for (let i = 0; i < 10; i++) {
        registerFeature(
          `test-feature-${i}`,
          mockLoadFn,
          mockUnloadFn,
          [],
          'essential'
        );
      }
      
      const endTime = performance.now();
      expect(endTime - startTime).to.be.below(1000); // Should complete within 1 second
    });

    it('should handle concurrent feature loading', async () => {
      // Register multiple features
      for (let i = 0; i < 5; i++) {
        registerFeature(
          `test-feature-${i}`,
          mockLoadFn,
          mockUnloadFn,
          [],
          'essential'
        );
      }

      const startTime = performance.now();
      
      // Load features concurrently
      const loadPromises = Array(5).fill().map((_, i) => 
        loadFeature(`test-feature-${i}`)
      );
      
      const results = await Promise.all(loadPromises);
      const endTime = performance.now();

      expect(results.every(r => r === true)).to.be.true;
      expect(endTime - startTime).to.be.below(2000); // Should complete within 2 seconds
    });
  });
}); 