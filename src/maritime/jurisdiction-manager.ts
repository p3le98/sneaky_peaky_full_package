import { ethers } from 'ethers';
import { EventEmitter } from 'events';
import { MARITIME_CONFIG } from './config';

export enum MaritimeZone {
    InternalWaters = 0,
    TerritorialSea = 1,
    ContiguousZone = 2,
    ExclusiveEconomicZone = 3,
    ContinentalShelf = 4,
    HighSeas = 5
}

export interface NodeInfo {
    zone: MaritimeZone;
    reputation: number;
    registrationTime: number;
}

interface ContractEvent {
    event: string;
    args: {
        node?: string;
        zone?: number;
        nodeA?: string;
        nodeB?: string;
        winner?: string;
        reputation?: number;
    };
}

export class JurisdictionManager extends EventEmitter {
    private contract: ethers.Contract;
    private provider: ethers.providers.Provider;
    private signer: ethers.Signer;
    private nodeAddress: string;

    constructor(
        contractAddress: string,
        abi: any[],
        provider: ethers.providers.Provider,
        signer: ethers.Signer
    ) {
        super();
        this.provider = provider;
        this.signer = signer;
        this.contract = new ethers.Contract(contractAddress, abi, signer);
        this.nodeAddress = '';
    }

    public async initialize(): Promise<void> {
        this.nodeAddress = await this.signer.getAddress();
        
        // Listen for contract events
        this.contract.on('NodeRegistered', (node: string, zone: number) => {
            this.emit('nodeRegistered', { node, zone });
        });

        this.contract.on('DisputeResolved', (nodeA: string, nodeB: string, winner: string) => {
            this.emit('disputeResolved', { nodeA, nodeB, winner });
        });

        this.contract.on('ReputationUpdated', (node: string, reputation: number) => {
            this.emit('reputationUpdated', { node, reputation });
        });
    }

    public async registerNode(zone: MaritimeZone): Promise<void> {
        const tx = await this.contract.registerNode(zone);
        await tx.wait();
    }

    public async resolveDispute(nodeA: string, nodeB: string): Promise<string> {
        const tx = await this.contract.resolveDispute(nodeA, nodeB);
        const receipt = await tx.wait();
        
        // Extract winner from event
        const event = receipt.events?.find((e: ContractEvent) => e.event === 'DisputeResolved');
        return event?.args?.winner || '';
    }

    public async getNodeInfo(node: string): Promise<NodeInfo> {
        const [zone, reputation, registrationTime] = await this.contract.getNodeInfo(node);
        return {
            zone: zone as MaritimeZone,
            reputation: reputation.toNumber(),
            registrationTime: registrationTime.toNumber()
        };
    }

    public async calculateNodeScore(node: string): Promise<number> {
        const info = await this.getNodeInfo(node);
        
        // Zone weight (higher zones have more weight)
        const zoneScore = MARITIME_CONFIG.ZONE_WEIGHTS[info.zone];
        
        // Reputation score
        const reputationScore = info.reputation;
        
        // Time decay
        const daysSinceRegistration = Math.floor(
            (Date.now() / 1000 - info.registrationTime) / (24 * 60 * 60)
        );
        const decayFactor = daysSinceRegistration * MARITIME_CONFIG.REPUTATION.DECAY_RATE;
        
        return zoneScore + reputationScore - decayFactor;
    }

    public getNodeAddress(): string {
        return this.nodeAddress;
    }
} 