import React, { useState, useEffect } from 'react';
import { encrypt, decrypt, createMessage } from 'openpgp';
import { Dialog } from '@mui/material';

interface CookieConfig {
  name: string;
  purpose: string;
  bsiCompliant: boolean;
}

interface ConsentState {
  necessaryAccepted: boolean;
  timestamp: number;
  signature: string;
}

// Add these type definitions to handle OpenPGP's return types
type WebStream = {
  getReader: () => {
    read: () => Promise<{ done: boolean; value: Uint8Array | undefined }>;
  };
};

type MessageData = string | WebStream;

export class GermanConsentManager extends React.Component {
  private readonly requiredCookies: CookieConfig[] = [
    {
      name: 'session',
      purpose: 'Aufrechterhaltung der Funktionalität gemäß TTDSG §25 Abs. 2',
      bsiCompliant: true
    }
  ];

  private readonly storageKey = 'ttdsg_consent';
  private readonly encryptionKey = process.env.CONSENT_ENCRYPTION_KEY || 'default-key';

  state = {
    showBanner: false,
    consentState: null as ConsentState | null
  };

  constructor(props: any) {
    super(props);
    this.checkConsent();
  }

  private async checkConsent() {
    const storedConsent = localStorage.getItem(this.storageKey);
    if (!storedConsent) {
      this.setState({ showBanner: true });
      return;
    }

    try {
      const decrypted = await this.decryptConsent(storedConsent);
      this.setState({ consentState: decrypted, showBanner: false });
    } catch (error) {
      console.error('Failed to decrypt consent:', error);
      this.setState({ showBanner: true });
    }
  }

  private async encryptConsent(consent: ConsentState): Promise<string> {
    const encrypted = await encrypt({
      message: await createMessage({ text: JSON.stringify(consent) }),
      passwords: [this.encryptionKey]
    });
    
    return this.streamToString(encrypted);
  }

  private async decryptConsent(encrypted: string): Promise<ConsentState> {
    const decrypted = await decrypt({
      message: await createMessage({ text: encrypted }),
      passwords: [this.encryptionKey]
    });
    
    const decryptedText = await this.streamToString(decrypted.data as MessageData);
    return JSON.parse(decryptedText);
  }

  private async streamToString(data: MessageData): Promise<string> {
    if (typeof data === 'string') {
      return data;
    }
    
    // Handle WebStream by converting it to string
    const chunks: string[] = [];
    const reader = data.getReader();
    let done = false;
    
    while (!done) {
      const result = await reader.read();
      done = result.done;
      if (result.value) {
        chunks.push(new TextDecoder().decode(result.value));
      }
    }
    
    return chunks.join('');
  }

  private async acceptNecessary() {
    const consentState: ConsentState = {
      necessaryAccepted: true,
      timestamp: Date.now(),
      signature: await this.generateSignature()
    };

    try {
      const encrypted = await this.encryptConsent(consentState);
      localStorage.setItem(this.storageKey, encrypted);
      this.setState({ consentState, showBanner: false });
    } catch (error) {
      console.error('Failed to store consent:', error);
    }
  }

  private async generateSignature(): Promise<string> {
    // Implement BSI TR-02102-1 compliant signature generation
    return 'signature-placeholder';
  }

  private rejectAll() {
    // Clear any existing consent
    localStorage.removeItem(this.storageKey);
    this.setState({ consentState: null, showBanner: false });
  }

  render() {
    if (!this.state.showBanner) {
      return null;
    }

    return (
      <Dialog open={true} onClose={() => this.rejectAll()}>
        <div className="consent-dialog">
          <h2>Cookie-Einstellungen</h2>
          <p>
            Wir verwenden nur technisch notwendige Cookies gemäß §25 TTDSG.
            Diese sind für die grundlegende Funktionalität der Website erforderlich.
          </p>
          <div className="cookie-list">
            {this.requiredCookies.map(cookie => (
              <div key={cookie.name} className="cookie-item">
                <strong>{cookie.name}</strong>
                <p>{cookie.purpose}</p>
                {cookie.bsiCompliant && (
                  <span className="bsi-badge">BSI TR-02102-1 konform</span>
                )}
              </div>
            ))}
          </div>
          <div className="consent-actions">
            <button 
              onClick={() => this.acceptNecessary()}
              className="accept-button"
            >
              Nur notwendige Cookies akzeptieren
            </button>
            <button 
              onClick={() => this.rejectAll()}
              className="reject-button"
            >
              Alle Cookies ablehnen
            </button>
          </div>
        </div>
      </Dialog>
    );
  }
} 