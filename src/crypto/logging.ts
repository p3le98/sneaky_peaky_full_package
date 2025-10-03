/**
 * @fileoverview Crypto Logging System
 * Specialized logging for cryptographic operations with sensitive data handling
 */

/**
 * Log levels for crypto operations
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4,
  NONE = 5
}

/**
 * Configuration for the crypto logger
 */
export interface CryptoLoggerConfig {
  minLevel: LogLevel;
  enableStackTraces: boolean;
  includeTimestamps: boolean;
  redactSensitiveData: boolean;
  logToConsole: boolean;
  maxLogSize: number;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: CryptoLoggerConfig = {
  minLevel: LogLevel.INFO,
  enableStackTraces: true,
  includeTimestamps: true,
  redactSensitiveData: true,
  logToConsole: true,
  maxLogSize: 1000 // Maximum number of log entries to keep in memory
};

/**
 * Log entry type
 */
interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  operation: string;
  message: string;
  data?: any;
  error?: Error;
}

/**
 * Specialized logger for cryptographic operations
 */
export class CryptoLogger {
  private config: CryptoLoggerConfig;
  private logs: LogEntry[] = [];
  private static instance: CryptoLogger;

  /**
   * Get the singleton instance
   */
  public static getInstance(): CryptoLogger {
    if (!CryptoLogger.instance) {
      CryptoLogger.instance = new CryptoLogger(DEFAULT_CONFIG);
    }
    return CryptoLogger.instance;
  }

  /**
   * Configure the logger
   */
  public static configure(config: Partial<CryptoLoggerConfig>): void {
    const logger = CryptoLogger.getInstance();
    logger.config = { ...logger.config, ...config };
  }

  private constructor(config: CryptoLoggerConfig) {
    this.config = config;
  }

  /**
   * Log a message at the DEBUG level
   */
  public debug(operation: string, message: string, data?: any): void {
    this.log(LogLevel.DEBUG, operation, message, data);
  }

  /**
   * Log a message at the INFO level
   */
  public info(operation: string, message: string, data?: any): void {
    this.log(LogLevel.INFO, operation, message, data);
  }

  /**
   * Log a message at the WARN level
   */
  public warn(operation: string, message: string, data?: any): void {
    this.log(LogLevel.WARN, operation, message, data);
  }

  /**
   * Log a message at the ERROR level
   */
  public error(operation: string, message: string, error?: Error, data?: any): void {
    this.log(LogLevel.ERROR, operation, message, data, error);
  }

  /**
   * Log a message at the FATAL level
   */
  public fatal(operation: string, message: string, error?: Error, data?: any): void {
    this.log(LogLevel.FATAL, operation, message, data, error);
  }

  /**
   * Log a message at the specified level
   */
  private log(level: LogLevel, operation: string, message: string, data?: any, error?: Error): void {
    if (level < this.config.minLevel) {
      return;
    }

    // Create log entry
    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      operation,
      message,
      data: this.sanitizeData(data),
      error
    };

    // Add to memory log
    this.logs.push(entry);
    if (this.logs.length > this.config.maxLogSize) {
      this.logs.shift();
    }

    // Log to console if enabled
    if (this.config.logToConsole) {
      this.logToConsole(entry);
    }
  }

  /**
   * Sanitize data to remove sensitive information
   */
  private sanitizeData(data: any): any {
    if (!data || !this.config.redactSensitiveData) {
      return data;
    }

    // Clone the data to avoid modifying the original
    const clone = JSON.parse(JSON.stringify(data));

    // Redact any sensitive fields
    const sensitiveFields = ['key', 'secret', 'privateKey', 'password', 'token'];
    this.redactSensitiveFields(clone, sensitiveFields);

    return clone;
  }

  /**
   * Redact sensitive fields recursively
   */
  private redactSensitiveFields(obj: any, sensitiveFields: string[]): void {
    if (!obj || typeof obj !== 'object') {
      return;
    }

    for (const key in obj) {
      if (sensitiveFields.includes(key.toLowerCase())) {
        if (obj[key] instanceof Uint8Array) {
          obj[key] = '[REDACTED Uint8Array]';
        } else {
          obj[key] = '[REDACTED]';
        }
      } else if (typeof obj[key] === 'object') {
        this.redactSensitiveFields(obj[key], sensitiveFields);
      }
    }
  }

  /**
   * Log to console with formatting
   */
  private logToConsole(entry: LogEntry): void {
    let message = '';

    // Add timestamp if enabled
    if (this.config.includeTimestamps) {
      message += `[${entry.timestamp.toISOString()}] `;
    }

    // Add level
    message += `[${LogLevel[entry.level]}] `;

    // Add operation
    message += `[${entry.operation}] `;

    // Add message
    message += entry.message;

    // Log to console with appropriate level
    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(message, entry.data || '');
        break;
      case LogLevel.INFO:
        console.info(message, entry.data || '');
        break;
      case LogLevel.WARN:
        console.warn(message, entry.data || '');
        break;
      case LogLevel.ERROR:
      case LogLevel.FATAL:
        console.error(message, entry.error || '', entry.data || '');
        if (entry.error && this.config.enableStackTraces) {
          console.error(entry.error.stack);
        }
        break;
    }
  }

  /**
   * Get all logs
   */
  public getLogs(): ReadonlyArray<LogEntry> {
    return this.logs;
  }

  /**
   * Clear all logs
   */
  public clearLogs(): void {
    this.logs = [];
  }

  /**
   * Get logs filtered by level
   */
  public getLogsByLevel(level: LogLevel): ReadonlyArray<LogEntry> {
    return this.logs.filter(entry => entry.level === level);
  }

  /**
   * Get logs filtered by operation
   */
  public getLogsByOperation(operation: string): ReadonlyArray<LogEntry> {
    return this.logs.filter(entry => entry.operation === operation);
  }

  /**
   * Export logs as JSON string
   */
  public exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
} 