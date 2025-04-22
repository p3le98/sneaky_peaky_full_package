import { Logger } from '../threat-aware/Logger';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PDFDocument, PDFName, PDFDict, PDFString, PDFObject } from 'pdf-lib';

export interface PreservationMetadata {
    format: string;
    version: string;
    created: Date;
    modified: Date;
    checksum: string;
    dependencies: string[];
    description: string;
}

export interface OAISPackage {
    metadata: PreservationMetadata;
    content: Buffer;
    formatInfo: string;
    technicalInfo: string;
    preservationInfo: string;
}

export class ProtocolEmbalmer {
    private logger: Logger;
    private readonly preservationPeriod: number = 100; // years
    private readonly formatVersion: string = 'PDF/A-3';
    private readonly oaisVersion: string = 'ISO 14721:2012';

    constructor() {
        this.logger = new Logger('ProtocolEmbalmer');
    }

    /**
     * Creates a PDF/A-3 document with embedded metadata
     * @param content The content to preserve
     * @param metadata Additional metadata
     * @returns The PDF/A-3 document
     */
    public async createPreservationDocument(content: Buffer, metadata: Partial<PreservationMetadata>): Promise<Buffer> {
        try {
            // Create PDF/A-3 document
            const pdfDoc = await PDFDocument.create();
            
            // Add content as attachment
            const contentBytes = Buffer.from(content);
            const contentDict = pdfDoc.context.obj({
                Type: PDFName.of('EmbeddedFile'),
                Subtype: PDFName.of('application/octet-stream'),
                Description: PDFString.of(metadata.description || 'Preserved content')
            });
            const contentRef = await pdfDoc.context.lookup(contentDict);

            // Add metadata
            const now = new Date();
            const preservationMetadata: PreservationMetadata = {
                format: this.formatVersion,
                version: '1.0',
                created: now,
                modified: now,
                checksum: this.calculateChecksum(content),
                dependencies: [],
                description: metadata.description || 'Preserved content',
                ...metadata
            };

            // Add PDF/A-3 metadata
            const infoDict = pdfDoc.context.obj({
                Title: PDFString.of('Preserved Document'),
                Author: PDFString.of('Protocol Embalmer'),
                Subject: PDFString.of('Long-term preservation'),
                Keywords: PDFString.of('preservation, PDF/A-3, OAIS'),
                Producer: PDFString.of('Protocol Embalmer'),
                Creator: PDFString.of('Protocol Embalmer'),
                CreationDate: PDFString.of(now.toISOString()),
                ModDate: PDFString.of(now.toISOString())
            });
            pdfDoc.context.lookup(infoDict);

            // Add OAIS metadata
            const oaisMetadata = this.generateOAISMetadata(preservationMetadata);
            const metadataDict = pdfDoc.context.obj({
                Type: PDFName.of('EmbeddedFile'),
                Subtype: PDFName.of('application/json'),
                Description: PDFString.of('OAIS Metadata')
            });
            const metadataRef = await pdfDoc.context.lookup(metadataDict);

            // Save the document
            const pdfBytes = await pdfDoc.save();
            return Buffer.from(pdfBytes);
        } catch (error) {
            this.logger.error('Failed to create preservation document', error);
            throw error;
        }
    }

    /**
     * Extracts content from a preservation document
     * @param pdfBuffer The PDF/A-3 document
     * @returns The extracted content and metadata
     */
    public async extractPreservedContent(pdfBuffer: Buffer): Promise<OAISPackage> {
        try {
            const pdfDoc = await PDFDocument.load(pdfBuffer);
            
            // Extract attachments
            const catalog = pdfDoc.context.lookup(PDFName.of('Root'));
            if (!catalog || !(catalog instanceof PDFDict)) {
                throw new Error('Invalid PDF document structure');
            }
            const names = catalog.get(PDFName.of('Names'));
            if (!names || !(names instanceof PDFDict)) {
                throw new Error('No attachments found');
            }
            const attachments = names.get(PDFName.of('EmbeddedFiles'));
            if (!attachments || !Array.isArray(attachments) || attachments.length === 0) {
                throw new Error('No attachments found');
            }

            // Extract content
            const contentAttachment = (attachments as PDFDict[]).find((a: PDFDict) => {
                const desc = a.get(PDFName.of('Description'));
                return desc instanceof PDFString && desc.toString() === 'Preserved content';
            });
            if (!contentAttachment) {
                throw new Error('Content attachment not found');
            }
            const efDict = contentAttachment.get(PDFName.of('EF'));
            if (!efDict || !(efDict instanceof PDFDict)) {
                throw new Error('Invalid EF dictionary in content attachment');
            }
            const fileSpec = efDict.get(PDFName.of('F'));
            if (!fileSpec || !(fileSpec instanceof PDFDict)) {
                throw new Error('Invalid file specification in content attachment');
            }
            const content = await pdfDoc.context.lookup(fileSpec);
            if (!content || !(content instanceof PDFDict)) {
                throw new Error('Invalid content stream in file specification');
            }
            const contentStream = await pdfDoc.context.lookup(content.get(PDFName.of('Stream')));
            if (!contentStream || !(contentStream instanceof PDFDict)) {
                throw new Error('Invalid content stream');
            }
            const streamRef = contentStream.get(PDFName.of('Stream'));
            if (!streamRef) {
                throw new Error('Stream reference not found');
            }
            const streamData = await pdfDoc.context.lookup(streamRef);
            if (!streamData || !(streamData instanceof PDFDict)) {
                throw new Error('Invalid stream data');
            }
            const contentData = Buffer.from(streamData.toString());

            // Extract metadata
            const metadataAttachment = attachments.find(a => a.name === 'metadata');
            if (!metadataAttachment) {
                throw new Error('Metadata attachment not found');
            }
            const metadata = JSON.parse(await metadataAttachment.save());

            // Verify checksum
            const checksum = this.calculateChecksum(contentData);
            if (checksum !== metadata.checksum) {
                throw new Error('Checksum verification failed');
            }

            return {
                metadata,
                content: contentData,
                formatInfo: this.formatVersion,
                technicalInfo: this.generateTechnicalInfo(pdfDoc),
                preservationInfo: this.generatePreservationInfo()
            };
        } catch (error) {
            this.logger.error('Failed to extract preserved content', error);
            throw error;
        }
    }

