import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DecoyTrafficGenerator, ProtocolTemplate } from '../../src/anti-surveillance/DecoyTrafficGenerator';
import { Logger } from '../../src/threat-aware/Logger';
import * as libFuzzer from '../../src/mocks/libfuzzer';
import * as crypto from 'crypto';

// Mock dependencies
vi.mock('../../src/threat-aware/Logger', () => ({
  Logger: vi.fn(() => ({
    debug: vi.fn(),
    info: vi.fn(),
    error: vi.fn()
  }))
}));

vi.mock('../../src/mocks/libfuzzer', () => ({
  Fuzzer: vi.fn(() => ({
    fuzz: vi.fn((input) => input)
  }))
}));

vi.mock('crypto', () => ({
  randomBytes: vi.fn((size) => Buffer.alloc(size, 0))
}));

describe('DecoyTrafficGenerator', () => {
  let decoyGenerator: DecoyTrafficGenerator;
  let originalSetTimeout: typeof setTimeout;
  let mockSetTimeout: any;

  beforeEach(() => {
    // Mock timers
    originalSetTimeout = global.setTimeout;
    mockSetTimeout = vi.fn((callback, ms) => {
      callback();
      return 1 as any;
    });
    global.setTimeout = mockSetTimeout;

    // Reset mocks before each test
    vi.clearAllMocks();
    
    // Create a new instance for each test
    decoyGenerator = new DecoyTrafficGenerator();
  });

  afterEach(() => {
    // Restore original setTimeout
    global.setTimeout = originalSetTimeout;
  });

  describe('constructor', () => {
    it('should initialize logger and protocol templates', () => {
      expect(Logger).toHaveBeenCalledWith('DecoyTrafficGenerator');
      expect(libFuzzer.Fuzzer).toHaveBeenCalled();
      
      // @ts-ignore - access private property for testing
      expect(decoyGenerator.protocolTemplates.size).toBeGreaterThan(0);
      
      // @ts-ignore - access private property for testing
      expect(decoyGenerator.protocolTemplates.has('http')).toBe(true);
      
      // @ts-ignore - access private property for testing
      expect(decoyGenerator.protocolTemplates.has('dns')).toBe(true);
    });
  });

  describe('addProtocolTemplate', () => {
    it('should add a new protocol template', () => {
      const template: ProtocolTemplate = {
        name: 'SMTP',
        patterns: ['MAIL FROM:', 'RCPT TO:'],
        timing: {
          minDelay: 200,
          maxDelay: 2000,
          jitter: 100
        },
        payload: {
          minSize: 200,
          maxSize: 2000,
          entropy: 0.7
        }
      };

      decoyGenerator.addProtocolTemplate('smtp', template);

      // @ts-ignore - access private property for testing
      expect(decoyGenerator.protocolTemplates.has('smtp')).toBe(true);
      
      // @ts-ignore - access private property for testing
      expect(decoyGenerator.protocolTemplates.get('smtp')).toEqual(template);
      
      // @ts-ignore - access private property for testing
      expect(decoyGenerator.logger.info).toHaveBeenCalledWith('Added new protocol template: smtp');
    });
  });

  describe('generateDecoyTraffic', () => {
    beforeEach(() => {
      // Mock Date.now() to control timing
      let counter = 0;
      vi.spyOn(Date, 'now').mockImplementation(() => {
        counter += 100;
        return counter;
      });
    });

    it('should throw an error if protocol template is not found', async () => {
      await expect(
        decoyGenerator.generateDecoyTraffic('nonexistent', 1000, 10)
      ).rejects.toThrow('Protocol template not found: nonexistent');
    });

    it('should generate traffic based on protocol template', async () => {
      // Spy on private methods
      const calculateDelaySpy = vi.spyOn(
        // @ts-ignore - access private method
        decoyGenerator,
        'calculateDelay'
      ).mockReturnValue(100);
      
      const generatePayloadSpy = vi.spyOn(
        // @ts-ignore - access private method
        decoyGenerator,
        'generatePayload'
      ).mockReturnValue(Buffer.from('test'));
      
      const sendDecoyTrafficSpy = vi.spyOn(
        // @ts-ignore - access private method
        decoyGenerator,
        'sendDecoyTraffic'
      ).mockResolvedValue();
      
      const sleepSpy = vi.spyOn(
        // @ts-ignore - access private method
        decoyGenerator,
        'sleep'
      ).mockResolvedValue();

      // Generate decoy traffic
      await decoyGenerator.generateDecoyTraffic('http', 1000, 10);

      // Since Date.now() increments by 100 each time,
      // and the duration is 1000, we should have 10 iterations
      expect(calculateDelaySpy).toHaveBeenCalled();
      expect(generatePayloadSpy).toHaveBeenCalled();
      expect(sendDecoyTrafficSpy).toHaveBeenCalled();
      expect(sleepSpy).toHaveBeenCalled();
      
      // @ts-ignore - access private property
      expect(decoyGenerator.fuzzer.fuzz).toHaveBeenCalled();
    });
  });

  describe('calculateDelay', () => {
    beforeEach(() => {
      // Mock Math.random() to return predictable values
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.5)  // For baseDelay
        .mockReturnValueOnce(0.5); // For jitter
    });

    it('should calculate delay based on timing parameters', () => {
      const timing = {
        minDelay: 100,
        maxDelay: 500,
        jitter: 50
      };

      // @ts-ignore - access private method
      const delay = decoyGenerator.calculateDelay(timing);

      // baseDelay = minDelay + 0.5 * (maxDelay - minDelay) = 100 + 0.5 * 400 = 300
      // jitter = (0.5 * 2 - 1) * 50 = 0 * 50 = 0
      // delay = baseDelay + jitter = 300 + 0 = 300
      expect(delay).toBe(300);
    });
  });

  describe('generatePayload', () => {
    it('should generate payload with specified size and entropy', () => {
      const payloadConfig = {
        minSize: 100,
        maxSize: 200,
        entropy: 0.8
      };

      // Mock Math.random() to return predictable values
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.5)  // For size
        .mockReturnValueOnce(0.9)  // For entropy check (> 0.8, so no change)
        .mockReturnValueOnce(0.7); // For entropy check (< 0.8, so change)

      // Mock Math.floor for predictable size calculations
      vi.spyOn(Math, 'floor')
        .mockReturnValueOnce(150)  // For payload size
        .mockReturnValueOnce(42);  // For entropy modification

      // @ts-ignore - access private method
      const payload = decoyGenerator.generatePayload(payloadConfig);

      expect(crypto.randomBytes).toHaveBeenCalledWith(150);
      expect(payload.length).toBe(150);
    });
  });

  describe('sleep', () => {
    it('should delay execution for specified time', async () => {
      // @ts-ignore - access private method
      await decoyGenerator.sleep(100);

      expect(mockSetTimeout).toHaveBeenCalledWith(expect.any(Function), 100);
    });
  });
}); 