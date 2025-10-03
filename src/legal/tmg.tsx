import React from 'react';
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
            E-Mail: <a href="mailto:contact@example.com">contact@example.com</a>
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