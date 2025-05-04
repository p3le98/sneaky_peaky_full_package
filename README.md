# Sneaky Peaky Chat - Secure Messaging Extension

Sneaky Peaky Chat is a browser extension that provides end-to-end encrypted messaging with advanced privacy features, including perfect forward secrecy and metadata protection.

## Features

- End-to-end encryption for all messages
- Perfect forward secrecy with X25519 key exchange
- Self-destructing messages
- Metadata protection
- Tor routing (Maximum tier)
- Multiple security tiers:
  - Essential: Basic encryption
  - Enhanced: Perfect forward secrecy
  - Maximum: Tor routing and advanced protection

## Installation

1. Clone this repository
2. Install dependencies: `npm install`
3. Build the extension: `npm run build`
4. Load the extension in your browser

## Security Tiers

### Essential
- Basic end-to-end encryption
- Message encryption
- Key management

### Enhanced
- Perfect forward secrecy
- Self-destructing messages
- Metadata protection

### Maximum
- All Enhanced features
- Tor routing
- Advanced metadata protection
- Dummy traffic generation

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Build extension
npm run build

# Development mode
npm run dev
```

## Contributing

Please read our [Contributing Guidelines](CONTRIBUTING.md) before submitting pull requests.

## Security

For security-related concerns, please see our [Security Policy](SECURITY.md).

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details. 