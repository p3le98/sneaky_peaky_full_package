import { createHash } from 'crypto';

/**
 * Configuration for sparse Merkle tree
 */
export interface SparseMerkleConfig {
  /** Maximum height of the tree */
  maxHeight: number;
  /** Hash function to use (default: 'sha256') */
  hashFunction: string;
  keySize: number;
  valueSize: number;
}

/**
 * Node in the sparse Merkle tree
 */
interface TreeNode {
  /** Hash value of the node */
  hash: Buffer;
  /** Left child */
  left?: TreeNode;
  /** Right child */
  right?: TreeNode;
  /** Height in the tree */
  height: number;
}

/**
 * Sparse Merkle Tree implementation
 */
export class SparseMerkle {
  private root: TreeNode | undefined;
  private readonly maxHeight: number;
  private readonly hashFunction: string;
  private size: number;
  private config: SparseMerkleConfig;
  private nodes: Map<string, Buffer>;

  /**
   * Initialize sparse Merkle tree
   * 
   * @param config Configuration options
   */
  constructor(config: SparseMerkleConfig) {
    this.maxHeight = config.maxHeight;
    this.hashFunction = config.hashFunction;
    this.size = 0;
    this.config = config;
    this.root = undefined;
    this.nodes = new Map();
  }

  /**
   * Initialize the tree
   */
  async initialize(): Promise<void> {
    // Create empty root node
    this.root = {
      hash: Buffer.alloc(this.config.valueSize),
      height: this.maxHeight
    };
  }

  /**
   * Add a leaf to the tree
   * 
   * @param data Data to add
   * @returns Index of the new leaf
   */
  async addLeaf(data: Buffer): Promise<number> {
    const index = this.size;
    const key = this.getKey(index);
    this.nodes.set(key, data);
    this.size++;
    await this.updateRoot();
    return index;
  }

  /**
   * Get the Merkle proof for a leaf
   * 
   * @param index Index of the leaf
   * @returns Tuple of [leaf hash, proof hashes]
   */
  getProof(index: number): [Buffer, Buffer[]] {
    const key = this.getKey(index);
    const leaf = this.nodes.get(key);
    if (!leaf) {
      throw new Error('Leaf not found');
    }

    const proof: Buffer[] = [];
    let current = key;
    let height = 0;

    while (height < this.config.maxHeight) {
      const sibling = this.getSibling(current);
      const siblingValue = this.nodes.get(sibling) || Buffer.alloc(this.config.valueSize);
      proof.push(siblingValue);
      current = this.getParent(current);
      height++;
    }

    return [leaf, proof];
  }

  /**
   * Verify a Merkle proof
   * 
   * @param leaf Leaf hash
   * @param proof Proof hashes
   * @param index Leaf index
   * @returns True if proof is valid
   */
  verifyProof(leaf: Buffer, proof: Buffer[], index: number): boolean {
    let current = leaf;
    let height = 0;

    for (const sibling of proof) {
      const isLeft = (index & (1 << height)) === 0;
      const parent = this.hashPair(current, sibling, isLeft);
      current = parent;
      height++;
    }

    return this.compareHashes(current, this.root!.hash);
  }

  /**
   * Get the root hash
   * 
   * @returns Root hash
   */
  getRoot(): Buffer {
    if (!this.root) {
      throw new Error('Tree not initialized');
    }
    return this.root.hash;
  }

  /**
   * Get the number of leaves
   * 
   * @returns Number of leaves
   */
  getSize(): number {
    return this.size;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.root = undefined;
    this.size = 0;
  }

  /**
   * Hash two child nodes together
   * 
   * @param left Left child hash
   * @param right Right child hash
   * @returns Combined hash
   */
  private hashNodes(left: Buffer, right: Buffer): Buffer {
    const hasher = createHash(this.hashFunction);
    hasher.update(Buffer.concat([left, right]));
    return hasher.digest();
  }

  /**
   * Hash leaf data
   * 
   * @param data Data to hash
   * @returns Hash of the data
   */
  private hashData(data: Buffer): Buffer {
    const hasher = createHash(this.hashFunction);
    hasher.update(Buffer.from(data));
    return hasher.digest();
  }

