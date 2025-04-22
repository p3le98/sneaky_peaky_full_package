import { createSign, createVerify, generateKeyPair } from 'crypto';
import { LegalReview } from '../decorators/legal';
import * as util from 'util';

export interface CertificateChain {
    root: string;
    intermediate: string;
    leaf: string;
}

export interface Signature {
    data: string;
    certificate: string;
    timestamp: string;
    algorithm: string;
}

export class BsiPKI {
    private readonly rootCA: string;
    private readonly intermediateCA: string;

    constructor() {
        this.rootCA = process.env.BSI_ROOT_CA || '';
        this.intermediateCA = process.env.BSI_INTERMEDIATE_CA || '';
    }

    @LegalReview('BSI-TR-03108')
    public async generateCertificateChain(): Promise<CertificateChain> {
        const generateKeyPairPromise = util.promisify(generateKeyPair);

        const rootPair = await generateKeyPairPromise('rsa', {
            modulusLength: 4096,
            publicKeyEncoding: {
                type: 'spki',
                format: 'pem'
            },
            privateKeyEncoding: {
                type: 'pkcs8',
                format: 'pem'
            }
        });

        const intermediatePair = await generateKeyPairPromise('rsa', {
            modulusLength: 4096,
            publicKeyEncoding: {
                type: 'spki',
                format: 'pem'
            },
            privateKeyEncoding: {
                type: 'pkcs8',
                format: 'pem'
            }
        });

        const leafPair = await generateKeyPairPromise('rsa', {
            modulusLength: 4096,
            publicKeyEncoding: {
                type: 'spki',
                format: 'pem'
            },
            privateKeyEncoding: {
                type: 'pkcs8',
                format: 'pem'
            }
        });

        return {
            root: rootPair.publicKey,
            intermediate: intermediatePair.publicKey,
            leaf: leafPair.publicKey
        };
    }

    @LegalReview('BSI-TR-03108')
    public async signWithChain(
        data: string,
        chain: CertificateChain
    ): Promise<Signature> {
        const sign = createSign('SHA256');
        sign.update(data);
        sign.end();

        const signature = sign.sign(chain.leaf, 'base64');

        return {
            data: signature,
            certificate: chain.leaf,
            timestamp: new Date().toISOString(),
            algorithm: 'SHA256withRSA'
        };
    }

    @LegalReview('BSI-TR-03108')
    public async verifySignature(
        signature: Signature,
        chain: CertificateChain
    ): Promise<boolean> {
        const verify = createVerify('SHA256');
        verify.update(signature.data);
        verify.end();

        return verify.verify(chain.leaf, signature.data, 'base64');
    }
} 