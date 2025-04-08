import { EventEmitter } from 'events';
import { createHash } from 'crypto';

export interface SunsetMessage {
    timestamp: number;
    nodeId: string;
    signature: string;
    authorizationKey: string;
}

export class SunsetGossip extends EventEmitter {
    private static readonly GOSSIP_INTERVAL = 60 * 1000; // 1 minute
    private static readonly MAX_PEERS = 10;
    private static readonly MESSAGE_TTL = 24 * 60 * 60 * 1000; // 24 hours

    private nodeId: string;
    private peers: Set<string>;
    private receivedMessages: Map<string, SunsetMessage>;
    private privateKey: Buffer;

    constructor(nodeId: string) {
        super();
        this.nodeId = nodeId;
        this.peers = new Set();
        this.receivedMessages = new Map();
        this.privateKey = this.generatePrivateKey();
    }

    private generatePrivateKey(): Buffer {
        const hash = createHash('sha3-256');
        hash.update(this.nodeId);
        hash.update(Date.now().toString());
        return hash.digest();
    }

    public addPeer(peerId: string): void {
        if (this.peers.size < SunsetGossip.MAX_PEERS) {
            this.peers.add(peerId);
        }
    }

    public removePeer(peerId: string): void {
        this.peers.delete(peerId);
    }

    public async propagateSunset(authorizationKey: Buffer): Promise<void> {
        const message: SunsetMessage = {
            timestamp: Date.now(),
            nodeId: this.nodeId,
            signature: this.signMessage(authorizationKey),
            authorizationKey: authorizationKey.toString('hex')
        };

        // Store the message
        this.receivedMessages.set(this.getMessageId(message), message);

        // Propagate to peers
        this.peers.forEach(peer => {
            this.emit('message', {
                peer,
                message
            });
        });
    }

    public async receiveMessage(message: SunsetMessage): Promise<boolean> {
        const messageId = this.getMessageId(message);

        // Check if message is too old
        if (Date.now() - message.timestamp > SunsetGossip.MESSAGE_TTL) {
            return false;
        }

        // Check if we've already received this message
        if (this.receivedMessages.has(messageId)) {
            return false;
        }

        // Verify the signature
        if (!this.verifySignature(message)) {
            return false;
        }

        // Store the message
        this.receivedMessages.set(messageId, message);

        // Forward to other peers
        this.peers.forEach(peer => {
            if (peer !== message.nodeId) {
                this.emit('message', {
                    peer,
                    message
                });
            }
        });

        // Emit sunset event
        this.emit('sunset', {
            timestamp: message.timestamp,
            nodeId: message.nodeId,
            authorizationKey: Buffer.from(message.authorizationKey, 'hex')
        });

        return true;
    }

    private getMessageId(message: SunsetMessage): string {
        const hash = createHash('sha3-256');
        hash.update(message.timestamp.toString());
        hash.update(message.nodeId);
        hash.update(message.authorizationKey);
        return hash.digest().toString('hex');
    }

    private signMessage(authorizationKey: Buffer): string {
        const hash = createHash('sha3-256');
        hash.update(this.privateKey);
        hash.update(authorizationKey);
        return hash.digest().toString('hex');
    }

    private verifySignature(message: SunsetMessage): boolean {
        const hash = createHash('sha3-256');
        hash.update(Buffer.from(message.authorizationKey, 'hex'));
        const expectedSignature = hash.digest().toString('hex');
        return message.signature === expectedSignature;
    }

    public getPeers(): string[] {
        return Array.from(this.peers);
    }

    public getReceivedMessages(): SunsetMessage[] {
        return Array.from(this.receivedMessages.values());
    }
} 