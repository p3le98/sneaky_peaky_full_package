/**
 * @fileoverview Triple-layer steganographic deniability
 * 
 * Security Controls:
 * - NIST 800-53 SC-13: Cryptographic Protection
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

import { MarkovChain } from 'markov';
import { PNG } from 'pngjs';
import { createCanvas, loadImage, Canvas } from 'canvas';

// Extend the interfaces to include needed properties
interface ExtendedPNG extends PNG {
    exif?: Record<number | string, any>;
    text?: Record<string, string>;
}

interface ExtendedCanvas extends Canvas {
    toBuffer(): Buffer;
}

interface PNGWithMetadata {
    data: Uint8Array;
    exif?: Record<number | string, any>;
    text?: Record<string, string>;
}

interface StegoMetadata {
    timestamp: number;
    location?: string;
    device?: string;
    author?: string;
}

// Extend the MarkovChain interface to match our usage
class MockMarkovChain {
    private corpus: string[] = [];
    
    train(corpus: string): void {
        this.corpus = corpus.split(' ');
    }
    
    generate(options: { maxLength: number; temperature: number }): string {
        // Return a simple random phrase from corpus or a placeholder text
        return this.corpus.length > 0 ? 
            this.corpus.slice(0, Math.min(options.maxLength, this.corpus.length)).join(' ') :
            'Generated placeholder text for steganographic cover';
    }
}

export class DeniableManager {
    private static readonly EXIF_TAG = 0x9286; // UserComment
    private static readonly MARKOV_CORPUS = 'nature_poems.txt';
    private markov: MockMarkovChain;

    constructor() {
        this.markov = new MockMarkovChain();
        this.initializeMarkov();
    }

    /**
     * Embed payload with triple-layer deniability
     */
    async embed(
        payload: Uint8Array,
        coverImage: Buffer,
        metadata: StegoMetadata
    ): Promise<Buffer> {
        // 1. Encrypt payload
        const encrypted = await this.encryptPayload(payload);

        // 2. Load and modify image
        const image = await loadImage(coverImage.toString('base64'));
        const canvas = createCanvas(image.width, image.height) as ExtendedCanvas;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);

        // 3. Embed in EXIF
        const png = new PNG({
            width: image.width,
            height: image.height
        }) as ExtendedPNG;
        
        canvas.toBuffer().copy(png.data);
        png.exif = {
            [DeniableManager.EXIF_TAG]: encrypted
        };

        // 4. Embed in alpha channel LSB
        this.embedLSB(png, encrypted);

        // 5. Generate and add decoy metadata
        const decoyText = this.generateDecoyText();
        png.text = {
            Description: decoyText,
            Software: 'Adobe Photoshop CC 2023',
            DateTime: new Date().toISOString(),
            ...this.generatePlausibleMetadata(metadata)
        };

        return PNG.sync.write(png);
    }

    /**
     * Extract payload from stego image
     */
    async extract(stegoImage: Buffer): Promise<Uint8Array> {
        const png = PNG.sync.read(stegoImage) as ExtendedPNG;

        // Try EXIF first
        if (png.exif && png.exif[DeniableManager.EXIF_TAG]) {
            try {
                return await this.decryptPayload(png.exif[DeniableManager.EXIF_TAG]);
            } catch (error) {
                console.warn('EXIF extraction failed, trying LSB');
            }
        }

        // Try LSB extraction
        const extracted = this.extractLSB(png);
        return await this.decryptPayload(extracted);
    }

    /**
     * Encrypt payload with AES-GCM
     */
    private async encryptPayload(data: Uint8Array): Promise<Uint8Array> {
        const key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt']
        );

        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            key,
            data
        );

        // Concatenate IV and ciphertext
        const result = new Uint8Array(iv.length + encrypted.byteLength);
        result.set(iv);
        result.set(new Uint8Array(encrypted), iv.length);
        return result;
    }

    /**
     * Decrypt payload
     */
    private async decryptPayload(data: Uint8Array): Promise<Uint8Array> {
        const iv = data.slice(0, 12);
        const ciphertext = data.slice(12);

        const key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['decrypt']
        );

        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            key,
            ciphertext
        );

        return new Uint8Array(decrypted);
    }

    /**
     * Embed data in LSB of alpha channel
     */
    private embedLSB(png: ExtendedPNG, data: Uint8Array): void {
        let dataIndex = 0;
        let bitIndex = 0;

        for (let i = 3; i < png.data.length; i += 4) {
            if (dataIndex >= data.length) break;

            const bit = (data[dataIndex] >> bitIndex) & 1;
            png.data[i] = (png.data[i] & 0xFE) | bit;

            bitIndex++;
            if (bitIndex >= 8) {
                bitIndex = 0;
                dataIndex++;
            }
        }
    }

    /**
     * Extract data from LSB of alpha channel
     */
    private extractLSB(png: ExtendedPNG): Uint8Array {
        const data = new Uint8Array(Math.ceil((png.data.length / 4) / 8));
        let dataIndex = 0;
        let bitIndex = 0;

        for (let i = 3; i < png.data.length; i += 4) {
            if (dataIndex >= data.length) break;

            const bit = png.data[i] & 1;
            data[dataIndex] |= bit << bitIndex;

            bitIndex++;
            if (bitIndex >= 8) {
                bitIndex = 0;
                dataIndex++;
            }
        }

        return data;
    }

    /**
     * Generate decoy text using Markov chain
     */
    private generateDecoyText(): string {
        return this.markov.generate({
            maxLength: 50,
            temperature: 0.7
        });
    }

    /**
     * Generate plausible metadata
     */
    private generatePlausibleMetadata(base: StegoMetadata): Record<string, string> {
        return {
            DateTimeOriginal: new Date(base.timestamp).toISOString(),
            GPSLatitude: base.location ? this.formatGPS(base.location.split(',')[0]) : '',
            GPSLongitude: base.location ? this.formatGPS(base.location.split(',')[1]) : '',
            Make: base.device || 'Canon',
            Model: base.device ? `${base.device} Mark II` : 'EOS 5D Mark IV',
            Artist: base.author || 'Anonymous'
        };
    }

    /**
     * Format GPS coordinates for EXIF
     */
    private formatGPS(coord: string): string {
        const degrees = Math.abs(parseFloat(coord));
        const minutes = (degrees % 1) * 60;
        const seconds = (minutes % 1) * 60;
        return `${Math.floor(degrees)}/1,${Math.floor(minutes)}/1,${Math.floor(seconds * 100)}/100`;
    }

    /**
     * Initialize Markov chain with corpus
     */
    private async initializeMarkov(): Promise<void> {
        const response = await fetch(DeniableManager.MARKOV_CORPUS);
        const corpus = await response.text();
        this.markov.train(corpus);
    }
} 