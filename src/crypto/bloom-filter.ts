/**
 * Bloom Filter Implementation
 * 
 * A space-efficient probabilistic data structure that is used to test whether an element is a member of a set.
 * False positives are possible, but false negatives are not.
 */
export class BloomFilter {
  private bits: Uint8Array;
  private readonly size: number;
  private readonly hashCount: number;

  constructor(options: {
    size: number;
    hashCount: number;
  }) {
    this.size = options.size;
    this.hashCount = options.hashCount;
    this.bits = new Uint8Array(Math.ceil(this.size / 8));
  }

  /**
   * Add an element to the bloom filter
   * @param element The element to add
   */
  add(element: string): void {
    const hashes = this.getHashes(element);
    for (const hash of hashes) {
      const index = hash % this.size;
      const byteIndex = Math.floor(index / 8);
      const bitIndex = index % 8;
      this.bits[byteIndex] |= (1 << bitIndex);
    }
  }

  /**
   * Check if an element might be in the bloom filter
   * @param element The element to check
   * @returns True if the element might be in the set
   */
  mightContain(element: string): boolean {
    const hashes = this.getHashes(element);
    for (const hash of hashes) {
      const index = hash % this.size;
      const byteIndex = Math.floor(index / 8);
      const bitIndex = index % 8;
      if ((this.bits[byteIndex] & (1 << bitIndex)) === 0) {
        return false;
      }
    }
    return true;
  }

  /**
   * Clear the bloom filter
   */
  clear(): void {
    this.bits.fill(0);
  }

  /**
   * Get multiple hash values for an element
   * @param element The element to hash
   * @returns Array of hash values
   */
  private getHashes(element: string): number[] {
    const hashes: number[] = [];
    const encoder = new TextEncoder();
    const data = encoder.encode(element);

    // Use different seeds for each hash function
    for (let i = 0; i < this.hashCount; i++) {
      const hash = this.hash(data, i);
      hashes.push(hash);
    }

    return hashes;
  }

  /**
   * Simple hash function using djb2 algorithm
   * @param data The data to hash
   * @param seed The seed value
   * @returns Hash value
   */
  private hash(data: Uint8Array, seed: number): number {
    let hash = 5381 + seed;
    for (let i = 0; i < data.length; i++) {
      hash = ((hash << 5) + hash) + data[i];
    }
    return Math.abs(hash);
  }
} 