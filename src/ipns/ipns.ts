import { CID } from 'multiformats/cid';
import { IPNS as IPNSModule } from 'ipns';

export class IPNS {
    private ipns: IPNSModule;

    constructor() {
        this.ipns = new IPNSModule();
    }

    public async publish(cid: CID, lifetime: number): Promise<string> {
        return this.ipns.publish(cid, lifetime);
    }

    public async resolve(key: string): Promise<CID> {
        return this.ipns.resolve(key);
    }
} 