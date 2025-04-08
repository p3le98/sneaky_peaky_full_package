import { CID } from 'multiformats/cid';

declare module '@ipld/dag-cbor' {
    export class DAGCBOR {
        constructor();
        put(data: Uint8Array): Promise<CID>;
        get(cid: CID): Promise<Uint8Array>;
    }

    export function encode(data: any): Uint8Array;
    export function decode(data: Uint8Array): any;
} 