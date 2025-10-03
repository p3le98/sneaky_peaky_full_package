import * as React from 'react';
import { SecurityTier, SecurityOptions } from '../types/security';
import AdvancedSecuritySettings from '../components/AdvancedSecuritySettings';
import TorCircuitManager from '../components/TorCircuitManager';
import '../styles/SecuritySettingsPage.css';

/**
 * Security settings page component
 */
const SecuritySettingsPage: React.FC = () => {
  const [currentTier, setCurrentTier] = React.useState<SecurityTier>('essential');
  const [securityOptions, setSecurityOptions] = React.useState<SecurityOptions>({
    encryption: true,
    metadata: true,
    fingerprint: false,
    tor: false,
    bridges: false,
    stealthMode: false
  });

  const handleTierChange = (tier: SecurityTier) => {
    setCurrentTier(tier);
  };

  const handleOptionsChange = (options: SecurityOptions) => {
    setSecurityOptions(options);
  };

  return (
    <div className="security-settings-page">
      <header className="page-header">
        <h1>Security Settings</h1>
        <p className="page-description">
          Configure your security preferences and manage Tor circuits
        </p>
      </header>

      <div className="settings-grid">
        <section className="security-tier-section">
          <h2>Security Tier</h2>
          <AdvancedSecuritySettings
            initialTier={currentTier}
            onTierChange={handleTierChange}
            onOptionsChange={handleOptionsChange}
          />
        </section>

        {securityOptions.tor && (
          <section className="tor-section">
            <h2>Tor Network</h2>
            <TorCircuitManager />
          </section>
        )}
      </div>
    </div>
  );
};

export default SecuritySettingsPage; 