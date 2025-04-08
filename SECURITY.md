# Security Policy

## Supported Versions

Use this section to tell people about which versions of your project are currently being supported with security updates.

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

We take the security of Sneaky Peaky seriously. If you believe you've found a security vulnerability, please follow these steps:

1. **Do Not** disclose the vulnerability publicly until it has been addressed by our team.

2. **Email** your findings to [security@sneaky-peaky.com](mailto:security@sneaky-peaky.com). Please include:
   - A description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Any suggested fixes (if available)

3. **Expect** an acknowledgment of your email within 48 hours.

4. **Follow** our progress on the issue through our private security advisory channel.

## Security Measures

Sneaky Peaky implements several security measures:

- End-to-end encryption using the Noise Protocol
- Zero-knowledge proofs for key verification
- Memory-hardened key storage
- DHT sharding for trustless key discovery
- QR code-based offline verification

## Best Practices

When using Sneaky Peaky:

1. Always verify keys through the provided QR code mechanism
2. Keep your private keys secure and never share them
3. Regularly update to the latest version
4. Report any suspicious activity immediately

## Responsible Disclosure

We believe in responsible disclosure and will:

1. Acknowledge receipt of your vulnerability report
2. Keep you informed of our progress
3. Credit you in our security changelog (unless you prefer to remain anonymous)
4. Work with you to ensure the vulnerability is properly addressed

## Security Updates

Security updates will be released as soon as possible after a vulnerability is confirmed and fixed. Updates will be published through:

- GitHub releases
- npm package updates
- Security advisories

## Contact

For any security-related concerns, please contact our security team at [security@sneaky-peaky.com](mailto:security@sneaky-peaky.com). 