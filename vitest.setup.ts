import '@testing-library/jest-dom';
import { expect, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';

// Extend Vitest's expect with DOM matchers
expect.extend(matchers);

// Set up global fetch mock
global.fetch = vi.fn();

// Set up WebAssembly.instantiateStreaming mock
global.WebAssembly.instantiateStreaming = vi.fn();

// Additional global test configuration and mocks 