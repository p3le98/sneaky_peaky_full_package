declare module 'canvas' {
  export interface Canvas {
    getContext(contextId: '2d'): CanvasRenderingContext2D;
    width: number;
    height: number;
  }
  
  export function createCanvas(width: number, height: number): Canvas;
  export function loadImage(src: string): Promise<HTMLImageElement>;
}

declare module 'markov' {
  export class MarkovChain {
    constructor(text?: string);
    addText(text: string): void;
    generate(words: number): string;
  }
}

declare module '@open-quantum-safe/liboqs-node' {
  export interface KeyPair {
    publicKey: Uint8Array;
    privateKey: Uint8Array;
  }

  export const kyber: {
    keypair(): KeyPair;
    encaps(publicKey: Uint8Array): { ciphertext: Uint8Array; sharedSecret: Uint8Array };
    decaps(ciphertext: Uint8Array, privateKey: Uint8Array): Uint8Array;
  };

  export const dilithium: {
    keypair(): KeyPair;
    sign(message: Uint8Array, privateKey: Uint8Array): Uint8Array;
    verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean;
  };
}

declare module './photodna-wasm/pkg/photodna_wasm' {
  export class PhotoDNA {
    constructor();
    computeHash(imageData: Uint8Array): Promise<Uint8Array>;
    compareHashes(hash1: Uint8Array, hash2: Uint8Array): number;
  }
}

// Augment existing MediaTrackCapabilities interface
interface MediaTrackCapabilities {
  exposureMode?: string[];
  iso?: { max: number; min: number };
}

// Augment existing MediaTrackSettings interface
interface MediaTrackSettings {
  iso?: number;
}

// Augment existing MediaTrackConstraintSet interface
interface MediaTrackConstraintSet {
  exposureMode?: string;
  exposureCompensation?: number;
  iso?: number;
} 