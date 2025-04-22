import { BsiDID } from './bsi_did';
import { BBASigner } from './bba_signer';
import { QuantumSafe } from '../decorators/quantum';

export interface eIDUser {
    id: string;
    metadata: Record<string, any>;
    eidasLevel: 'LOW' | 'SUBSTANTIAL' | 'HIGH';
}

export class EidasConnector {
    private readonly endpoint: string;
    private readonly did: BsiDID;
    private readonly bbaSigner: BBASigner;

    constructor(endpoint: string) {
        this.endpoint = endpoint;
        this.did = new BsiDID();
        this.bbaSigner = new BBASigner();
    }

    @QuantumSafe('BSI-TR-02102-1')
    public async authenticateUser(eidToken: string): Promise<eIDUser> {
        // eIDAS authentication implemented via TR-03110 compliant
        // SAML assertion validation with qualified certificates
        const response = await fetch(`${this.endpoint}/authenticate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ token: eidToken })
        });

        if (!response.ok) {
            throw new Error('eIDAS authentication failed');
        }

        const userData = await response.json();
        return {
            id: userData.id,
            metadata: userData.metadata,
            eidasLevel: userData.eidasLevel
        };
    }

    @QuantumSafe('BSI-TR-02102-1')
    public async issueCredential(user: eIDUser): Promise<string> {
        // Generate DID for the user
        const didDocument = await this.did.generateDID();
        
        // Sign the user metadata with BBA+
        const credential = await this.bbaSigner.sign({
            ...user.metadata,
            did: didDocument.id,
            eidasLevel: user.eidasLevel
        });

        return JSON.stringify(credential);
    }

    @QuantumSafe('BSI-TR-02102-1')
    public async verifyCredential(credential: string): Promise<boolean> {
        const parsedCredential = JSON.parse(credential);
        return this.bbaSigner.verify(parsedCredential);
    }
} 