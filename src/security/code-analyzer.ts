export class CodeAnalyzer {
  private codeSamples: string[];

  constructor(codeSamples: string[] = []) {
    this.codeSamples = codeSamples;
  }

  setCodeSamples(samples: string[]): void {
    this.codeSamples = samples;
  }

  getInsecurePatterns(): string[] {
    const insecurePatterns: string[] = [];

    const dangerousPatterns = [
      { pattern: 'eval(', message: 'eval usage' },
      { pattern: 'document.write(', message: 'document.write usage' },
      { pattern: 'innerHTML =', message: 'innerHTML assignment' },
      { pattern: 'setTimeout(', message: 'unsafe setTimeout' },
      { pattern: 'new Function(', message: 'new Function usage' }
    ];

    for (const sample of this.codeSamples) {
      for (const { pattern, message } of dangerousPatterns) {
        if (sample.includes(pattern)) {
          insecurePatterns.push(message);
        }
      }
    }

    return insecurePatterns;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    const dangerousPatterns = [
      { pattern: 'eval(', message: 'eval usage' },
      { pattern: 'document.write(', message: 'document.write usage' },
      { pattern: 'innerHTML =', message: 'innerHTML assignment' },
      { pattern: 'setTimeout(', message: 'unsafe setTimeout' },
      { pattern: 'new Function(', message: 'new Function usage' }
    ];

    for (const sample of this.codeSamples) {
      for (const { pattern } of dangerousPatterns) {
        if (sample.includes(pattern)) {
          recommendations.push(`Replace ${pattern} with secure alternative`);
        }
      }
    }

    return recommendations;
  }
} 