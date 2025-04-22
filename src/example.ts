import { verifyCertificate } from './certificate-transparency';

/**
 * Logger interface for clean logging management
 */
interface Logger {
  info(message: string): void;
  error(message: string, error?: unknown): void;
}

/**
 * Default logger implementation
 */
class ConsoleLogger implements Logger {
  private prefix: string;
  
  constructor(prefix: string = 'CertExample') {
    this.prefix = prefix;
  }
  
  info(message: string): void {
    // In production, this would use a proper logging system
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[${this.prefix}] ${message}`);
    }
  }
  
  error(message: string, error?: unknown): void {
    console.error(`[${this.prefix}] ${message}`, error);
  }
}

/**
 * Example implementation showing certificate transparency verification
 * @returns Promise that resolves when the example completes
 */
async function example(): Promise<void> {
  const logger = new ConsoleLogger();
  
  // Example certificate (this is a placeholder - replace with actual certificate)
  const certificate = `-----BEGIN CERTIFICATE-----
MIIDazCCAlOgAwIBAgIUBgtGh+Pw8zs8PQ+X6+r7902FAGwwDQYJKoZIhvcNAQEL
BQAwQTELMAkGA1UEBhMCVVMxCzAJBgNVBAgMAkNBMSEwHwYDVQQKDBhJbnRlcm5l
dCBXaWRnaXRzIFB0eSBMdGQwHhcNMjAwMzE3MjEyMDQ4WhcNMjEwMzE3MjEyMDQ4
WjBBMQswCQYDVQQGEwJVUzELMAkGA1UECAwCQ0ExITAfBgNVBAoMGEludGVybmV0
IFdpZGdpdHMgUHR5IEx0ZDCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEB
AKsWmp6uxN6yQ6z4tZMCjA6JBRv8S8YWw9XvJ8Qr8Qn+Ig4zYwh4xz4PvYGTH8PH
WwEwCa4wNwjyNxNxJvznytqIQJNfvgx3QK6QxA7VxCFPg7UzB5QKPw6ZyxUN6mOq
D6QBtYlZvzqUhOXe8TUyj/9yIX/+jf7n/3lxX17ZSz/FUhWvJYAqmx3tQHWGPq8Z
6JRZHwJqBUNZnFn7hvQjEF4cxH0N4DNcgmAGNvKKg3ZYL7MFmlqL0JRqHpPkRj4B
hVxGfWnJYW1X5Z7MlWjfXQJJEU6QyqQa8G1Eq5OMLhzT0EqQxk9I9LfXvjOkY2K8
D8P0eN1Oi3Kp7UXkQHECAwEAAaNTMFEwHQYDVR0OBBYEFPQv4yGVu7K6NC3/YXbW
08M3YHxRMB8GA1UdIwQYMBaAFPQv4yGVu7K6NC3/YXbW08M3YHxRMA8GA1UdEwEB
/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAA9+2VOF8UJHOHyJ8P8kXGGRPvNS
Q+ygIL0bxGP6n9UH7tkyJrGDoPb3xuGBVIlsYEBh5ebxOCqAol0oZkP0XaPQYhFj
yZR6gTB1QwxM+jNBvN0NhUBPvVcM2J5ixNUHqEy+MZB3WhHxvBwUZDGEg7tDRKqE
Y9D1Vv8KR0W4m5giHH/K7RKS+8X8wqhOIrUQZ4VzQxzA3Q3s5qKx4xj3S/mG6cc4
JvTq4Img6oM5eY7RGS2jhwvqzUqeYG3JvFBHwVQwPJZVpMKJRJZe6kW8B3XT6tZU
7KKQM7L9GwG5or7BgZloHxKm1czs8CYDjH1AvPHqAxNXOAYUHtE0ya4=
-----END CERTIFICATE-----`;

  // Example SCTs (these are placeholders - replace with actual SCTs)
  const scts = [
    'SCT1_FROM_GOOGLE_LOG',
    'SCT2_FROM_CLOUDFLARE_LOG',
    'SCT3_FROM_DIGICERT_LOG'
  ];

  // Example domain
  const domain = 'example.com';

  // Example Expect-CT header
  const expectCTHeader = 'max-age=86400, enforce';

  try {
    const isValid = await verifyCertificate(certificate, scts, domain, expectCTHeader);
    if (isValid) {
      logger.info('Certificate verification successful!');
      logger.info('- Certificate Transparency verification passed');
      logger.info('- Expect-CT header validation passed');
    } else {
      logger.info('Certificate verification failed!');
      logger.info('- Falling back to DANE verification');
    }
  } catch (error) {
    logger.error('Error during certificate verification:', error);
  }
}

// Run the example
example().catch((error) => {
  console.error('Unhandled exception in example:', error);
  process.exit(1);
}); 