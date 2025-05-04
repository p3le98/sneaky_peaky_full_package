import React, { useState } from 'react';
import EncryptionWarningModal from './EncryptionWarningModal';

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

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>Security Settings</h3>
      </div>
      
      <div style={styles.selector}>
        <label htmlFor="security-tier" style={styles.label}>Security Tier:</label>
        <select 
          id="security-tier" 
          value={currentTier} 
          onChange={handleTierChange}
          style={styles.select}
        >
          <option value="essential">Essential - Basic protection</option>
          <option value="enhanced">Enhanced - Strong protection</option>
          <option value="maximum">Maximum - Highest security</option>
        </select>
      </div>
      
      {showDescriptions && (
        <div style={styles.description}>
          {currentTier === 'essential' && (
            <p style={styles.text}>
              <strong>Essential Security:</strong> Basic content encryption, minimal metadata protection, 
              and standard draft auto-saving.
            </p>
          )}
          {currentTier === 'enhanced' && (
            <p style={styles.text}>
              <strong>Enhanced Security:</strong> Strong encryption, comprehensive metadata protection, 
              controlled draft saving, and basic memory protection.
            </p>
          )}
          {currentTier === 'maximum' && (
            <p style={styles.text}>
              <strong>Maximum Security:</strong> Military-grade encryption, complete metadata scrubbing, 
              no draft saving, memory isolation, and screen capture protection.
            </p>
          )}
        </div>
      )}
      
      {customOptions && (
        <div style={styles.customOptions}>
          <div style={styles.optionRow}>
            <label htmlFor="encryption-toggle" style={styles.optionLabel}>
              Enable Encryption:
              {!customOptions.encryptionEnabled && (
                <span style={styles.unencryptedBadge}>Unencrypted</span>
              )}
            </label>
            <div style={styles.toggleContainer}>
              <input
                id="encryption-toggle"
                type="checkbox"
                checked={customOptions.encryptionEnabled}
                onChange={handleEncryptionToggle}
                style={styles.toggleInput}
              />
              <label 
                htmlFor="encryption-toggle" 
                style={Object.assign(
                  {}, 
                  styles.toggleLabel, 
                  customOptions.encryptionEnabled ? styles.toggleActive : {}
                )}
              >
                <span style={styles.toggleButton}></span>
              </label>
            </div>
          </div>
        </div>
      )}
      
      <EncryptionWarningModal
        open={showEncryptionWarning}
        onConfirm={confirmDisableEncryption}
        onCancel={cancelDisableEncryption}
      />
    </div>
  );
};

const styles = {
  container: {
    backgroundColor: '#f8f9fa',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '24px',
  },
  header: {
    marginBottom: '16px',
  },
  title: {
    margin: '0 0 10px 0',
    fontSize: '18px',
    fontWeight: 500,
  },
  selector: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: '16px',
  },
  label: {
    marginRight: '12px',
    fontWeight: 500,
  },
  select: {
    padding: '8px 12px',
    borderRadius: '4px',
    border: '1px solid #ccc',
    fontSize: '14px',
    flex: 1,
    maxWidth: '300px',
  },
  description: {
    backgroundColor: 'white',
    padding: '12px',
    borderRadius: '4px',
    borderLeft: '4px solid #2196F3',
    marginBottom: '16px',
  },
  text: {
    margin: '0',
    lineHeight: '1.5',
  },
  customOptions: {
    backgroundColor: 'white',
    padding: '12px',
    borderRadius: '4px',
    borderLeft: '4px solid #4CAF50',
  },
  optionRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '8px',
  },
  optionLabel: {
    display: 'flex',
    alignItems: 'center',
    fontWeight: 500,
  },
  toggleContainer: {
    position: 'relative' as const,
  },
  toggleInput: {
    height: '0',
    width: '0',
    visibility: 'hidden',
  },
  toggleLabel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer',
    width: '50px',
    height: '26px',
    backgroundColor: '#ccc',
    borderRadius: '100px',
    position: 'relative' as const,
    transition: 'background-color 0.2s',
  },
  toggleActive: {
    backgroundColor: '#4CAF50',
  },
  toggleButton: {
    position: 'absolute' as const,
    top: '3px',
    left: '3px',
    width: '20px',
    height: '20px',
    borderRadius: '45px',
    transition: '0.2s',
    background: 'white',
    boxShadow: '0 0 2px 0 rgba(10, 10, 10, 0.29)',
    transform: 'translateX(0)',
  },
  unencryptedBadge: {
    display: 'inline-block',
    backgroundColor: '#f44336',
    color: 'white',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '12px',
    marginLeft: '8px',
    fontWeight: 'bold' as const,
  },
};

export default SecuritySettings; 