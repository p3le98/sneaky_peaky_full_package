import { describe, it, expect } from 'vitest';
import type { PeerId } from '@libp2p/interface-peer-id';
import { P2PKeyExchange } from './mocks/key-exchange';

describe('Key Exchange Import Test', () => {
  it('should import PeerId type correctly', () => {
    // Just a simple test to verify the import works
    const exchange = new P2PKeyExchange();
    expect(exchange).toBeDefined();
  });
}); 