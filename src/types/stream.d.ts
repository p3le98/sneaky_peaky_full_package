import type { Source, Sink } from 'it-stream-types';
import type { Uint8ArrayList } from 'uint8arraylist';

declare module '@libp2p/interface/connection' {
  export interface Stream {
    source: Source<Uint8ArrayList>;
    sink: Sink<Uint8ArrayList>;
    reset: () => void;
    close: () => void;
  }
} 