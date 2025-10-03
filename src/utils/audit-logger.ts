interface AuditLogEntry {
  timestamp: number;
  event: string;
  data: Record<string, any>;
  hash: string;
}

export class AuditLogger {
  private readonly logs: AuditLogEntry[] = [];
  private readonly maxLogs: number;
  private readonly retentionPeriod: number;

  constructor(options: { maxLogs?: number; retentionPeriod?: number } = {}) {
    this.maxLogs = options.maxLogs || 1000;
    this.retentionPeriod = options.retentionPeriod || 30 * 24 * 60 * 60 * 1000; // 30 days
  }

  /**
   * Log an audit event with privacy-preserving features
   */
  async log(event: string, data: Record<string, any>): Promise<void> {
    // Remove sensitive data
    const sanitizedData = this.sanitizeData(data);
    
    // Create log entry
    const entry: AuditLogEntry = {
      timestamp: Date.now(),
      event,
      data: sanitizedData,
      hash: this.hashEntry(event, sanitizedData)
    };

    // Add to logs
    this.logs.push(entry);

    // Cleanup old logs
    this.cleanup();
  }

  /**
   * Get audit logs with privacy-preserving filters
   */
  async getLogs(options: {
    startTime?: number;
    endTime?: number;
    event?: string;
  } = {}): Promise<AuditLogEntry[]> {
    return this.logs.filter(entry => {
      if (options.startTime && entry.timestamp < options.startTime) {
        return false;
      }
      if (options.endTime && entry.timestamp > options.endTime) {
        return false;
      }
      if (options.event && entry.event !== options.event) {
        return false;
      }
      return true;
    });
  }

  /**
   * Sanitize sensitive data from log entries
   */
  private sanitizeData(data: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(data)) {
      // Skip sensitive fields
      if (this.isSensitiveField(key)) {
        continue;
      }
      
      // Sanitize nested objects
      if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeData(value);
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }

  /**
   * Check if a field contains sensitive data
   */
  private isSensitiveField(field: string): boolean {
    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'key',
      'credential',
      'auth',
      'private',
      'sensitive'
    ];
    
    return sensitiveFields.some(sensitive => 
      field.toLowerCase().includes(sensitive)
    );
  }

  /**
   * Hash log entry for integrity verification
   */
  private hashEntry(event: string, data: Record<string, any>): string {
    const entryString = JSON.stringify({ event, data });
    return this.hash(entryString);
  }

  /**
   * Simple hash function for log entries
   */
  private hash(input: string): string {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(16);
  }

  /**
   * Cleanup old logs
   */
  private cleanup(): void {
    const now = Date.now();
    
    // Remove logs older than retention period
    const cutoff = now - this.retentionPeriod;
    this.logs.splice(0, this.logs.findIndex(entry => entry.timestamp >= cutoff));
    
    // Remove excess logs
    if (this.logs.length > this.maxLogs) {
      this.logs.splice(0, this.logs.length - this.maxLogs);
    }
  }
} 