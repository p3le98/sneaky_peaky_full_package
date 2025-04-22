# Sneaky Peaky - Secure Email Extension

Sneaky Peaky is a browser extension that provides end-to-end encrypted email with advanced privacy features, including metadata protection and Tor routing.

## Tiered Security Approach

Sneaky Peaky now implements a tiered loading strategy to optimize performance while maintaining security. Choose your security level based on your needs:

### Essential Tier (~50MB)
- Core PGP encryption
- Key management
- Secure messaging
- Self-destructing messages
- Small footprint, minimal resource usage

### Enhanced Tier (~200MB)
- All Essential tier features
- Metadata protection (subject line obfuscation, headers)
- Time variance for sending
- Dummy traffic generation

### Maximum Tier (~500MB)
- All Enhanced tier features
- Tor network integration
- Circuit management
- Multiple transport methods
- Bridge support
- Advanced cryptographic algorithms

You can switch between tiers at any time from the extension popup.

## Installation

1. Download the extension from the Chrome Web Store or Firefox Add-ons
2. Open the extension popup by clicking the Sneaky Peaky icon in your toolbar
3. Select your desired security tier
4. Generate your encryption keys
5. Start sending secure emails!

## Features

### End-to-End Encryption
All messages are encrypted using OpenPGP encryption, ensuring that only the intended recipient can read your message.

### Metadata Protection
Enhanced and Maximum tiers protect your email metadata by obfuscating subject lines, headers, and adding time variance to message sending patterns.

### Tor Integration
The Maximum tier routes your emails through the Tor network, providing anonymity and protection against surveillance.

### Self-Destructing Messages
Create messages with an expiration time. After the time passes, the message is permanently destroyed.

## Compliance & Security Standards

### BSI TR-03150 Compliance
Sneaky Peaky implements the BSI TR-03150 standard for quantum-resistant cryptography:

- Hybrid encryption using both classical (X448) and post-quantum (CRYSTALS-Kyber) algorithms
- Quantum Key Distribution (QKD) readiness
- Fallback mechanisms for seamless transitions

See our [BSI TR-03150 compliance documentation](docs/security/BSI_TR-03150_Compliance.md) for details.

### Privacy & Security

- All encryption happens locally in your browser
- No data is sent to our servers
- Open source and auditable
- Regular security updates

## Open Source Licensing

Sneaky Peaky is proudly open source software, released under the MIT License. This means you can:

- **Use** the software for any purpose
- **Study** how the software works and adapt it to your needs
- **Distribute** copies of the software
- **Modify** the software and distribute your modifications

### Core Components Licensing

| Component | License | Repository |
|-----------|---------|------------|
| Core Extension | [MIT](LICENSE) | This repository |
| Crypto Modules | [MIT](LICENSE) | This repository |
| UI Components | [MIT](LICENSE) | This repository |

### Third-Party Dependencies

Our dependencies include various open source projects licensed under MIT, Apache 2.0, and other compatible licenses. See `package.json` for a complete list of dependencies and their licenses.

### Contributing to Sneaky Peaky

As an open source project, we welcome contributions from the community. By contributing to Sneaky Peaky, you agree that your contributions will be licensed under the same [MIT License](LICENSE).

## Support

If you need help or have questions, please visit our support page or email support@sneakypeaky.io.

## Contributing

We welcome contributions! Please see our [contributing guidelines](CONTRIBUTING.md) for more information.

## License

This project is licensed under the [MIT License](LICENSE) - see the LICENSE file for details. 