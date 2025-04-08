import '@types/jest';

declare global {
  namespace jest {
    interface Describe {
      (name: string, fn: () => void): void;
    }

    interface It {
      (name: string, fn: () => void | Promise<void>): void;
    }

    interface Expect {
      (value: any): jest.Matchers<void>;
    }

    interface Lifecycle {
      (fn: () => void | Promise<void>): void;
    }

    interface Matchers<R> {
      toBe(expected: any): R;
      toBeDefined(): R;
      toEqual(expected: any): R;
      toBeTruthy(): R;
      toBeFalsy(): R;
      toContain(expected: any): R;
      toHaveLength(length: number): R;
      toHaveProperty(prop: string, value?: any): R;
      toBeInstanceOf(constructor: Function): R;
      toThrow(error?: string | RegExp | Error): R;
    }
  }
}

export {}; 