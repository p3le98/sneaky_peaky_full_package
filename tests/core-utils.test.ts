import { describe, it, expect } from 'vitest';
import { encode, decode } from 'cbor-x';
import xor from 'buffer-xor';
import { compare as jsonPatchCompare, applyPatch } from 'fast-json-patch';
import secureRandom from 'secure-random';
import QRCode from 'qrcode';
import { nanoid } from 'nanoid';
import { object, string, number, create as createValidator, assert } from 'superstruct';
import PQueue from 'p-queue';
import equal from 'fast-deep-equal';

describe('Core Utilities Dependencies Test', () => {
  it('should properly import and use cbor-x', () => {
    const obj = { hello: 'world', numbers: [1, 2, 3], nested: { a: 'b' } };
    const encoded = encode(obj);
    expect(encoded).toBeInstanceOf(Uint8Array);
    
    const decoded = decode(encoded);
    expect(decoded).toEqual(obj);
  });

  it('should properly import and use buffer-xor', () => {
    const buf1 = Buffer.from([1, 2, 3, 4]);
    const buf2 = Buffer.from([5, 6, 7, 8]);
    
    const result = xor(buf1, buf2);
    expect(result).toBeInstanceOf(Buffer);
    expect(result).toEqual(Buffer.from([4, 4, 4, 12])); // 1^5=4, 2^6=4, 3^7=4, 4^8=12
  });

  it('should properly import and use fast-json-patch', () => {
    const obj = { foo: 'bar', items: [1, 2, 3] };
    const updatedObj = { foo: 'baz', items: [1, 2, 3, 4] };
    
    const diff = jsonPatchCompare(obj, updatedObj);
    expect(diff).toBeInstanceOf(Array);
    expect(diff.length).toBe(2);
    
    const patched = applyPatch(obj, diff).newDocument;
    expect(patched).toEqual(updatedObj);
  });

  it('should properly import and use secure-random', () => {
    const bytes = secureRandom(32, {type: 'Uint8Array'});
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBe(32);
    
    // Make sure we're getting different random values
    const bytes2 = secureRandom(32, {type: 'Uint8Array'});
    expect(Buffer.from(bytes).toString('hex')).not.toBe(Buffer.from(bytes2).toString('hex'));
  });

  it('should properly import and use qrcode', async () => {
    const data = 'https://example.com';
    const qrString = await QRCode.toString(data, { type: 'terminal' });
    
    expect(typeof qrString).toBe('string');
    expect(qrString.length).toBeGreaterThan(0);
  });

  it('should properly import and use nanoid', () => {
    const id = nanoid();
    expect(typeof id).toBe('string');
    expect(id.length).toBe(21); // Default nanoid length
    
    const customId = nanoid(10);
    expect(customId.length).toBe(10);
  });

  it('should properly import and use superstruct', () => {
    // Define a proper struct with types
    const UserStruct = object({
      name: string(),
      age: number()
    });
    
    const validUser = { name: 'John', age: 30 };
    const invalidUser = { name: 'John', age: '30' as any };
    
    // Use assert instead of direct invocation
    expect(() => assert(validUser, UserStruct)).not.toThrow();
    expect(() => assert(invalidUser, UserStruct)).toThrow();
  });

  it('should properly import and use p-queue', async () => {
    const queue = new PQueue({ concurrency: 2 });
    const results: number[] = [];
    
    // Add tasks to the queue
    await queue.add(() => {
      results.push(1);
      return Promise.resolve();
    });
    await queue.add(() => {
      results.push(2);
      return Promise.resolve();
    });
    
    expect(results).toEqual([1, 2]);
  });

  it('should properly import and use fast-deep-equal', () => {
    const obj1 = { a: 1, b: { c: 2 }, d: [3, 4] };
    const obj2 = { a: 1, b: { c: 2 }, d: [3, 4] };
    const obj3 = { a: 1, b: { c: 3 }, d: [3, 4] };
    
    expect(equal(obj1, obj2)).toBe(true);
    expect(equal(obj1, obj3)).toBe(false);
  });
}); 