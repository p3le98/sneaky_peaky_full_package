declare module 'hash-wasm' {
  export interface Argon2Options {
    password: string;
    salt: string;
    iterations: number;
    memorySize: number;
    parallelism: number;
    hashLength: number;
    outputType?: 'hex' | 'binary';
  }

  export function argon2id(options: Argon2Options): Promise<string>;
} 