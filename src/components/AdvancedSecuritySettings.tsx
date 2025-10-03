import React from 'react';
import { SecurityTier, SecurityOptions } from '../types/security';
import { securityConfig, securityFeatures } from '../config/security';
import '../styles/AdvancedSecuritySettings.css';

interface AdvancedSecuritySettingsProps {
  initialTier: SecurityTier;
  onTierChange: (tier: SecurityTier) => void;
  onOptionsChange: (options: SecurityOptions) => void;
}

const AdvancedSecuritySettings: React.FC<AdvancedSecuritySettingsProps> = ({
  initialTier,
  onTierChange,
  onOptionsChange
}) => {
  const [currentTier, setCurrentTier] = React.useState<SecurityTier>(initialTier);
  const [options, setOptions] = React.useState<SecurityOptions>(() => securityConfig[initialTier]);

  React.useEffect(() => {
    const newOptions = securityConfig[currentTier];
    setOptions(newOptions);
  }, [currentTier]);

  const handleTierChange = (tier: SecurityTier) => {
    setCurrentTier(tier);
    onTierChange(tier);
  };

  const handleOptionChange = (key: keyof SecurityOptions) => {
    const newOptions = {
      ...options,
      [key]: !options[key]
    };
    setOptions(newOptions);
    onOptionsChange(newOptions);
  };

  return (
    <div className="advanced-security-settings">
      <div className="tier-selection">
        <h4>Security Tier</h4>
        <div className="tier-buttons">
          <button
            className={`tier-button ${currentTier === 'essential' ? 'active' : ''}`}
            onClick={() => handleTierChange('essential')}
          >
            Essential
          </button>
          <button
            className={`tier-button ${currentTier === 'enhanced' ? 'active' : ''}`}
            onClick={() => handleTierChange('enhanced')}
          >
            Enhanced
          </button>
          <button
            className={`tier-button ${currentTier === 'maximum' ? 'active' : ''}`}
            onClick={() => handleTierChange('maximum')}
          >
            Maximum
          </button>
        </div>
      </div>

      <div className="options-section">
        <h4>Security Options</h4>
        <div className="options-grid">
          {Object.entries(securityFeatures).map(([key, feature]) => (
            <label key={key} className="option">
              <input
                type="checkbox"
                checked={options[key as keyof SecurityOptions]}
                onChange={() => handleOptionChange(key as keyof SecurityOptions)}
              />
              <div className="option-info">
                <span className="option-icon">{feature.icon}</span>
                <div className="option-text">
                  <span className="option-title">{feature.title}</span>
                  <span className="option-description">{feature.description}</span>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdvancedSecuritySettings; 