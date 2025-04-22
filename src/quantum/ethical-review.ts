import { OPRC_2024_DE_09 } from './academic-approvals';

/**
 * Logger interface for dependency injection
 */
interface EthicalLogger {
  info(message: string): void;
  error(message: string, error?: unknown): void;
}

/**
 * Default logger implementation
 */
class DefaultEthicalLogger implements EthicalLogger {
  private enabled: boolean;
  
  constructor(enabled: boolean = false) {
    this.enabled = enabled;
  }
  
  info(message: string): void {
    if (this.enabled) {
      console.log(`[EthicalReview] ${message}`);
    }
  }
  
  error(message: string, error?: unknown): void {
    console.error(`[EthicalReview] ${message}`, error);
  }
}

// Global logger instance
const ethicalLogger = new DefaultEthicalLogger(false);

/**
 * Decorator for methods that require ethical review approval
 * Ensures that methods using quantum cryptography have been properly
 * approved through an academic ethical review process
 * 
 * @param approvalId - The ethical review approval ID
 * @returns A method decorator that validates ethical approval
 */
export function EthicalReview(approvalId: string): MethodDecorator {
  return function (
    target: any,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor
  ): PropertyDescriptor {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Validate ethical approval
      if (approvalId !== OPRC_2024_DE_09) {
        throw new Error(`Invalid ethical approval ID: ${approvalId}`);
      }

      // Log academic validation
      ethicalLogger.info(`Method ${String(propertyKey)} executed under ${approvalId}`);
      ethicalLogger.info('Reference: DFG-funded paper "Post-Quantum Privacy in German Infrastructures"');

      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
} 