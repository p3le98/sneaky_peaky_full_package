/**
 * @fileoverview Biometric Authentication Module
 * 
 * Security Requirements:
 * - Android: Hardware-backed Keystore (API 28+)
 * - iOS: Secure Enclave coprocessor (A12+)
 * - Web: WebAuthn Level 2 compliance
 * 
 * @mitre T1552.001 - Unsecured Credentials: Credentials in Files
 * @mitre T1556.002 - Modify Authentication Process: Multi-Factor Authentication
 */

import { Platform } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { argon2id } from 'hash-wasm';
import { Buffer } from 'buffer';

/**
 * @enum AuthType
 * @description Supported authentication types
 */
export enum AuthType {
  WEBAUTHN = 'webauthn',
  BIOMETRIC = 'biometric',
  PIN = 'pin'
}

/**
 * @interface AuthConfig
 * @description Configuration for authentication
 */
interface AuthConfig {
  minPinLength: number;
  maxPinAttempts: number;
  argon2idParams: {
    iterations: number;
    memorySize: number;
    parallelism: number;
    hashLength: number;
  };
}

/**
 * @interface WebAuthnConfig
 * @description WebAuthn configuration
 */
interface WebAuthnConfig {
  rpId: string;
  rpName: string;
  userDisplayName: string;
  attestation: 'none' | 'indirect' | 'direct';
  authenticatorSelection: {
    authenticatorAttachment?: 'platform' | 'cross-platform';
    requireResidentKey: boolean;
    userVerification: 'required' | 'preferred' | 'discouraged';
  };
}

/**
 * @class BiometricAuth
 * @description Biometric authentication implementation
 * 
 * Security Controls:
 * - NIST 800-53 IA-2: Identification and Authentication
 * - NIST 800-53 IA-5: Authenticator Management
 * - NIST 800-53 IA-8: Identification and Authentication (Non-Organizational Users)
 */
export class BiometricAuth {
  private config: AuthConfig;
  private webAuthnConfig: WebAuthnConfig;
  private pinAttempts: number = 0;

  constructor(
    config: Partial<AuthConfig> = {},
    webAuthnConfig: Partial<WebAuthnConfig> = {}
  ) {
    this.config = {
      minPinLength: 6,
      maxPinAttempts: 5,
      argon2idParams: {
        iterations: 3,
        memorySize: 65536,
        parallelism: 4,
        hashLength: 32
      },
      ...config
    };

    this.webAuthnConfig = {
      rpId: window.location.hostname,
      rpName: 'Sneaky Peaky',
      userDisplayName: 'User',
      attestation: 'none',
      authenticatorSelection: {
        requireResidentKey: true,
        userVerification: 'required'
      },
      ...webAuthnConfig
    };
  }

  /**
   * Check if WebAuthn is available
   * 
   * Security Controls:
   * - NIST 800-53 IA-2: Identification and Authentication
   */
  async isWebAuthnAvailable(): Promise<boolean> {
    if (Platform.OS !== 'web') return false;
    
    return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  }

  /**
   * Check if biometric authentication is available
   * 
   * Security Controls:
   * - NIST 800-53 IA-2: Identification and Authentication
   */
  async isBiometricAvailable(): Promise<boolean> {
    if (Platform.OS === 'web') return false;

    try {
      const result = await Keychain.getSupportedBiometryType();
      return result !== null;
    } catch (error) {
      console.error('Biometric check failed:', error);
      return false;
    }
  }

