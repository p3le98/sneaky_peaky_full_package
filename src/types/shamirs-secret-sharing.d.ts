declare module 'shamirs-secret-sharing' {
    /**
     * Splits a secret into shares using Shamir's Secret Sharing
     * @param secret The secret to split
     * @param options Configuration options
     * @returns Array of shares
     */
    export function split(
        secret: Uint8Array,
        options: {
            shares: number;
            threshold: number;
            random?: (size: number) => Uint8Array;
        }
    ): Uint8Array[];

    /**
     * Combines shares to reconstruct the original secret
     * @param shares Array of shares
     * @returns The reconstructed secret
     */
    export function combine(shares: Uint8Array[]): Uint8Array;
} 