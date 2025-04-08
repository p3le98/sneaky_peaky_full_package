declare module 'markov' {
    export class MarkovChain {
        train(corpus: string): void;
        generate(options: { maxLength: number; temperature: number }): string;
    }
}

declare module 'pngjs' {
    export interface PNG {
        width: number;
        height: number;
        data: Buffer;
        exif?: Record<number, any>;
        text?: Record<string, string>;
    }

    export class PNG {
        constructor(options: { width: number; height: number });
        static sync: {
            read(buffer: Buffer): PNG;
            write(png: PNG): Buffer;
        };
    }
}

declare module 'canvas' {
    export function createCanvas(width: number, height: number): HTMLCanvasElement;
    export function loadImage(buffer: Buffer): Promise<HTMLImageElement>;
} 