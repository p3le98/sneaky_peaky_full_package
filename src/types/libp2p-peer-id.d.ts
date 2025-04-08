declare module '@libp2p/interface/peer-id' {
    export interface PeerId {
        toString(): string;
        toBytes(): Uint8Array;
        equals(other: PeerId): boolean;
    }
} 