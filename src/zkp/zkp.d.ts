declare module '../zkp/zkp' {
  export const zk: {
    generateProof(): Promise<{
      publicKey: string
      proof: string
    }>
  }
} 