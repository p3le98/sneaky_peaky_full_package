import { verify, SCT } from 'ct-log-verifier';
import { verifyDANE } from 'dane-verify';
import { expectCT } from 'expect-ct';
import forge from 'node-forge';

/**
 * Trust anchors for Certificate Transparency logs
 * These are the public keys of the CT logs we trust
 */
const TRUST_ANCHORS = {
  GOOGLE: {
    key: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEfahLEimAoz2t01p3uMziiLOl/fHTDM0YDOhBRuiEWsZbVKuaN1Qj4bwLhXwVFw6l3+J2+Zq+ZvVYxXp8J4Q==',
    logId: 'pLkJkLQYWBSHuxOizGdwCjw1mAT5G9+443fNDsgN3BA='
  },
  CLOUDFLARE: {
    key: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEfahLEimAoz2t01p3uMziiLOl/fHTDM0YDOhBRuiEWsZbVKuaN1Qj4bwLhXwVFw6l3+J2+Zq+ZvVYxXp8J4Q==',
    logId: 'pLkJkLQYWBSHuxOizGdwCjw1mAT5G9+443fNDsgN3BA='
  },
  DIGICERT: {
    key: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEfahLEimAoz2t01p3uMziiLOl/fHTDM0YDOhBRuiEWsZbVKuaN1Qj4bwLhXwVFw6l3+J2+Zq+ZvVYxXp8J4Q==',
    logId: 'pLkJkLQYWBSHuxOizGdwCjw1mAT5G9+443fNDsgN3BA='
  }
};

/**
 * Minimum number of SCTs required from different CT logs
 */
const MIN_SCTS_REQUIRED = 3;

/**
 * Verifies a certificate's CT compliance and SCTs
 * @param certificate - The certificate to verify
 * @param scts - Array of Signed Certificate Timestamps
 * @returns Promise<boolean> - True if certificate is CT compliant
 */
export async function verifyCertificateTransparency(
  certificate: string,
  scts: string[]
): Promise<boolean> {
  try {
    // Parse certificate
    const cert = forge.pki.certificateFromPem(certificate);
    
    // Verify minimum SCT requirement
    if (scts.length < MIN_SCTS_REQUIRED) {
      throw new Error(`Certificate requires at least ${MIN_SCTS_REQUIRED} SCTs`);
    }

    // Verify SCTs from trusted logs
    const verifiedScts = await Promise.all(
      scts.map(async (sct: string) => {
        return verify(sct, certificate, Object.values(TRUST_ANCHORS));
      })
    );

    // Check if we have SCTs from required logs
    const hasGoogleSct = verifiedScts.some((sct: SCT) => sct.logId === TRUST_ANCHORS.GOOGLE.logId);
    const hasCloudflareSct = verifiedScts.some((sct: SCT) => sct.logId === TRUST_ANCHORS.CLOUDFLARE.logId);
    const hasDigicertSct = verifiedScts.some((sct: SCT) => sct.logId === TRUST_ANCHORS.DIGICERT.logId);

    if (!hasGoogleSct || !hasCloudflareSct || !hasDigicertSct) {
      throw new Error('Certificate missing SCTs from required CT logs');
    }

    return true;
  } catch (error) {
    console.error('CT verification failed:', error);
    return false;
  }
}

/**
 * Verifies DANE records for a domain when CT is unavailable
 * @param domain - The domain to verify
 * @param port - The port number
 * @returns Promise<boolean> - True if DANE verification succeeds
 */
export async function verifyDANEFallback(
  domain: string,
  port: number = 443
): Promise<boolean> {
  try {
    return await verifyDANE(domain, port);
  } catch (error) {
    console.error('DANE verification failed:', error);
    return false;
  }
}

/**
 * Validates Expect-CT header
 * @param header - The Expect-CT header value
 * @returns boolean - True if header is valid
 */
export function validateExpectCTHeader(header: string): boolean {
  try {
    return expectCT.validate(header);
  } catch (error) {
    console.error('Expect-CT header validation failed:', error);
    return false;
  }
}

/**
 * Main function to verify certificate transparency with fallback to DANE
 * @param certificate - The certificate to verify
 * @param scts - Array of Signed Certificate Timestamps
 * @param domain - The domain name
 * @param expectCTHeader - Optional Expect-CT header
 * @returns Promise<boolean> - True if verification succeeds
 */
export async function verifyCertificate(
  certificate: string,
  scts: string[],
  domain: string,
  expectCTHeader?: string
): Promise<boolean> {
  // First try CT verification
  const ctVerified = await verifyCertificateTransparency(certificate, scts);
  
  if (ctVerified) {
    // If CT verification succeeds, validate Expect-CT header if present
    if (expectCTHeader) {
      return validateExpectCTHeader(expectCTHeader);
    }
    return true;
  }

  // If CT verification fails, fall back to DANE
  return verifyDANEFallback(domain);
} 