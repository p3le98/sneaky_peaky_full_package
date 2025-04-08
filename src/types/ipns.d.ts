import { CID } from 'multiformats/cid';

declare module 'ipns' {
    export class IPNS {
        constructor();
        publish(cid: CID, lifetime: number): Promise<string>;
        resolve(key: string): Promise<CID>;
    }
} 