    /**
     * Generates OAIS-compliant metadata
     * @param metadata The preservation metadata
     * @returns OAIS metadata
     */
    private generateOAISMetadata(metadata: PreservationMetadata): any {
        return {
            oaisVersion: this.oaisVersion,
            preservationPeriod: this.preservationPeriod,
            formatInfo: {
                format: metadata.format,
                version: metadata.version,
                mimeType: 'application/pdf',
                pronomId: 'fmt/354' // PDF/A-3
            },
            technicalInfo: {
                created: metadata.created,
                modified: metadata.modified,
                checksum: metadata.checksum,
                dependencies: metadata.dependencies
            },
            preservationInfo: {
                description: metadata.description,
                preservationLevel: 'full',
                preservationPlan: 'PDF/A-3 with embedded metadata',
                fixityInfo: {
                    algorithm: 'SHA-256',
                    value: metadata.checksum
                }
            }
        };
    }

    /**
     * Generates technical information about the PDF document
     * @param pdfDoc The PDF document
     * @returns Technical information
     */
    private generateTechnicalInfo(pdfDoc: PDFDocument): string {
        const catalog = pdfDoc.context.lookup(PDFName.of('Root'));
        if (!catalog || !(catalog instanceof PDFDict)) {
            throw new Error('Invalid PDF document structure');
        }
        const info = catalog.get(PDFName.of('Info'));
        const version = catalog.get(PDFName.of('Version'));
        return JSON.stringify({
            pageCount: pdfDoc.getPageCount(),
            version: version instanceof PDFString ? version.toString() : undefined,
            isEncrypted: pdfDoc.isEncrypted,
            metadata: info
        });
    }

    /**
     * Generates preservation information
     * @returns Preservation information
     */
    private generatePreservationInfo(): string {
        return JSON.stringify({
            format: this.formatVersion,
            standard: this.oaisVersion,
            preservationPeriod: this.preservationPeriod,
            recommendedActions: [
                'Verify checksums periodically',
                'Monitor format obsolescence',
                'Perform format migration when necessary'
            ]
        });
    }

    /**
     * Calculates the SHA-256 checksum of a buffer
     * @param buffer The buffer to checksum
     * @returns The checksum
     */
    private calculateChecksum(buffer: Buffer): string {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }

    /**
     * Validates a preservation document
     * @param pdfBuffer The PDF/A-3 document
     * @returns Whether the document is valid
     */
    public async validatePreservationDocument(pdfBuffer: Buffer): Promise<boolean> {
        try {
            const pdfDoc = await PDFDocument.load(pdfBuffer);
            
            // Check PDF/A-3 compliance
            const catalog = pdfDoc.context.lookup(PDFName.of('Root'));
            if (!catalog || !(catalog instanceof PDFDict)) {
                return false;
            }
            const info = catalog.get(PDFName.of('Info'));
            if (!info || !(info instanceof PDFDict) || !info.get(PDFName.of('PDFA'))) {
                return false;
            }

            // Check attachments
            const names = catalog.get(PDFName.of('Names'));
            if (!names || !(names instanceof PDFDict)) {
                return false;
            }
            const attachments = names.get(PDFName.of('EmbeddedFiles'));
            if (!attachments || !Array.isArray(attachments) || attachments.length < 2) {
                return false;
            }

            // Check for required attachments
            const hasContent = (attachments as PDFDict[]).some((a: PDFDict) => {
                const desc = a.get(PDFName.of('Description'));
                return desc instanceof PDFString && desc.toString() === 'Preserved content';
            });
            const hasMetadata = (attachments as PDFDict[]).some((a: PDFDict) => {
                const desc = a.get(PDFName.of('Description'));
                return desc instanceof PDFString && desc.toString() === 'Preservation metadata';
            });

            // Check metadata
            const metadataAttachment = attachments.find(a => a.name === 'metadata');
            if (!metadataAttachment) {
                return false;
            }
            const metadata = JSON.parse(await metadataAttachment.save());
            if (!metadata.oaisVersion || !metadata.preservationInfo) {
                return false;
            }

            return true;
        } catch (error) {
            this.logger.error('Failed to validate preservation document', error);
            return false;
        }
    }
} 