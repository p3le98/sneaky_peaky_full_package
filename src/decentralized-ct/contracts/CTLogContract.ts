/**
 * CT Log Contract Interface
 * 
 * This module provides TypeScript types and interfaces for interacting with
 * the CT log smart contract on the Celo blockchain.
 */

import { ethers } from 'ethers';
import { ContractKit } from '@celo/contractkit/lib/kit';

/**
 * CT Log Entry interface
 */
interface CTEntry {
  index: number;
  timestamp: number;
  merkleRoot: string;
  attestation: string;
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

interface CTLogContractAbi {
  addEntry: {
    inputs: [
      { name: 'merkleRoot', type: 'string' },
      { name: 'attestation', type: 'string' }
    ];
    name: 'addEntry';
    outputs: [];
    stateMutability: 'nonpayable';
    type: 'function';
  };
  getEntry: {
    inputs: [{ name: 'index', type: 'uint256' }];
    name: 'getEntry';
    outputs: [
      { name: 'index', type: 'uint256' },
      { name: 'timestamp', type: 'uint256' },
      { name: 'merkleRoot', type: 'string' },
      { name: 'attestation', type: 'string' }
    ];
    stateMutability: 'view';
    type: 'function';
  };
  getEntryCount: {
    inputs: [];
    name: 'getEntryCount';
    outputs: [{ name: '', type: 'uint256' }];
    stateMutability: 'view';
    type: 'function';
  };
  verifyEntry: {
    inputs: [{ name: 'merkleRoot', type: 'string' }];
    name: 'verifyEntry';
    outputs: [{ name: '', type: 'bool' }];
    stateMutability: 'view';
    type: 'function';
  };
}

interface CTLogContractType extends ethers.BaseContract {
  addEntry(merkleRoot: string, attestation: string): Promise<ethers.ContractTransactionResponse>;
  getEntry(index: number): Promise<[bigint, bigint, string, string]>;
  getEntryCount(): Promise<bigint>;
  verifyEntry(merkleRoot: string): Promise<boolean>;
}

/**
 * CT Log Contract class
 */
export class CTLogContract {
  private contract: CTLogContractType;
  private kit: ContractKit;

  /**
   * Initialize the CT Log Contract
   * 
   * @param address Contract address
   * @param abi Contract ABI
   * @param kit ContractKit instance
   */
  constructor(
    address: string,
    abi: ethers.Interface | ethers.InterfaceAbi,
    kit: ContractKit
  ) {
    this.kit = kit;
    if (!kit.web3) {
      throw new Error('Web3 instance not initialized');
    }
    if (!kit.defaultAccount) {
      throw new Error('No default account set');
    }
    
    // Get the provider URL safely
    const provider = kit.web3.eth.currentProvider;
    if (!provider || typeof provider === 'string') {
      throw new Error('Invalid provider');
    }
    const providerUrl = (provider as any).host || (provider as any).url;
    if (!providerUrl) {
      throw new Error('Could not determine provider URL');
    }

    const ethersProvider = new ethers.JsonRpcProvider(providerUrl);
    const signer = new ethers.Wallet(kit.defaultAccount, ethersProvider);
    
    // Create contract with proper type casting
    const contract = new ethers.Contract(address, abi, signer);
    this.contract = contract as unknown as CTLogContractType;
  }

  /**
   * Add a new entry to the CT log
   * 
   * @param merkleRoot Merkle root of the entry
   * @param attestation Attestation for the entry
   */
  async addEntry(merkleRoot: string, attestation: string): Promise<void> {
    if (!this.kit.defaultAccount) {
      throw new Error('No default account set');
    }
    const tx = await this.contract.addEntry(merkleRoot, attestation);
    await tx.wait();
  }

  /**
   * Get an entry from the CT log
   * 
   * @param index Index of the entry
   * @returns Entry object
   */
  async getEntry(index: number): Promise<CTEntry> {
    const [indexBN, timestampBN, merkleRoot, attestation] = await this.contract.getEntry(index);
    return {
      index: Number(indexBN),
      timestamp: Number(timestampBN),
      merkleRoot,
      attestation
    };
  }

  /**
   * Get the total number of entries in the CT log
   * 
   * @returns Number of entries
   */
  async getEntryCount(): Promise<number> {
    const count = await this.contract.getEntryCount();
    return Number(count);
  }

  /**
   * Verify an entry in the CT log
   * 
   * @param merkleRoot Merkle root of the entry
   * @returns Verification result
   */
  async verifyEntry(merkleRoot: string): Promise<boolean> {
    return await this.contract.verifyEntry(merkleRoot);
  }

  /**
   * Get the contract instance
   * 
   * @returns Contract instance
   */
  getContract(): CTLogContractType {
    return this.contract;
  }
} 