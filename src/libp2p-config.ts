import { createLibp2p as createLibp2pOriginal } from 'libp2p'
import { webRTC } from '@libp2p/webrtc'
import { webSockets } from '@libp2p/websockets'
import { noise } from '@chainsafe/libp2p-noise'
import { mplex } from '@libp2p/mplex'
import { kadDHT } from '@libp2p/kad-dht'
import type { Libp2p, Libp2pOptions } from '@libp2p/interface-libp2p'
import type { DualKadDHT } from '@libp2p/kad-dht'

export const createLibp2p = async (options: Partial<Libp2pOptions> = {}): Promise<Libp2p> => {
    const defaultOptions: Libp2pOptions = {
        connectionEncrypters: [noise()],
        transports: [webRTC()],
        ...options
    };

    return await createLibp2pOriginal(defaultOptions);
};

export async function createP2PNode(options: Partial<Libp2pOptions> = {}): Promise<Libp2p> {
    const defaultOptions: Libp2pOptions = {
        connectionEncrypters: [noise()],
        transports: [webRTC()],
        ...options
    };

    return await createLibp2p(defaultOptions);
} 