declare module '@libp2p/interface-libp2p' {
    export interface Libp2p {
        start(): Promise<void>;
        stop(): Promise<void>;
        peerId: any;
        dial(peer: any): Promise<any>;
        hangUp(peer: any): Promise<void>;
    }

    export interface Libp2pOptions {
        peerId?: any;
        addresses?: {
            listen?: string[];
            announce?: string[];
            noAnnounce?: string[];
        };
        connectionEncrypters?: any[];
        transports?: any[];
        streamMuxers?: any[];
        connectionGater?: any;
        connectionManager?: any;
        services?: {
            [key: string]: any;
        };
        config?: {
            webRTC?: {
                rtcConfiguration?: any;
            };
            [key: string]: any;
        };
    }
} 