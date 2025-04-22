export class SandboxAnalyzer {
  private operations: string[];

  constructor(operations: string[] = []) {
    this.operations = operations;
  }

  setOperations(operations: string[]): void {
    this.operations = operations;
  }

  getVulnerabilities(): string[] {
    const vulnerabilities: string[] = [];

    const sandboxEscapePatterns = [
      { pattern: 'eval(', message: 'Potential sandbox escape through eval' },
      { pattern: 'new Function(', message: 'Potential sandbox escape through Function constructor' },
      { pattern: 'document.write(', message: 'Potential sandbox escape through document.write' },
      { pattern: 'innerHTML =', message: 'Potential sandbox escape through innerHTML' },
      { pattern: 'chrome.tabs.executeScript', message: 'Potential sandbox escape through script injection' },
      { pattern: 'chrome.runtime.sendNativeMessage', message: 'Potential sandbox escape through native messaging' }
    ];

    for (const operation of this.operations) {
      for (const { pattern, message } of sandboxEscapePatterns) {
        if (operation.includes(pattern)) {
          vulnerabilities.push(message);
        }
      }
    }

    return vulnerabilities;
  }

  getRecommendations(): string[] {
    const recommendations: string[] = [];

    const sandboxEscapePatterns = [
      { pattern: 'eval(', message: 'Potential sandbox escape through eval' },
      { pattern: 'new Function(', message: 'Potential sandbox escape through Function constructor' },
      { pattern: 'document.write(', message: 'Potential sandbox escape through document.write' },
      { pattern: 'innerHTML =', message: 'Potential sandbox escape through innerHTML' },
      { pattern: 'chrome.tabs.executeScript', message: 'Potential sandbox escape through script injection' },
      { pattern: 'chrome.runtime.sendNativeMessage', message: 'Potential sandbox escape through native messaging' }
    ];

    for (const operation of this.operations) {
      for (const { pattern } of sandboxEscapePatterns) {
        if (operation.includes(pattern)) {
          recommendations.push(`Replace ${pattern} with a secure alternative`);
        }
      }
    }

    return recommendations;
  }
} 