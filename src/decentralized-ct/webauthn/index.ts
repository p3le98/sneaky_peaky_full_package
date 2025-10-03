import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  AuthenticatorDevice,
  RegistrationResponseJSON
} from '@simplewebauthn/typescript-types';

/**
 * WebAuthnService class handles hardware-backed attestation using WebAuthn
 * for secure key management and authentication.
 */
export class WebAuthnService {
  private rpName: string;
  private rpID: string;
  private origin: string;
  private challengeTimeout = 60000;

  constructor(rpName: string, rpID: string, origin: string) {
    this.rpName = rpName;
    this.rpID = rpID;
    this.origin = origin;
  }

  /**
   * Generate registration options for a new authenticator
   * @param userId - User identifier
   * @param username - User's display name
   * @returns Registration options
   */
  async generateRegistration(userId: string, username: string) {
    return await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpID,
      userID: userId,
      userName: username,
      timeout: this.challengeTimeout,
      attestationType: 'direct',
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        requireResidentKey: true,
        userVerification: 'required'
      }
    });
  }

  /**
   * Verify a registration response
   * @param response - Registration response from the authenticator
   * @param expectedChallenge - Expected challenge string
   * @returns Verification result and authenticator data
   */
  async verifyRegistration(
    response: RegistrationResponseJSON,
    expectedChallenge: string
  ) {
    return await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
      requireUserVerification: true
    });
  }

  /**
   * Generate authentication options for an existing authenticator
   * @param devices - List of registered authenticator devices
   * @returns Authentication options
   */
  async generateAuthentication(devices: AuthenticatorDevice[]) {
    return await generateAuthenticationOptions({
      timeout: this.challengeTimeout,
      allowCredentials: devices.map(device => ({
        id: device.credentialID,
        type: 'public-key',
        transports: device.transports
      })),
      userVerification: 'required',
      rpID: this.rpID
    });
  }

  /**
   * Verify an authentication response
   * @param response - Authentication response from the authenticator
   * @param expectedChallenge - Expected challenge string
   * @param device - Registered authenticator device
   * @returns Verification result
   */
  async verifyAuthentication(
    response: AuthenticationResponseJSON,
    expectedChallenge: string,
    device: AuthenticatorDevice
  ) {
    return await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
      authenticator: device,
      requireUserVerification: true
    });
  }
} 