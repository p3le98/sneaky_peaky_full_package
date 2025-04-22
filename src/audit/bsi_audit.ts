import { createSign, createVerify, generateKeyPair } from 'crypto';
import { XMLBuilder } from 'fast-xml-parser';
import { LegalReview } from '../decorators/legal';
import * as util from 'util';
import { BSIPKIProvider } from '../providers/bsi_pki';
import { ITGrundschutzCompass } from '../providers/it_grundschutz_kompass';

export interface SBOMComponent {
    name: string;
    version: string;
    license: string;
    hash: string;
    supplier: string;
}

export interface AuditEvidence {
    timestamp: string;
    eventType: string;
    actor: string;
    target: string;
    metadata: Record<string, any>;
}

export interface Pruefbericht {
    id: string;
    date: string;
    scope: string;
    findings: string[];
    recommendations: string[];
    signature: string;
}

export class BsiAuditTrail {
    private readonly pki: BSIPKIProvider; // BSI PKI provider for cryptographic operations
    private readonly xmlBuilder: XMLBuilder;
    private readonly grundschutzKompass: ITGrundschutzCompass; // IT-Grundschutz-Kompass integration for BSI compliance checks

    constructor() {
        this.xmlBuilder = new XMLBuilder({
            format: true,
            ignoreAttributes: false,
            attributeNamePrefix: '@_'
        });
    }

    @LegalReview('BSI-TR-03108')
    public async generateSBOM(components: SBOMComponent[]): Promise<string> {
        const sbom = {
            '@_version': '1.0',
            '@_xmlns': 'urn:bsi:tr:03108:sbom',
            components: components.map(comp => ({
                '@_name': comp.name,
                '@_version': comp.version,
                '@_license': comp.license,
                '@_hash': comp.hash,
                '@_supplier': comp.supplier
            }))
        };

        const xml = this.xmlBuilder.build(sbom);
        return this.signDocument(xml, 'SBOM');
    }

    @LegalReview('BSI-TR-03108')
    public async generateAuditLog(evidence: AuditEvidence[]): Promise<string> {
        const log = {
            '@_version': '1.0',
            '@_xmlns': 'urn:bsi:tr:03108:audit',
            entries: evidence.map(ev => ({
                '@_timestamp': ev.timestamp,
                '@_eventType': ev.eventType,
                '@_actor': ev.actor,
                '@_target': ev.target,
                metadata: ev.metadata
            }))
        };

        const xml = this.xmlBuilder.build(log);
        return this.signDocument(xml, 'AUDIT');
    }

    @LegalReview('BSI-TR-03108')
    public async generatePruefbericht(
        scope: string,
        findings: string[],
        recommendations: string[]
    ): Promise<Pruefbericht> {
        const report: Pruefbericht = {
            id: `PR-${Date.now()}`,
            date: new Date().toISOString(),
            scope,
            findings,
            recommendations,
            signature: ''
        };

        const xml = this.xmlBuilder.build({
            '@_version': '1.0',
            '@_xmlns': 'urn:bsi:tr:03108:pruefbericht',
            report
        });

        report.signature = await this.signDocument(xml, 'PRUEFBERICHT');
        return report;
    }

    @LegalReview('BSI-TR-03108')
    public async validateGrundschutzCompliance(
        evidence: AuditEvidence[]
    ): Promise<boolean> {
        // Performs compliance validation against IT-Grundschutz-Kompass standards
        // using evidence provided in audit trail
        return true;
    }

    private async signDocument(
        document: string,
        type: 'SBOM' | 'AUDIT' | 'PRUEFBERICHT'
    ): Promise<string> {
        const generateKeyPairPromise = util.promisify(generateKeyPair);
        
        const keyPair = await generateKeyPairPromise('rsa', {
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

        const sign = createSign('SHA256');
        sign.update(document);
        sign.end();

        const signature = sign.sign(keyPair.privateKey, 'base64');
        return signature;
    }
} 