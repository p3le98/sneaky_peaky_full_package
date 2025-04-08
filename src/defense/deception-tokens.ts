import { EventEmitter } from 'events';
import { randomBytes } from 'crypto';

interface HoneyToken {
    id: string;
    type: 'credential' | 'protocol';
    value: string;
    createdAt: number;
    lastAccessed: number;
    accessCount: number;
}

interface ProtocolFlags {
    version: string;
    features: string[];
    capabilities: string[];
}

export class DeceptionTokenManager extends EventEmitter {
    private static readonly HONEY_TOKEN_TYPES = {
        credential: [
            'admin:password123',
            'root:toor',
            'user:password',
            'admin:admin123',
            'administrator:changeme'
        ],
        protocol: [
            'SSH-2.0-OpenSSH_7.9',
            'HTTP/1.1',
            'SMTP/1.0',
            'FTP/1.0',
            'RDP/1.0'
        ]
    };

    private static readonly PROTOCOL_VERSIONS = [
        '1.0.0',
        '1.1.0',
        '2.0.0',
        '2.1.0',
        '3.0.0'
    ];

    private static readonly PROTOCOL_FEATURES = [
        'encryption',
        'compression',
        'authentication',
        'authorization',
        'session_management',
        'error_handling',
        'logging',
        'monitoring'
    ];

    private static readonly PROTOCOL_CAPABILITIES = [
        'high_availability',
        'load_balancing',
        'failover',
        'replication',
        'backup',
        'restore',
        'audit',
        'compliance'
    ];

    private honeyTokens: Map<string, HoneyToken>;
    private protocolFlags: ProtocolFlags;

    constructor() {
        super();
        this.honeyTokens = new Map();
        this.protocolFlags = this.generateProtocolFlags();
        this.initializeHoneyTokens();
    }

    private initializeHoneyTokens(): void {
        // Initialize credential honeytokens
        DeceptionTokenManager.HONEY_TOKEN_TYPES.credential.forEach(cred => {
            const [username, password] = cred.split(':');
            const token: HoneyToken = {
                id: randomBytes(16).toString('hex'),
                type: 'credential',
                value: cred,
                createdAt: Date.now(),
                lastAccessed: 0,
                accessCount: 0
            };
            this.honeyTokens.set(token.id, token);
        });

        // Initialize protocol honeytokens
        DeceptionTokenManager.HONEY_TOKEN_TYPES.protocol.forEach(proto => {
            const token: HoneyToken = {
                id: randomBytes(16).toString('hex'),
                type: 'protocol',
                value: proto,
                createdAt: Date.now(),
                lastAccessed: 0,
                accessCount: 0
            };
            this.honeyTokens.set(token.id, token);
        });
    }

    private generateProtocolFlags(): ProtocolFlags {
        const version = DeceptionTokenManager.PROTOCOL_VERSIONS[
            Math.floor(Math.random() * DeceptionTokenManager.PROTOCOL_VERSIONS.length)
        ];

        const features = DeceptionTokenManager.PROTOCOL_FEATURES
            .sort(() => Math.random() - 0.5)
            .slice(0, Math.floor(Math.random() * 4) + 2);

        const capabilities = DeceptionTokenManager.PROTOCOL_CAPABILITIES
            .sort(() => Math.random() - 0.5)
            .slice(0, Math.floor(Math.random() * 3) + 1);

        return {
            version,
            features,
            capabilities
        };
    }

    public checkHoneyToken(tokenId: string): boolean {
        const token = this.honeyTokens.get(tokenId);
        if (!token) return false;

        token.lastAccessed = Date.now();
        token.accessCount++;
        this.honeyTokens.set(tokenId, token);

        this.emit('honeyTokenAccessed', {
            tokenId,
            type: token.type,
            accessCount: token.accessCount,
            timestamp: token.lastAccessed
        });

        return true;
    }

    public getProtocolFlags(): ProtocolFlags {
        return { ...this.protocolFlags };
    }

    public rotateProtocolFlags(): void {
        const oldFlags = this.protocolFlags;
        this.protocolFlags = this.generateProtocolFlags();
        
        this.emit('protocolFlagsRotated', {
            old: oldFlags,
            new: this.protocolFlags
        });
    }

    public getHoneyTokenStats(): Array<{
        type: string;
        count: number;
        totalAccesses: number;
    }> {
        const stats = new Map<string, { count: number; totalAccesses: number }>();
        
        this.honeyTokens.forEach(token => {
            const typeStats = stats.get(token.type) || { count: 0, totalAccesses: 0 };
            typeStats.count++;
            typeStats.totalAccesses += token.accessCount;
            stats.set(token.type, typeStats);
        });

        return Array.from(stats.entries()).map(([type, data]) => ({
            type,
            ...data
        }));
    }
} 