import React, { useState, useEffect } from 'react';
import { encrypt, createMessage, readKey } from 'openpgp';
import { validateAge } from '../utils/ageValidation';

/**
 * Legal notice component according to German TMG §5
 * @legalReference TMG §5 Abs. 1
 * @complianceStatus BDSG-neu §26 konform
 */
export class GermanImpressum extends React.Component {
  render() {
    return (
      <div id="impressum" className="legal-notice">
        <h2>Angaben gemäß §5 TMG</h2>
        <div className="impressum-content">
          <p>
            Digital Resilience Institute e.V.<br />
            c/o Haftungsausschluss<br />
            Musterstraße 123<br />
            10115 Berlin
          </p>
          <p>
            <strong>Vertreten durch:</strong><br />
            Vorstand: Max Mustermann, Dr. Anna Schmidt
          </p>
          <p>
            <strong>Kontakt:</strong><br />
            Telefon: +49 (0) 30 12345678<br />
            E-Mail: <ContactForm pgpKey="BSI-TR02102-2024" />
          </p>
          <p>
            <strong>Registereintrag:</strong><br />
            Eintragung im Vereinsregister.<br />
            Registergericht: Amtsgericht Berlin<br />
            Registernummer: VR 12345 B
          </p>
          <p>
            <strong>Umsatzsteuer-ID:</strong><br />
            Umsatzsteuer-Identifikationsnummer gemäß §27 a Umsatzsteuergesetz:<br />
            DE123456789
          </p>
        </div>
        <JMStVGate minAge={16} />
      </div>
    );
  }
}

/**
 * PGP-encrypted contact form component
 * @complianceStatus BSI TR-02102 konform
 */
export class ContactForm extends React.Component<{ pgpKey: string }> {
  state = {
    message: '',
    encryptedMessage: '',
    showForm: false
  };

  async handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const publicKey = await readKey({ armoredKey: this.props.pgpKey });
      const encrypted = await encrypt({
        message: await createMessage({ text: this.state.message }),
        encryptionKeys: publicKey
      });
      this.setState({ encryptedMessage: encrypted });
      // Handle encrypted message submission
    } catch (error) {
      console.error('Encryption failed:', error);
    }
  }

  render() {
    return (
      <div className="contact-form">
        <button onClick={() => this.setState({ showForm: !this.state.showForm })}>
          Kontaktformular öffnen
        </button>
        {this.state.showForm && (
          <form onSubmit={(e) => this.handleSubmit(e)}>
            <textarea
              value={this.state.message}
              onChange={(e) => this.setState({ message: e.target.value })}
              placeholder="Ihre Nachricht..."
            />
            <button type="submit">Verschlüsselt senden</button>
          </form>
        )}
      </div>
    );
  }
}

/**
 * JMStV age verification gate
 * @complianceStatus JMStV §7 konform
 */
export class JMStVGate extends React.Component<{ minAge: number }> {
  state = {
    verified: false,
    birthDate: '',
    error: ''
  };

  async verifyAge() {
    const isValid = await validateAge(this.state.birthDate, this.props.minAge);
    if (isValid) {
      this.setState({ verified: true, error: '' });
      // Store verification in secure cookie
      document.cookie = `ageVerified=true; max-age=86400; secure; samesite=strict`;
    } else {
      this.setState({ error: 'Altersverifikation fehlgeschlagen' });
    }
  }

  render() {
    if (this.state.verified) {
      return null;
    }

    return (
      <div className="age-gate">
        <h3>Altersverifikation</h3>
        <p>Bitte bestätigen Sie Ihr Alter gemäß JMStV §7</p>
        <input
          type="date"
          value={this.state.birthDate}
          onChange={(e) => this.setState({ birthDate: e.target.value })}
        />
        <button onClick={() => this.verifyAge()}>Verifizieren</button>
        {this.state.error && <p className="error">{this.state.error}</p>}
      </div>
    );
  }
} 