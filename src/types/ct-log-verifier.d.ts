declare module 'ct-log-verifier' {
  export interface SCT {
    version: number;
    logId: string;
    timestamp: number;
    signature: string;
  }

  export function verify(
    sct: string,
    certificate: string,
    trustAnchors: Array<{ key: string; logId: string }>
  ): Promise<SCT>;
} 