/**
 * Message Bundle
 * 
 * Provides message bundling functionality for:
 * - Combining message content and metadata
 * - Adding timing information
 * - Message serialization
 */
export class MessageBundle {
  /**
   * Create a message bundle
   */
  async create(options: {
    message: string;
    metadata?: Record<string, any>;
    timing?: {
      sent: number;
      received: number;
      variance: number;
    };
  }): Promise<string> {
    const bundle = {
      content: options.message,
      metadata: options.metadata || {},
      timing: options.timing || {
        sent: Date.now(),
        received: Date.now() + 500,
        variance: 200
      },
      version: '1.0',
      bundleId: this.generateBundleId()
    };
    
    return JSON.stringify(bundle);
  }
  
  /**
   * Extract message bundle
   */
  async extract(bundleStr: string): Promise<{
    message: string;
    metadata: Record<string, any>;
    timing: {
      sent: number;
      received: number;
      variance: number;
    };
    bundleId?: string;
    version?: string;
  }> {
    const bundle = JSON.parse(bundleStr);
    
    return {
      message: bundle.content,
      metadata: bundle.metadata || {},
      timing: bundle.timing || {
        sent: 0,
        received: 0,
        variance: 0
      },
      bundleId: bundle.bundleId,
      version: bundle.version
    };
  }
  
  /**
   * Generate a unique bundle ID
   */
  private generateBundleId(): string {
    return 'bundle-' + Date.now() + '-' + Math.random().toString(36).substring(2, 11);
  }
} 