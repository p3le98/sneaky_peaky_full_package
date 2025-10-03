import { createHash } from 'crypto';

/**
 * Interface for a node in the Merkle Mountain Range
 */
interface MerkleNode {
  hash: Buffer;
  height: number;
  index: number;
}

/**
 * MerkleMountainRange class implements a Merkle Mountain Range (MMR)
 * data structure for efficient append-only logging and proof generation.
 */
export class MerkleMountainRange {
  private nodes: MerkleNode[] = [];
  private peakCount = 0;

  /**
   * Add a new leaf to the MMR
   * @param data - Data to be added
   */
  append(data: Buffer): void {
    const hash = createHash('sha256').update(data).digest();
    const leaf: MerkleNode = {
      hash,
      height: 0,
      index: this.nodes.length
    };
    this.nodes.push(leaf);
    this.updatePeaks();
  }

  /**
   * Update peaks after appending a new leaf
   */
  private updatePeaks(): void {
    let currentHeight = 0;
    let currentIndex = this.nodes.length - 1;

    while (true) {
      const siblingIndex = currentIndex - (1 << currentHeight);
      if (siblingIndex < 0) break;

      const current = this.nodes[currentIndex];
      const sibling = this.nodes[siblingIndex];

      if (current.height !== sibling.height) break;

      const parentHash = createHash('sha256')
        .update(Buffer.concat([sibling.hash, current.hash]))
        .digest();

      const parent: MerkleNode = {
        hash: parentHash,
        height: current.height + 1,
        index: this.nodes.length
      };

      this.nodes.push(parent);
      currentHeight++;
      currentIndex = this.nodes.length - 1;
    }

    this.peakCount = this.calculatePeakCount();
  }

  /**
   * Calculate the number of peaks in the MMR
   */
  private calculatePeakCount(): number {
    let count = 0;
    let size = this.nodes.length;
    while (size > 0) {
      const peak = this.findLargestPowerOfTwo(size);
      size -= peak;
      count++;
    }
    return count;
  }

  /**
   * Find the largest power of two less than or equal to n
   */
  private findLargestPowerOfTwo(n: number): number {
    let power = 1;
    while (power * 2 <= n) {
      power *= 2;
    }
    return power;
  }

  /**
   * Generate a proof for a leaf
   * @param index - Index of the leaf
   * @returns Proof as an array of hashes
   */
  generateProof(index: number): Buffer[] {
    if (index >= this.nodes.length) {
      throw new Error('Index out of bounds');
    }

    const proof: Buffer[] = [];
    let currentIndex = index;

    while (currentIndex < this.nodes.length - this.peakCount) {
      const siblingIndex = this.getSiblingIndex(currentIndex);
      if (siblingIndex >= 0 && siblingIndex < this.nodes.length) {
        proof.push(this.nodes[siblingIndex].hash);
      }
      currentIndex = this.getParentIndex(currentIndex);
    }

    return proof;
  }

  /**
   * Get the sibling index for a node
   */
  private getSiblingIndex(index: number): number {
    const node = this.nodes[index];
    const offset = 1 << node.height;
    return index % 2 === 0 ? index + offset : index - offset;
  }

  /**
   * Get the parent index for a node
   */
  private getParentIndex(index: number): number {
    const node = this.nodes[index];
    const offset = 1 << node.height;
    return index + offset;
  }

  /**
   * Verify a proof for a leaf
   * @param leaf - Leaf data
   * @param proof - Proof array
   * @param index - Index of the leaf
   * @returns Whether the proof is valid
   */
  verifyProof(leaf: Buffer, proof: Buffer[], index: number): boolean {
    let currentHash = createHash('sha256').update(leaf).digest();
    let currentIndex = index;

    for (const proofElement of proof) {
      const isLeftChild = currentIndex % 2 === 0;
      currentHash = createHash('sha256')
        .update(Buffer.concat(isLeftChild ? [currentHash, proofElement] : [proofElement, currentHash]))
        .digest();
      currentIndex = this.getParentIndex(currentIndex);
    }

    const root = this.nodes[this.nodes.length - 1].hash;
    return currentHash.equals(root);
  }

  /**
   * Get the root hash of the MMR
   */
  getRoot(): Buffer {
    if (this.nodes.length === 0) {
      throw new Error('MMR is empty');
    }
    return this.nodes[this.nodes.length - 1].hash;
  }
} 