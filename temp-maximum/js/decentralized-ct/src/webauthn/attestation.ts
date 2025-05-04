/**
 * WebAuthn Attestation Module
 * 
 * This module provides hardware-backed attestation for CT log entries
 * using WebAuthn. It generates attestation certificates that are bound
 * to the hardware security module and can be verified by other nodes.
 */

import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  AuthenticatorDevice,
  RegistrationResponseJSON
} from '@simplewebauthn/typescript-types';

/**
 * Configuration for WebAuthn
 */
export interface WebAuthnConfig {
  /** Relying party ID */
  rpID: string;
  /** Relying party name */
  rpName: string;
  /** Origin */
  origin: string;
  /** Challenge length in bytes */
  challengeLength?: number;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Authenticator attachment */
  authenticatorAttachment?: AuthenticatorAttachment;
  /** User verification requirement */
  userVerification?: UserVerificationRequirement;
}

/**
 * Attestation result
 */
export interface AttestationResult {
  /** Attestation certificate */
  certificate: ArrayBuffer;
  /** Public key */
  publicKey: ArrayBuffer;
  /** Attestation object */
  attestationObject: ArrayBuffer;
  /** Client data */
  clientData: ArrayBuffer;
}

/**
 * WebAuthn attestation implementation
 */
export class WebAuthnAttestation {
  private config: WebAuthnConfig;
  private authenticators: Map<string, AuthenticatorDevice>;

  /**
   * Initialize WebAuthn attestation
   * 
   * @param config Configuration options
   */
  constructor(config: WebAuthnConfig) {
    this.config = {
      challengeLength: 32,
      timeout: 60000,
      authenticatorAttachment: 'platform',
      userVerification: 'preferred',
      ...config
    };
    this.authenticators = new Map();
  }

  /**
   * Generate registration options
   * 
   * @param userId User ID
   * @param username Username
   * @returns Registration options
   */
  async generateRegistration(
    userId: string,
    username: string
  ): Promise<any> {
    const options = await generateRegistrationOptions({
      rpName: this.config.rpName,
      rpID: this.config.rpID,
      userID: userId,
      userName: username,
      timeout: this.config.timeout,
      attestationType: 'direct',
      authenticatorSelection: {
        authenticatorAttachment: this.config.authenticatorAttachment,
        userVerification: this.config.userVerification,
        requireResidentKey: false
      },
      supportedAlgorithmIDs: [-7, -257]
    });

    return options;
  }

  /**
   * Verify registration response
   * 
   * @param response Registration response
   * @param expectedChallenge Expected challenge
   * @returns Verified authenticator data
   */
  async verifyRegistration(
    response: RegistrationResponseJSON,
    expectedChallenge: string
  ): Promise<AuthenticatorDevice> {
    try {
      const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.config.origin,
        expectedRPID: this.config.rpID,
        requireUserVerification: this.config.userVerification === 'required'
      });

      if (verification.verified) {
        const { credentialID, credentialPublicKey } = verification.registrationInfo!;
        
        const authenticator: AuthenticatorDevice = {
          credentialID,
          credentialPublicKey,
          counter: 0
        };

        this.authenticators.set(
          Buffer.from(credentialID).toString('base64url'),
          authenticator
        );

        return authenticator;
      } else {
        throw new Error('Registration verification failed');
      }
    } catch (error) {
      console.error('Failed to verify registration:', error);
      throw error;
    }
  }

  /**
   * Generate authentication options
   * 
   * @param authenticator Authenticator device
   * @returns Authentication options
   */
  async generateAuthentication(
    authenticator: AuthenticatorDevice
  ): Promise<any> {
    const options = await generateAuthenticationOptions({
      timeout: this.config.timeout,
      allowCredentials: [{
        id: authenticator.credentialID,
        type: 'public-key',
        transports: ['internal']
      }],
      userVerification: this.config.userVerification,
      rpID: this.config.rpID
    });

    return options;
  }

  /**
   * Verify authentication response
   * 
   * @param response Authentication response
   * @param expectedChallenge Expected challenge
   * @param authenticator Authenticator device
   * @returns True if authentication is valid
   */
  async verifyAuthentication(
    response: AuthenticationResponseJSON,
    expectedChallenge: string,
    authenticator: AuthenticatorDevice
  ): Promise<boolean> {
    try {
      const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.config.origin,
        expectedRPID: this.config.rpID,
        authenticator,
        requireUserVerification: this.config.userVerification === 'required'
      });

      if (verification.verified) {
        // Update the authenticator's counter
        authenticator.counter = verification.authenticationInfo.newCounter;
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to verify authentication:', error);
      throw error;
    }
  }

  /**
   * Check if WebAuthn is supported
   * 
   * @returns True if WebAuthn is supported
   */
  static isSupported(): boolean {
    return typeof window !== 'undefined' &&
           window.PublicKeyCredential !== undefined;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.authenticators.clear();
  }
} 