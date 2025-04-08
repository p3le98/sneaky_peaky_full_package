/**
 * Type declarations for the Sneaky Peaky project
 * @packageDocumentation
 */

/// <reference path="./libp2p-augmentations.d.ts" />

declare module '@sneaky-peaky/decentralized-ct' {
  import type { Stream, Connection } from '@libp2p/interface-connection';
  export { Stream, Connection };
} 