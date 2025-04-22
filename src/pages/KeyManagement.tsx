import React from 'react';
import { KeyWizard } from '../components/KeyWizard';
import '../components/styles/KeyWizard.css';

/**
 * Key Management Page
 * Demonstrates the BSI-compliant key management UI
 */
const KeyManagementPage: React.FC = () => {
  return (
    <div className="key-management-page">
      <header className="page-header">
        <h1>Schlüsselverwaltung</h1>
        <p className="subtitle">Einrichtung Ihrer kryptografischen Schlüssel nach BSI-Richtlinien</p>
      </header>

      <main>
        <section className="intro-section">
          <h2>Sichere Schlüsselverwaltung</h2>
          <p>
            Die Sicherheit Ihrer kryptografischen Schlüssel ist entscheidend für den Schutz Ihrer Daten.
            Dieser Assistent führt Sie durch den Prozess der Einrichtung einer BSI-konformen Schlüsselverwaltung.
          </p>
          <div className="bsi-info">
            <strong>BSI TR-02102</strong>: Diese Richtlinie des Bundesamts für Sicherheit in der Informationstechnik
            definiert Anforderungen an kryptografische Verfahren und Schlüsselverwaltung.
          </div>
        </section>

        <section className="wizard-section">
          <KeyWizard onComplete={() => console.log('Key wizard completed')} />
        </section>
      </main>

      <footer className="page-footer">
        <p>
          <small>
            Alle Verfahren entsprechen den Vorgaben des BSI gemäß TR-02102 und TR-03111.
            Datenspeicherung erfolgt gemäß TMG §13.
          </small>
        </p>
      </footer>
    </div>
  );
};

export default KeyManagementPage; 