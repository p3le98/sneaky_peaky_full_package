import { PeerId } from '@libp2p/interface/peer-id';

declare module '@chainsafe/libp2p-noise' {
    export class Noise {
        constructor();
        encrypt(peerId: PeerId, data: Uint8Array): Promise<Uint8Array>;
        decrypt(peerId: PeerId, data: Uint8Array): Promise<Uint8Array>;
    }

    export function noise(): any;
} 