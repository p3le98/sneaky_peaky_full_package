declare module 'expect-ct' {
  export const expectCT: {
    validate(header: string): boolean;
  };
} 