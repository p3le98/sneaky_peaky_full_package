import { Logger } from '../threat-aware/Logger';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PDFDocument } from 'pdf-lib';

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
            
            // Add content as embedded file
            const embeddedFile = await pdfDoc.embedFile(content, {
                mimeType: 'application/octet-stream',
                description: metadata.description || 'Preserved content'
            });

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
            pdfDoc.setTitle('Preserved Document');
            pdfDoc.setAuthor('Protocol Embalmer');
            pdfDoc.setSubject('Long-term preservation');
            pdfDoc.setKeywords(['preservation', 'PDF/A-3', 'OAIS']);
            pdfDoc.setProducer('Protocol Embalmer');
            pdfDoc.setCreator('Protocol Embalmer');
            pdfDoc.setCreationDate(now);
            pdfDoc.setModificationDate(now);

            // Add OAIS metadata
            const oaisMetadata = this.generateOAISMetadata(preservationMetadata);
            const metadataStream = await pdfDoc.embedFile(
                Buffer.from(JSON.stringify(oaisMetadata)),
                { mimeType: 'application/json' }
            );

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
            
            // Extract embedded files
            const embeddedFiles = pdfDoc.getEmbeddedFiles();
            if (embeddedFiles.length === 0) {
                throw new Error('No embedded files found');
            }

            // Extract content
            const contentFile = embeddedFiles[0];
            const content = await contentFile.save();

            // Extract metadata
            const metadataFile = embeddedFiles[1];
            const metadata = JSON.parse(await metadataFile.save());

            // Verify checksum
            const checksum = this.calculateChecksum(content);
            if (checksum !== metadata.checksum) {
                throw new Error('Checksum verification failed');
            }

            return {
                metadata,
                content,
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
        return JSON.stringify({
            pageCount: pdfDoc.getPageCount(),
            version: pdfDoc.getVersion(),
            isEncrypted: pdfDoc.isEncrypted,
            metadata: pdfDoc.getInfo()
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
            if (!pdfDoc.getInfo().PDFA) {
                return false;
            }

            // Check embedded files
            const embeddedFiles = pdfDoc.getEmbeddedFiles();
            if (embeddedFiles.length < 2) {
                return false;
            }

            // Check metadata
            const metadataFile = embeddedFiles[1];
            const metadata = JSON.parse(await metadataFile.save());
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