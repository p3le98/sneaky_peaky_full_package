declare module '@libp2p/interface/components' {
  export interface Components {
    peerId: any;
    registrar: any;
    connectionManager: any;
    addressManager: any;
    peerStore: any;
    events: any;
  }
}

declare module '@libp2p/interface/registrar' {
  export interface StreamHandler {
    (data: { stream: any; connection: any; protocol: string }): Promise<void>;
  }

  export interface Registrar {
    handle(protocol: string, handler: StreamHandler): Promise<void>;
    unhandle(protocol: string): Promise<void>;
  }
}

declare module '@libp2p/interface/errors' {
  export class InvalidParametersError extends Error {
    constructor(message: string);
  }
}

declare module '@libp2p/interface/stream' {
  export interface Stream {
    source: Source<Uint8ArrayList>;
    sink: Sink<Uint8ArrayList>;
    reset: () => void;
    close: () => void;
  }
}

declare module '@libp2p/interface' {
  export function setMaxListeners(n: number, ...eventEmitters: any[]): void;
  
  export interface MetricGroup {
    update(data: Record<string, any>): void;
  }
  
  export interface Metrics {
    registerMetricGroup(name: string): MetricGroup;
  }
} 