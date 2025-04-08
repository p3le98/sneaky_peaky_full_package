declare module '@libp2p/interface-stream-muxer' {
  import type { Stream } from '@libp2p/interface/stream'
  import type { Connection } from '@libp2p/interface/connection'

  export interface StreamMuxer {
    protocol: string
    streams: Stream[]
    newStream(name?: string): Promise<Stream>
    close(): Promise<void>
  }

  export interface StreamMuxerFactory {
    protocol: string
    createStreamMuxer(init?: StreamMuxerInit): StreamMuxer
  }
}

declare module '@libp2p/interface' {
  interface Components {
    registrar: {
      handle: (protocol: string, handler: (data: { connection: Connection; stream: Stream }) => Promise<void>) => Promise<string>
      unhandle: (id: string) => Promise<void>
    }
    dht: DualKadDHT
  }
} 