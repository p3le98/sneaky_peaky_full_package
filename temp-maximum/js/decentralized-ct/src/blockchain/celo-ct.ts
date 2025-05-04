/**
 * Celo Blockchain CT Integration
 * 
 * This module provides integration with the Celo blockchain for anchoring
 * Certificate Transparency logs. It uses the celo-sdk for lightweight
 * blockchain interaction and optimizes gas costs for storing CT data.
 */

import { Wallet } from 'ethers';
import { newKit } from '@celo/contractkit';
import { ContractKit } from '@celo/contractkit/lib/kit';

interface CTEntry {
  index: number;
  timestamp: number;
  merkleRoot: string;
  attestation: string;
}

/**
 * Configuration for Celo CT integration
 */
export interface CeloCTConfig {
  /** Celo network URL */
  rpcUrl: string;
  /** Private key for transactions */
  privateKey: string;
  /** Contract address */
  contractAddress: string;
  /** Contract ABI */
  contractAbi: any[];
}

interface CTLogContractMethods {
  addEntry(merkleRoot: string, attestation: string): {
    send: (options: { from: string }) => Promise<void>;
    call: (options?: { from: string }) => Promise<void>;
  };
  getEntry(index: number): {
    call: (options?: { from: string }) => Promise<CTEntry>;
  };
  getEntryCount(): {
    call: (options?: { from: string }) => Promise<string>;
  };
  verifyEntry(merkleRoot: string): {
    call: (options?: { from: string }) => Promise<boolean>;
  };
}

interface CTLogContract {
  methods: CTLogContractMethods;
}

/**
 * Celo Certificate Transparency integration
 */
export class CeloCT {
  private contract: CTLogContract | null = null;
  private config: CeloCTConfig;
  private signer: Wallet | null = null;
  private kit: ContractKit | null = null;

  /**
   * Initialize Celo CT integration
   * 
   * @param config Configuration options
   */
  constructor(config: CeloCTConfig) {
    this.config = config;
  }

  /**
   * Connect to the Celo network
   */
  async initialize(): Promise<void> {
    try {
      const kit = newKit(this.config.rpcUrl);
      this.kit = kit;
      
      const signer = new Wallet(this.config.privateKey);
      this.signer = signer;
      
      kit.addAccount(this.config.privateKey);
      kit.defaultAccount = `0x${signer.address.slice(2)}` as `0x${string}`;

      if (!kit.web3) {
        throw new Error('Web3 instance not initialized');
      }

      this.contract = new kit.web3.eth.Contract(
        this.config.contractAbi,
        this.config.contractAddress
      ) as unknown as CTLogContract;
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Failed to initialize CeloCT: ${error.message}`);
      }
      throw new Error('Failed to initialize CeloCT: Unknown error');
    }
  }

  /**
   * Get the signer instance
   * 
   * @returns Ethers signer
   */
  getSigner(): Wallet {
    if (!this.signer) {
      throw new Error('Not connected to Celo network');
    }
    return this.signer;
  }

  /**
   * Add a new entry to the blockchain
   * 
   * @param merkleRoot Merkle root hash
   * @param attestation WebAuthn attestation
   */
  async addEntry(merkleRoot: string, attestation: string): Promise<void> {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized');
    }
    try {
      await this.contract.methods.addEntry(merkleRoot, attestation)
        .send({ from: this.signer.address });
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Failed to add entry: ${error.message}`);
      }
      throw new Error('Failed to add entry: Unknown error');
    }
  }

  /**
   * Get the number of entries in the log
   * 
   * @returns Promise that resolves with the entry count
   */
  async getEntryCount(): Promise<number> {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized');
    }
    try {
      const count = await this.contract.methods.getEntryCount().call();
      return parseInt(count);
    } catch (error) {
      console.error('Failed to get entry count:', error);
      throw error;
    }
  }

  /**
   * Get an entry by index
   * 
   * @param index Entry index
   * @returns Promise that resolves with the entry details
   */
  async getEntry(index: number): Promise<CTEntry> {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized');
    }
    try {
      return await this.contract.methods.getEntry(index).call();
    } catch (error) {
      console.error('Failed to get entry:', error);
      throw error;
    }
  }

  /**
   * Get the latest CT log entry
   * 
   * @returns Promise that resolves with the latest entry
   */
  async getLatestEntry(): Promise<CTEntry | null> {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized');
    }
    try {
      const count = await this.contract.methods.getEntryCount().call();
      if (count === '0') return null;
      
      const entry = await this.contract.methods.getEntry(parseInt(count) - 1).call();
      return entry;
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Failed to get latest entry: ${error.message}`);
      }
      throw new Error('Failed to get latest entry: Unknown error');
    }
  }

  /**
   * Verify that a merkle root is in the CT log
   * 
   * @param merkleRoot Merkle root to verify
   * @returns Promise that resolves with true if the merkle root is in the log
   */
  async verifyMerkleRoot(merkleRoot: string): Promise<boolean> {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized');
    }
    try {
      return await this.contract.methods.verifyEntry(merkleRoot).call();
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Failed to verify merkle root: ${error.message}`);
      }
      throw new Error('Failed to verify merkle root: Unknown error');
    }
  }

  /**
   * Get the contract address
   * 
   * @returns The contract address
   */
  getContractAddress(): string {
    return this.config.contractAddress;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    // Nothing to clean up
  }
} 