/**
 * Mock implementation of libfuzzer
 */

export class Fuzzer {
  private corpus: Uint8Array[] = [];
  private maxCorpusSize: number;

  constructor(options: { maxCorpusSize?: number } = {}) {
    this.maxCorpusSize = options.maxCorpusSize || 100;
  }

  addToCorpus(data: Uint8Array): void {
    this.corpus.push(data);
    if (this.corpus.length > this.maxCorpusSize) {
      this.corpus.shift(); // Remove oldest item if we exceed max size
    }
  }

  generateInput(): Uint8Array {
    if (this.corpus.length === 0) {
      // If corpus is empty, generate random data
      return generateRandomData(100);
    }

    // Select a random item from corpus
    const baseItem = this.corpus[Math.floor(Math.random() * this.corpus.length)];
    
    // Mutate it
    return mutate(baseItem);
  }

  run(testFunction: (data: Uint8Array) => boolean, iterations: number): void {
    for (let i = 0; i < iterations; i++) {
      const testCase = this.generateInput();
      const result = testFunction(testCase);
      
      if (!result) {
        // Add interesting failures to corpus
        this.addToCorpus(testCase);
      }
    }
  }

  fuzz(data: Uint8Array): Uint8Array {
    // Add the input to our corpus
    this.addToCorpus(data);
    
    // Return a mutated version
    return mutate(data);
  }
}

export function generateRandomData(size: number): Uint8Array {
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    data[i] = Math.floor(Math.random() * 256);
  }
  return data;
}

export function fuzzyCompare(a: Uint8Array, b: Uint8Array): number {
  const minLength = Math.min(a.length, b.length);
  let similarity = 0;
  
  for (let i = 0; i < minLength; i++) {
    if (a[i] === b[i]) {
      similarity++;
    }
  }
  
  return similarity / minLength;
}

export function mutate(data: Uint8Array, mutationRate: number = 0.1): Uint8Array {
  const result = new Uint8Array(data);
  const mutationCount = Math.ceil(data.length * mutationRate);
  
  for (let i = 0; i < mutationCount; i++) {
    const idx = Math.floor(Math.random() * data.length);
    result[idx] = Math.floor(Math.random() * 256);
  }
  
  return result;
}

// Default export for compatibility
export default {
  Fuzzer,
  generateRandomData,
  fuzzyCompare,
  mutate
}; 