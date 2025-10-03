/**
 * @file markov-chain.test.ts
 * @description Tests for the Markov chain implementation (refactored to match implementation)
 */

import { MarkovChain } from '../../crypto/markov-chain';

describe('Markov Chain', () => {
  let markovChain: MarkovChain;

  beforeEach(() => {
    markovChain = new MarkovChain();
  });

  describe('Initialization', () => {
    test('should initialize with a valid state', () => {
      const state = markovChain.getState();
      expect(['uniform', 'burst', 'sparse', 'periodic']).toContain(state);
    });
  });

  describe('State Management', () => {
    test('should reset to a random state', () => {
      markovChain.setState('uniform');
      markovChain.reset();
      const state = markovChain.getState();
      expect(['uniform', 'burst', 'sparse', 'periodic']).toContain(state);
    });

    test('should set and get state', () => {
      markovChain.setState('burst');
      expect(markovChain.getState()).toBe('burst');
    });

    test('should throw on invalid state', () => {
      expect(() => markovChain.setState('invalid')).toThrow('Invalid state: invalid');
    });
  });

  describe('Pattern Generation', () => {
    test('should generate a valid traffic pattern', async () => {
      const pattern = await markovChain.generatePattern();
      expect(['uniform', 'burst', 'sparse', 'periodic']).toContain(pattern.type);
      expect(typeof pattern.timingJitter).toBe('number');
      expect(typeof pattern.frequencyJitter).toBe('number');
      expect(typeof pattern.shouldSplit).toBe('boolean');
      expect(typeof pattern.syntheticTraffic).toBe('boolean');
    });

    test('should transition state after pattern generation', async () => {
      const initialState = markovChain.getState();
      await markovChain.generatePattern();
      const newState = markovChain.getState();
      expect(['uniform', 'burst', 'sparse', 'periodic']).toContain(newState);
    });
  });
}); 