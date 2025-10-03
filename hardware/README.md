# Hardware Support for Sneaky Peaky Chat

This directory contains drivers, interfaces, and documentation for hardware security devices that integrate with Sneaky Peaky Chat.

## Supported Hardware

The following hardware security devices are supported:

1. **FIDO2/WebAuthn Security Keys** - For hardware-backed authentication and key storage
2. **Smart Cards** - For certificate-based authentication and signing
3. **TPM (Trusted Platform Module)** - For platform attestation and secure key storage
4. **Hardware Security Modules (HSMs)** - For enterprise key management

## Integration Points

Hardware devices are integrated at the following points in the application:

- **User Authentication** - Security keys/smart cards for multifactor authentication
- **Cryptographic Operations** - Key generation, signing, and encryption
- **Key Storage** - Secure storage of encryption keys
- **Attestation** - Hardware-backed assurance of device integrity

## Device Requirements

For optimal security, we recommend using hardware that meets the following criteria:

- FIDO2/WebAuthn certification
- NIST 800-63B AAL3 compliance
- Common Criteria EAL4+ certification
- Secure element for key storage
- PIN/biometric protection
- Tamper-resistant hardware

## Implementation Notes

The hardware support is designed with the following principles:

1. **Graceful Degradation** - The application will fall back to software-based security if hardware is not available
2. **Cross-Platform Compatibility** - Support for Windows, macOS, Linux, iOS, and Android
3. **Security Level Selection** - Users can choose their required level of hardware security
4. **Attestation Verification** - The application verifies hardware attestation certificates

## Directory Structure

- `driver/` - Hardware driver wrappers and abstractions
- `interfaces/` - TypeScript interfaces for hardware integration
- `firmware/` - Firmware updates and verification tools
- `attestation/` - Attestation verification logic
- `doc/` - Additional documentation and specifications

## Security Considerations

Hardware security devices provide strong protection against various threats:

- Protection against key extraction
- Resistance to phishing attacks
- Mitigation of malware risks
- Defense against remote attacks
- Protection of keys even if the host system is compromised

## Development Guidelines

When contributing new hardware integrations:

1. Always implement the `HardwareSecurityDevice` interface
2. Provide feature detection and fallback options
3. Document attestation formats and verification procedures
4. Include test vectors for verification
5. Support both WebAuthn and native API interfaces where possible 