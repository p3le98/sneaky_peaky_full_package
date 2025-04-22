import { createHash } from 'crypto';
import { BsiPki } from '../bsi_pki';
import { AuditReport, AuditEntry } from '../types/audit';

interface MerkleNode {
    hash: string;
    left?: MerkleNode;
    right?: MerkleNode;
}

export class TransparencyProof {
    private readonly hashAlgorithm = 'SHA3-512';
    private pki: BsiPki;

    constructor() {
        this.pki = new BsiPki();
    }

    /**
     * Builds a Merkle tree from an audit report
     * @param report The audit report to build the tree from
     * @returns The root hash of the Merkle tree
     */
    public buildMerkleTree(report: AuditReport): string {
        const leaves = this.createLeaves(report);
        const root = this.buildTree(leaves);
        return root.hash;
    }

    /**
     * Publishes an audit report to the Bundesanzeiger
     * @param report The audit report to publish
     * @returns A promise that resolves when the publication is complete
     */
    public async publishToBundesanzeiger(report: AuditReport): Promise<void> {
        try {
            const merkleRoot = this.buildMerkleTree(report);
            const signature = await this.pki.sign(merkleRoot);

            const response = await fetch('https://www.bundesanzeiger.de/bsi', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    root: merkleRoot,
                    sig: signature
                })
            });

            if (!response.ok) {
                throw new Error(`Failed to publish to Bundesanzeiger: ${response.statusText}`);
            }
        } catch (error) {
            throw new Error(`Failed to publish transparency proof: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    private createLeaves(report: AuditReport): MerkleNode[] {
        // Convert report entries to leaf nodes
        return report.entries.map((entry: AuditEntry) => ({
            hash: this.hash(JSON.stringify(entry))
        }));
    }

    private buildTree(leaves: MerkleNode[]): MerkleNode {
        if (leaves.length === 1) {
            return leaves[0];
        }

        const parents: MerkleNode[] = [];
        for (let i = 0; i < leaves.length; i += 2) {
            const left = leaves[i];
            const right = leaves[i + 1] || left; // Duplicate last node if odd number
            parents.push({
                hash: this.hash(left.hash + right.hash),
                left,
                right
            });
        }

        return this.buildTree(parents);
    }

    private hash(data: string): string {
        const hash = createHash(this.hashAlgorithm);
        hash.update(data);
        return hash.digest('hex');
    }
} 