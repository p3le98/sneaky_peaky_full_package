declare module 'dane-verify' {
  export function verifyDANE(domain: string, port?: number): Promise<boolean>;
} 