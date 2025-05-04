import { describe, it, expect } from 'vitest';
import { sha256 } from '@noble/hashes/sha256';
import * as nacl from 'tweetnacl';
import * as dagCbor from '@ipld/dag-cbor';
import { Uint8ArrayList } from 'uint8arraylist';
import { concat } from 'uint8arrays/concat';

describe('Critical Dependencies Test', () => {
  it('should properly import and use @noble/hashes', () => {
    const hash = sha256('test');
    expect(hash).toBeInstanceOf(Uint8Array);
    expect(hash.length).toBe(32);
  });

  it('should properly import and use tweetnacl', () => {
    const keyPair = nacl.box.keyPair();
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array);
    expect(keyPair.secretKey).toBeInstanceOf(Uint8Array);
    expect(keyPair.publicKey.length).toBe(nacl.box.publicKeyLength);
    expect(keyPair.secretKey.length).toBe(nacl.box.secretKeyLength);
  });

  it('should properly import and use @ipld/dag-cbor', () => {
    const obj = { hello: 'world' };
    const encoded = dagCbor.encode(obj);
    expect(encoded).toBeInstanceOf(Uint8Array);
    const decoded = dagCbor.decode(encoded);
    expect(decoded).toEqual(obj);
  });

  it('should properly import and use uint8arraylist', () => {
    const list = new Uint8ArrayList();
    list.append(new Uint8Array([1, 2, 3]));
    list.append(new Uint8Array([4, 5, 6]));
    expect(list.length).toBe(6);
    const array = list.subarray();
    expect(array).toEqual(new Uint8Array([1, 2, 3, 4, 5, 6]));
  });

  it('should properly import and use uint8arrays', () => {
    const a = new Uint8Array([1, 2]);
    const b = new Uint8Array([3, 4]);
    const result = concat([a, b]);
    expect(result).toEqual(new Uint8Array([1, 2, 3, 4]));
  });
}); 