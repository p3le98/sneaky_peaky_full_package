/**
 * Type definitions for tweetnacl 1.0.3
 * Project: https://github.com/dchest/tweetnacl-js
 */

declare module 'tweetnacl' {
  export interface BoxKeyPair {
    publicKey: Uint8Array;
    secretKey: Uint8Array;
  }

  export interface SignKeyPair {
    publicKey: Uint8Array;
    secretKey: Uint8Array;
  }

  export interface SecretBox {
    key: Uint8Array;
    nonce: Uint8Array;
  }

  export namespace box {
    export function keyPair(): BoxKeyPair;
    export function keyPair(secretKey: Uint8Array): BoxKeyPair;
    export function open(message: Uint8Array, nonce: Uint8Array, publicKey: Uint8Array, secretKey: Uint8Array): Uint8Array | null;
    export function seal(message: Uint8Array, nonce: Uint8Array, publicKey: Uint8Array, secretKey: Uint8Array): Uint8Array;
    export const publicKeyLength: number;
    export const secretKeyLength: number;
    export const nonceLength: number;
    export const beforeNmLength: number;
  }

  export namespace sign {
    export function keyPair(): SignKeyPair;
    export function keyPair(secretKey: Uint8Array): SignKeyPair;
    export function open(signedMessage: Uint8Array, publicKey: Uint8Array): Uint8Array | null;
    export function detached(message: Uint8Array, secretKey: Uint8Array): Uint8Array;
    export function detachedVerify(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): boolean;
    export const publicKeyLength: number;
    export const secretKeyLength: number;
    export const signatureLength: number;
  }

  export namespace secretbox {
    export function open(box: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array | null;
    export function seal(message: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array;
    export const keyLength: number;
    export const nonceLength: number;
  }

  export namespace hash {
    export function hash(message: Uint8Array): Uint8Array;
  }

  export function randomBytes(n: number): Uint8Array;
} 