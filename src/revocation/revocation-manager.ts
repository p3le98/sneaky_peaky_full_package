/**
 * @fileoverview Blockchain-anchored key revocation system
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */

import { ethers, Provider } from 'ethers';
import { Libp2p } from 'libp2p';

interface RevocationProof {
    proof: any;
    publicSignals: any[];
}

interface RevocationStatus {
    hashedKey: string;
    isRevoked: boolean;
    timestamp: number;
}

export class RevocationManager {
    private contract: ethers.Contract;
    private libp2p: Libp2p;
    private revocationCache: Map<string, RevocationStatus>;
    private gossipPeers: Set<string>;

    constructor(
        contractAddress: string,
        abi: any[],
        provider: Provider,
        libp2p: Libp2p
    ) {
        this.contract = new ethers.Contract(contractAddress, abi, provider);
        this.libp2p = libp2p;
        this.revocationCache = new Map();
        this.gossipPeers = new Set();
    }

    /**
     * Generate ZK proof of key revocation
     */
    async generateRevocationProof(privateKey: Uint8Array): Promise<RevocationProof> {
        const hashedKey = new Uint8Array(await crypto.subtle.digest('SHA-384', privateKey));
        const { proof, publicSignals } = await (window as any).snarkjs.groth16.fullProve(
            {
                key: Array.from(privateKey),
                hashedKey: Array.from(hashedKey)
            },
            'revokeCheck.wasm',
            'revokeCheck.zkey'
        );
        return { proof, publicSignals };
    }

    /**
     * Revoke a key on-chain
     */
    async revokeKey(privateKey: Uint8Array): Promise<void> {
        const hashedKey = new Uint8Array(await crypto.subtle.digest('SHA-384', privateKey));
        const tx = await this.contract.revoke(hashedKey);
        await tx.wait();
        await this.propagateRevocation(hashedKey);
    }

    /**
     * Check if a key is revoked
     */
    async isKeyRevoked(privateKey: Uint8Array): Promise<boolean> {
        const hashedKey = new Uint8Array(await crypto.subtle.digest('SHA-384', privateKey));
        const cached = this.revocationCache.get(hashedKey.toString());
        
        if (cached) {
            return cached.isRevoked;
        }

        const isRevoked = await this.contract.isRevoked(hashedKey);
        const timestamp = await this.contract.getRevocationTimestamp(hashedKey);
        
        this.revocationCache.set(hashedKey.toString(), {
            hashedKey: hashedKey.toString(),
            isRevoked,
            timestamp
        });

        return isRevoked;
    }

    /**
     * Propagate revocation status via gossip protocol
     */
    private async propagateRevocation(hashedKey: Uint8Array): Promise<void> {
        const status: RevocationStatus = {
            hashedKey: hashedKey.toString(),
            isRevoked: true,
            timestamp: Date.now()
        };

        // Broadcast to all known peers
        for (const peer of this.gossipPeers) {
            try {
                await this.libp2p.pubsub.publish(
                    'revocation-updates',
                    new TextEncoder().encode(JSON.stringify(status))
                );
            } catch (error) {
                console.error(`Failed to propagate to peer ${peer}:`, error);
            }
        }
    }

    /**
     * Handle incoming revocation updates
     */
    private async handleRevocationUpdate(data: Uint8Array): Promise<void> {
        try {
            const status: RevocationStatus = JSON.parse(
                new TextDecoder().decode(data)
            );
            
            // Verify on-chain if not in cache
            if (!this.revocationCache.has(status.hashedKey)) {
                const isRevoked = await this.contract.isRevoked(status.hashedKey);
                if (isRevoked) {
                    this.revocationCache.set(status.hashedKey, status);
                }
            }
        } catch (error) {
            console.error('Failed to process revocation update:', error);
        }
    }

    /**
     * Initialize gossip protocol
     */
    async initializeGossip(): Promise<void> {
        await this.libp2p.pubsub.subscribe('revocation-updates');
        this.libp2p.pubsub.addEventListener('message', (event: CustomEvent) => {
            if (event.detail.topic === 'revocation-updates') {
                this.handleRevocationUpdate(event.detail.data);
            }
        });
    }
} 