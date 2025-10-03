import React, { useState } from 'react';
import EncryptionWarningModal from './EncryptionWarningModal';
import Tooltip from './Tooltip';

/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
type SecurityTier = 'essential' | 'enhanced' | 'maximum';

interface SecuritySettingsProps {
  currentTier: SecurityTier;
  onChange: (tier: SecurityTier) => void;
  showDescriptions?: boolean;
  customOptions?: {
    encryptionEnabled: boolean;
    onEncryptionChange: (enabled: boolean) => void;
  };
}

/**
 * Reusable component for security tier selection
 */
const SecuritySettings: React.FC<SecuritySettingsProps> = ({
  currentTier,
  onChange,
  showDescriptions = true,
  customOptions,
}) => {
  const [showEncryptionWarning, setShowEncryptionWarning] = useState<boolean>(false);
  const [showFeatureDetails, setShowFeatureDetails] = useState<boolean>(false);
  
  const handleTierChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value as SecurityTier);
  };
  
  const handleEncryptionToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.checked;
    
    if (newValue === false) {
      // Show warning when disabling encryption
      setShowEncryptionWarning(true);
    } else {
      // Enable encryption immediately without warning
      customOptions?.onEncryptionChange(true);
    }
  };
  
  const confirmDisableEncryption = () => {
    customOptions?.onEncryptionChange(false);
    setShowEncryptionWarning(false);
  };
  
  const cancelDisableEncryption = () => {
    setShowEncryptionWarning(false);
  };

  const getTierFeatures = (tier: SecurityTier) => {
    switch (tier) {
      case 'essential':
        return [
          'Basic encryption',
          'Key management',
          'Self-destructing messages',
          'Autocrypt integration'
        ];
      case 'enhanced':
        return [
          'All Essential features',
          'ChaCha20 encryption',
          'X25519 key exchange',
          'Metadata protection',
          'Dummy traffic generation'
        ];
      case 'maximum':
        return [
          'All Enhanced features',
          'Tor network integration',
          'Circuit management',
          'Advanced cryptography',
          'Traffic analysis protection'
        ];
    }
  };

  return (
    <div className="security-settings">
      <div className="settings-header">
        <h3>Security Settings</h3>
        <button 
          className="help-button"
          onClick={() => setShowFeatureDetails(!showFeatureDetails)}
          aria-label="Toggle feature details"
        >
          {showFeatureDetails ? 'Hide Details' : 'Show Details'}
        </button>
      </div>
      
      <div className="tier-selector">
        <label htmlFor="security-tier">
          Security Tier:
          <Tooltip content="Choose the level of security that best fits your needs. Higher tiers offer more protection but may impact performance.">
            <span className="help-icon">?</span>
          </Tooltip>
        </label>
        <select 
          id="security-tier" 
          value={currentTier} 
          onChange={handleTierChange}
          className="tier-select"
        >
          <option value="essential">Essential - Basic protection</option>
          <option value="enhanced">Enhanced - Strong protection</option>
          <option value="maximum">Maximum - Highest security</option>
        </select>
      </div>
      
      {showDescriptions && (
        <div className="tier-description">
          {currentTier === 'essential' && (
            <div className="description-content">
              <h4>Essential Security</h4>
              <p>Basic content encryption, minimal metadata protection, and standard draft auto-saving.</p>
              {showFeatureDetails && (
                <ul className="feature-list">
                  {getTierFeatures('essential').map((feature, index) => (
                    <li key={index}>
                      <span className="feature-icon">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {currentTier === 'enhanced' && (
            <div className="description-content">
              <h4>Enhanced Security</h4>
              <p>Strong encryption, comprehensive metadata protection, controlled draft saving, and basic memory protection.</p>
              {showFeatureDetails && (
                <ul className="feature-list">
                  {getTierFeatures('enhanced').map((feature, index) => (
                    <li key={index}>
                      <span className="feature-icon">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {currentTier === 'maximum' && (
            <div className="description-content">
              <h4>Maximum Security</h4>
              <p>Military-grade encryption, complete metadata scrubbing, no draft saving, memory isolation, and screen capture protection.</p>
              {showFeatureDetails && (
                <ul className="feature-list">
                  {getTierFeatures('maximum').map((feature, index) => (
                    <li key={index}>
                      <span className="feature-icon">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      
      {customOptions && (
        <div className="encryption-toggle">
          <label>
            <input
              type="checkbox"
              checked={customOptions.encryptionEnabled}
              onChange={handleEncryptionToggle}
            />
            Enable Encryption
            <Tooltip content="End-to-end encryption ensures your messages can only be read by intended recipients.">
              <span className="help-icon">?</span>
            </Tooltip>
          </label>
        </div>
      )}
      
      {showEncryptionWarning && (
        <EncryptionWarningModal
          onConfirm={confirmDisableEncryption}
          onCancel={cancelDisableEncryption}
        />
      )}
    </div>
  );
};

export default SecuritySettings; 