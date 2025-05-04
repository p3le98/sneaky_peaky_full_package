import { ethers } from 'ethers';
import { newKit } from '@celo/contractkit';
import { ContractKit } from '@celo/contractkit/lib/kit';
import { CeloCT } from './celo-ct';

/**
 * BlockchainService class handles interactions with the Celo blockchain
 * for anchoring certificate transparency logs and managing smart contracts.
 */
export class BlockchainService {
  private provider: ethers.JsonRpcProvider;
  private kit: ContractKit | null = null;
  private wallet: ethers.Wallet | null = null;
  private nodeUrl: string;

  constructor(nodeUrl: string) {
    this.nodeUrl = nodeUrl;
    this.provider = new ethers.JsonRpcProvider(nodeUrl);
  }

  /**
   * Initialize the blockchain service with account credentials
   * @param privateKey - Private key for the account
   */
  async initialize(privateKey: string): Promise<void> {
    const kit = newKit(this.nodeUrl);
    this.kit = kit;

    const account = new ethers.Wallet(privateKey, this.provider);
    this.wallet = account;

    kit.addAccount(privateKey);
    kit.defaultAccount = `0x${account.address.slice(2)}` as `0x${string}`;
  }

  /**
   * Deploy a new smart contract
   * @param abi - Contract ABI
   * @param bytecode - Contract bytecode
   * @returns Contract address
   */
  async deployContract(
    abi: ethers.Interface | ethers.InterfaceAbi,
    bytecode: string
  ): Promise<string> {
    if (!this.wallet) {
      throw new Error('Wallet not initialized');
    }

    const factory = new ethers.ContractFactory(abi, bytecode, this.wallet);
    const contract = await factory.deploy();
    await contract.waitForDeployment();
    return await contract.getAddress();
  }

  /**
   * Get contract instance
   * @param address - Contract address
   * @param abi - Contract ABI
   * @returns Contract instance
   */
  async getContract(
    address: string,
    abi: ethers.Interface | ethers.InterfaceAbi
  ): Promise<ethers.Contract> {
    if (!this.wallet) {
      throw new Error('Wallet not initialized');
    }

    return new ethers.Contract(
      address,
      abi,
      this.wallet
    );
  }

  /**
   * Submit a transaction to the blockchain
   * @param tx - Transaction object
   * @returns Transaction receipt
   */
  async submitTransaction(tx: ethers.TransactionRequest): Promise<ethers.TransactionReceipt> {
    if (!this.wallet) {
      throw new Error('Wallet not initialized');
    }

    const response = await this.wallet.sendTransaction(tx);
    const receipt = await response.wait();
    if (!receipt) {
      throw new Error('Transaction failed');
    }
    return receipt;
  }

  async getBalance(address: string): Promise<bigint> {
    return await this.provider.getBalance(address);
  }

  async getBlockNumber(): Promise<number> {
    return await this.provider.getBlockNumber();
  }

  async getBlock(blockNumber: number): Promise<ethers.Block | null> {
    return await this.provider.getBlock(blockNumber);
  }

  async getTransaction(txHash: string): Promise<ethers.TransactionResponse | null> {
    return await this.provider.getTransaction(txHash);
  }

  async getTransactionReceipt(txHash: string): Promise<ethers.TransactionReceipt | null> {
    return await this.provider.getTransactionReceipt(txHash);
  }

  async getGasPrice(): Promise<bigint> {
    return await this.provider.getFeeData().then(data => data.gasPrice ?? 0n);
  }

  async estimateGas(tx: ethers.TransactionRequest): Promise<bigint> {
    return await this.provider.estimateGas(tx);
  }

  async waitForTransaction(txHash: string): Promise<ethers.TransactionReceipt> {
    const receipt = await this.provider.waitForTransaction(txHash);
    if (!receipt) {
      throw new Error('Transaction failed');
    }
    return receipt;
  }
} 