  /**
   * Register new WebAuthn credential
   * 
   * Security Controls:
   * - NIST 800-53 IA-5: Authenticator Management
   */
  async registerWebAuthn(username: string): Promise<PublicKeyCredential> {
    if (!await this.isWebAuthnAvailable()) {
      throw new Error('WebAuthn not available');
    }

    // Generate challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    
    // Create credential options
    const options: CredentialCreationOptions = {
      publicKey: {
        rp: {
          id: this.webAuthnConfig.rpId,
          name: this.webAuthnConfig.rpName
        },
        user: {
          id: crypto.getRandomValues(new Uint8Array(16)),
          name: username,
          displayName: this.webAuthnConfig.userDisplayName
        },
        challenge,
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },  // ES256
          { type: 'public-key', alg: -257 } // RS256
        ],
        authenticatorSelection: this.webAuthnConfig.authenticatorSelection,
        attestation: this.webAuthnConfig.attestation
      }
    };

    // Create credential
    const credential = await navigator.credentials.create(options);
    return credential as PublicKeyCredential;
  }

  /**
   * Authenticate with WebAuthn
   * 
   * Security Controls:
   * - NIST 800-53 IA-2: Identification and Authentication
   */
  async authenticateWebAuthn(): Promise<boolean> {
    if (!await this.isWebAuthnAvailable()) {
      throw new Error('WebAuthn not available');
    }

    // Generate challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    
    // Create assertion options
    const options: CredentialRequestOptions = {
      publicKey: {
        challenge,
        rpId: this.webAuthnConfig.rpId,
        allowCredentials: [], // Empty array allows any registered credential
        userVerification: 'required'
      }
    };

    // Get assertion
    const assertion = await navigator.credentials.get(options);
    return assertion !== null;
  }

  /**
   * Register biometric authentication
   * 
   * Security Controls:
   * - NIST 800-53 IA-5: Authenticator Management
   */
  async registerBiometric(username: string, password: string): Promise<boolean> {
    if (!await this.isBiometricAvailable()) {
      throw new Error('Biometric authentication not available');
    }

    try {
      await Keychain.setGenericPassword(
        username,
        password,
        {
          accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY,
          accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          authenticationType: Keychain.AUTHENTICATION_TYPE.BIOMETRICS
        }
      );
      return true;
    } catch (error) {
      console.error('Biometric registration failed:', error);
      return false;
    }
  }

  /**
   * Authenticate with biometrics
   * 
   * Security Controls:
   * - NIST 800-53 IA-2: Identification and Authentication
   */
  async authenticateBiometric(): Promise<boolean> {
    if (!await this.isBiometricAvailable()) {
      throw new Error('Biometric authentication not available');
    }

    try {
      const credentials = await Keychain.getGenericPassword({
        authenticationPrompt: {
          title: 'Authenticate',
          subtitle: 'Please authenticate to continue',
          description: 'Use your biometrics to authenticate'
        }
      });
      return credentials !== false;
    } catch (error) {
      console.error('Biometric authentication failed:', error);
      return false;
    }
  }

  /**
   * Hash PIN using Argon2id
   * 
   * Security Controls:
   * - NIST 800-53 IA-5: Authenticator Management
   */
  private async hashPin(pin: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await argon2id({
      password: pin,
      salt: Buffer.from(salt).toString('hex'),
      ...this.config.argon2idParams
    });
    return hash;
  }

  /**
   * Register PIN authentication
   * 
   * Security Controls:
   * - NIST 800-53 IA-5: Authenticator Management
   */
  async registerPin(pin: string): Promise<boolean> {
    if (pin.length < this.config.minPinLength) {
      throw new Error(`PIN must be at least ${this.config.minPinLength} characters`);
    }

    try {
      const hash = await this.hashPin(pin);
      await Keychain.setGenericPassword(
        'pin',
        hash,
        {
          accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY
        }
      );
      return true;
    } catch (error) {
      console.error('PIN registration failed:', error);
      return false;
    }
  }

  /**
   * Authenticate with PIN
   * 
   * Security Controls:
   * - NIST 800-53 IA-2: Identification and Authentication
   */
  async authenticatePin(pin: string): Promise<boolean> {
    if (this.pinAttempts >= this.config.maxPinAttempts) {
      throw new Error('Too many PIN attempts');
    }

    try {
      const credentials = await Keychain.getGenericPassword();
      if (credentials === false) {
        throw new Error('No stored PIN found');
      }

      const hash = await this.hashPin(pin);
      const isValid = hash === credentials.password;

      if (!isValid) {
        this.pinAttempts++;
      } else {
        this.pinAttempts = 0;
      }

      return isValid;
    } catch (error) {
      console.error('PIN authentication failed:', error);
      return false;
    }
  }

  /**
   * Reset PIN attempts
   * 
   * Security Controls:
   * - NIST 800-53 IA-5: Authenticator Management
   */
  resetPinAttempts(): void {
    this.pinAttempts = 0;
  }
} 