import { describe, it, expect } from 'vitest';
import { ethers } from 'ethers';
import { Web3 } from 'web3';
import * as contractkit from '@celo/contractkit';
import { ApiPromise } from '@polkadot/api';

describe('Web3 Dependencies Test', () => {
  it('should properly import and use ethers', () => {
    const provider = new ethers.JsonRpcProvider();
    expect(provider).toBeDefined();
    
    // Using a simpler test that doesn't require entropy
    const wallet = new ethers.Wallet('0x0123456789012345678901234567890123456789012345678901234567890123');
    expect(wallet.address).toBeDefined();
    expect(wallet.address.startsWith('0x')).toBe(true);
  });

  it('should properly import and use web3', () => {
    const web3 = new Web3();
    expect(web3).toBeDefined();
    expect(web3.utils).toBeDefined();
    
    const account = web3.eth.accounts.create();
    expect(account.address).toBeDefined();
    expect(account.address.startsWith('0x')).toBe(true);
  });

  it('should properly import ContractKit from @celo/contractkit', () => {
    // Just testing the import, not functionality since it requires a connection
    expect(contractkit).toBeDefined();
    expect(typeof contractkit.newKit).toBe('function');
  });

  it('should properly import ApiPromise from @polkadot/api', () => {
    // Just testing the import, not functionality since it requires a connection
    expect(ApiPromise).toBeDefined();
    expect(typeof ApiPromise.create).toBe('function');
  });
}); 