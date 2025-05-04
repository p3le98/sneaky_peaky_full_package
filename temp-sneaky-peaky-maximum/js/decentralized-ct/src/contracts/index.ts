import { Contract, ContractInterface } from 'ethers';
import { CeloCT } from '../blockchain/celo-ct';

/**
 * Log entry in the CT log
 */
export interface LogEntry {
  /** Merkle root hash */
  merkleRoot: string;
  /** Entry timestamp */
  timestamp: number;
  /** WebAuthn attestation */
  attestation: string;
  /** Block number */
  blockNumber: number;
}

/**
 * Contract service for interacting with the CT log contract
 */
export class ContractService {
  private contract: Contract;
  private blockchain: CeloCT;

  /**
   * Initialize contract service
   * 
   * @param contractAddress Contract address
   * @param contractAbi Contract ABI
   * @param blockchain Blockchain service instance
   */
  constructor(
    contractAddress: string,
    contractAbi: ContractInterface,
    blockchain: CeloCT
  ) {
    this.blockchain = blockchain;
    this.contract = new Contract(
      contractAddress,
      contractAbi,
      blockchain.getSigner()
    );
  }

  /**
   * Add a log entry
   * 
   * @param merkleRoot Merkle root hash
   * @param timestamp Entry timestamp
   * @param attestation WebAuthn attestation
   * @returns Promise that resolves with the transaction hash
   */
  async addLogEntry(
    merkleRoot: string,
    timestamp: number,
    attestation: string
  ): Promise<string> {
    try {
      const tx = await this.contract.addLogEntry(
        merkleRoot,
        timestamp,
        attestation
      );
      const receipt = await tx.wait();
      return receipt.transactionHash;
    } catch (error) {
      console.error('Failed to add log entry:', error);
      throw error;
    }
  }

  /**
   * Get a log entry by index
   * 
   * @param index Entry index
   * @returns Promise that resolves with the log entry
   */
  async getLogEntry(index: number): Promise<LogEntry> {
    try {
      const entry = await this.contract.getLogEntry(index);
      return {
        merkleRoot: entry.merkleRoot,
        timestamp: entry.timestamp.toNumber(),
        attestation: entry.attestation,
        blockNumber: entry.blockNumber.toNumber()
      };
    } catch (error) {
      console.error('Failed to get log entry:', error);
      throw error;
    }
  }

  /**
   * Get the number of log entries
   * 
   * @returns Promise that resolves with the entry count
   */
  async getLogCount(): Promise<number> {
    try {
      const count = await this.contract.getLogCount();
      return count.toNumber();
    } catch (error) {
      console.error('Failed to get log count:', error);
      throw error;
    }
  }

  /**
   * Add an operator
   * 
   * @param operator Operator address
   * @returns Promise that resolves with the transaction hash
   */
  async addOperator(operator: string): Promise<string> {
    try {
      const tx = await this.contract.addOperator(operator);
      const receipt = await tx.wait();
      return receipt.transactionHash;
    } catch (error) {
      console.error('Failed to add operator:', error);
      throw error;
    }
  }

  /**
   * Remove an operator
   * 
   * @param operator Operator address
   * @returns Promise that resolves with the transaction hash
   */
  async removeOperator(operator: string): Promise<string> {
    try {
      const tx = await this.contract.removeOperator(operator);
      const receipt = await tx.wait();
      return receipt.transactionHash;
    } catch (error) {
      console.error('Failed to remove operator:', error);
      throw error;
    }
  }

  /**
   * Check if an address is an operator
   * 
   * @param address Address to check
   * @returns Promise that resolves with true if the address is an operator
   */
  async isOperator(address: string): Promise<boolean> {
    try {
      return await this.contract.isOperator(address);
    } catch (error) {
      console.error('Failed to check operator status:', error);
      throw error;
    }
  }

  /**
   * Get the contract address
   * 
   * @returns Contract address
   */
  getAddress(): string {
    return this.contract.address;
  }

  /**
   * Get the contract interface
   * 
   * @returns Contract interface
   */
  getInterface(): ContractInterface {
    return this.contract.interface;
  }
} 