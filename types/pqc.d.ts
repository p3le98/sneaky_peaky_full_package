declare module '@open-quantum-safe/liboqs-node' {
    export interface KeyPair {
        publicKey: Uint8Array;
        privateKey: Uint8Array;
    }

    export interface EncapsulationResult {
        ciphertext: Uint8Array;
        sharedSecret: Uint8Array;
    }

    export const kyber: {
        keypair(params: string): Promise<KeyPair>;
        encapsulate(params: string, publicKey: Uint8Array): Promise<EncapsulationResult>;
        decapsulate(params: string, ciphertext: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array>;
        publicKeyLength: number;
    };

    export const dilithium: {
        keypair(params: string): Promise<KeyPair>;
        sign(params: string, message: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array>;
        verify(params: string, message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): Promise<boolean>;
        publicKeyLength: number;
    };
} 