  /**
   * Get hash of empty node
   * 
   * @returns Hash of empty node
   */
  private hashEmpty(): Buffer {
    const hasher = createHash(this.hashFunction);
    hasher.update(Buffer.alloc(0));
    return hasher.digest();
  }

  /**
   * Helper function for inserting a leaf
   */
  private insert(
    node: TreeNode,
    hash: Buffer,
    height: number,
    index: number
  ): TreeNode {
    if (height === 0) {
      return { hash, height: 0 };
    }

    const isLeft = (index & (1 << (height - 1))) === 0;
    const childHeight = height - 1;

    if (isLeft) {
      node.left = this.insert(
        node.left || { hash: this.hashEmpty(), height: childHeight },
        hash,
        childHeight,
        index
      );
      node.hash = this.hashNodes(
        node.left.hash,
        (node.right || { hash: this.hashEmpty() }).hash
      );
    } else {
      node.right = this.insert(
        node.right || { hash: this.hashEmpty(), height: childHeight },
        hash,
        childHeight,
        index
      );
      node.hash = this.hashNodes(
        (node.left || { hash: this.hashEmpty() }).hash,
        node.right.hash
      );
    }

    return node;
  }

  /**
   * Helper function for getting proof
   */
  private getProofHelper(
    node: TreeNode,
    index: number,
    height: number,
    proof: Buffer[]
  ): Buffer {
    if (height === 0) {
      return node.hash;
    }

    const isLeft = (index & (1 << (height - 1))) === 0;
    const childHeight = height - 1;

    if (isLeft) {
      if (node.right) {
        proof.push(node.right.hash);
      } else {
        proof.push(this.hashEmpty());
      }
      return this.getProofHelper(
        node.left || { hash: this.hashEmpty(), height: childHeight },
        index,
        childHeight,
        proof
      );
    } else {
      if (node.left) {
        proof.push(node.left.hash);
      } else {
        proof.push(this.hashEmpty());
      }
      return this.getProofHelper(
        node.right || { hash: this.hashEmpty(), height: childHeight },
        index,
        childHeight,
        proof
      );
    }
  }

  private getKey(index: number): string {
    return index.toString(16).padStart(this.config.keySize * 2, '0');
  }

  private getSibling(key: string): string {
    const index = parseInt(key, 16);
    return (index ^ 1).toString(16).padStart(this.config.keySize * 2, '0');
  }

  private getParent(key: string): string {
    const index = parseInt(key, 16);
    return (index >> 1).toString(16).padStart(this.config.keySize * 2, '0');
  }

  private hashPair(left: Buffer, right: Buffer, isLeft: boolean): Buffer {
    const hash = createHash(this.config.hashFunction);
    if (isLeft) {
      hash.update(left);
      hash.update(right);
    } else {
      hash.update(right);
      hash.update(left);
    }
    return hash.digest();
  }

  private compareHashes(a: Buffer, b: Buffer): boolean {
    return a.equals(b);
  }

  private async updateRoot(): Promise<void> {
    if (this.size === 0) {
      this.root = {
        hash: Buffer.alloc(this.config.valueSize),
        height: this.maxHeight
      };
      return;
    }

    let height = 0;
    let currentLevel = new Map<string, Buffer>(this.nodes);

    while (height < this.maxHeight) {
      const nextLevel = new Map<string, Buffer>();
      const keys = Array.from(currentLevel.keys()).sort();

      for (let i = 0; i < keys.length; i += 2) {
        const left = currentLevel.get(keys[i])!;
        const right = currentLevel.get(keys[i + 1]) || Buffer.alloc(this.config.valueSize);
        const parent = this.hashPair(left, right, true);
        nextLevel.set(this.getParent(keys[i]), parent);
      }

      currentLevel = nextLevel;
      height++;
    }

    const rootHash = currentLevel.values().next().value || Buffer.alloc(this.config.valueSize);
    this.root = {
      hash: rootHash,
      height: this.maxHeight
    };
  }
} 