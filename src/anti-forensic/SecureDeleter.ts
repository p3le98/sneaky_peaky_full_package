import { Logger } from '../threat-aware/Logger';
import * as fs from 'fs';
import * as crypto from 'crypto';

export class SecureDeleter {
    private logger: Logger;
    private readonly GUTMANN_PATTERNS = [
        0x55, 0xAA, 0x92, 0x49, 0x24, 0x00, 0x11, 0x22, 0x33, 0x44,
        0x55, 0x66, 0x77, 0x88, 0x99, 0xAA, 0xBB, 0xCC, 0xDD, 0xEE,
        0xFF, 0x00, 0x92, 0x49, 0x24, 0x55, 0xAA, 0x92, 0x49, 0x24,
        0x00, 0x11, 0x22, 0x33, 0x44
    ];

    constructor() {
        this.logger = new Logger('SecureDeleter');
    }

    public async secureDelete(filePath: string): Promise<void> {
        try {
            const stats = await fs.promises.stat(filePath);
            const fileSize = stats.size;
            const fd = await fs.promises.open(filePath, 'r+');

            // Perform Gutmann 35-pass overwrite
            for (let pass = 0; pass < 35; pass++) {
                const pattern = this.getPatternForPass(pass);
                await this.overwriteFile(fd, fileSize, pattern);
                this.logger.debug(`Completed pass ${pass + 1}/35`);
            }

            // Final random pass
            await this.randomOverwrite(fd, fileSize);

            // Close and delete file
            await fd.close();
            await fs.promises.unlink(filePath);

            this.logger.info('File securely deleted', { filePath });
        } catch (error) {
            this.logger.error('Failed to securely delete file', error);
            throw error;
        }
    }

    private getPatternForPass(pass: number): number {
        if (pass < 4) return 0x00;
        if (pass < 7) return 0x55;
        if (pass < 10) return 0xAA;
        if (pass < 13) return 0x92;
        if (pass < 16) return 0x49;
        if (pass < 19) return 0x24;
        if (pass < 22) return 0x6D;
        if (pass < 25) return 0xB6;
        if (pass < 28) return 0xDB;
        return this.GUTMANN_PATTERNS[pass];
    }

    private async overwriteFile(
        fd: fs.promises.FileHandle,
        size: number,
        pattern: number
    ): Promise<void> {
        const buffer = Buffer.alloc(4096, pattern);
        let bytesWritten = 0;

        while (bytesWritten < size) {
            const remaining = size - bytesWritten;
            const chunkSize = Math.min(buffer.length, remaining);
            await fd.write(buffer, 0, chunkSize, bytesWritten);
            bytesWritten += chunkSize;
        }
    }

    private async randomOverwrite(
        fd: fs.promises.FileHandle,
        size: number
    ): Promise<void> {
        const buffer = Buffer.alloc(4096);
        let bytesWritten = 0;

        while (bytesWritten < size) {
            // Use promisify to convert randomFill to Promise-based
            await new Promise<Buffer>((resolve, reject) => {
                crypto.randomFill(buffer, (err, buf) => {
                    if (err) reject(err);
                    else resolve(buf);
                });
            });
            
            const remaining = size - bytesWritten;
            const chunkSize = Math.min(buffer.length, remaining);
            await fd.write(buffer, 0, chunkSize, bytesWritten);
            bytesWritten += chunkSize;
        }
    }
} 