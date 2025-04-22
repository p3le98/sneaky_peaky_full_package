import React from 'react';

/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
type SecurityTier = 'essential' | 'enhanced' | 'maximum';

interface SecuritySettingsProps {
  currentTier: SecurityTier;
  onChange: (tier: SecurityTier) => void;
  showDescriptions?: boolean;
}

/**
 * Reusable component for security tier selection
 */
const SecuritySettings: React.FC<SecuritySettingsProps> = ({
  currentTier,
  onChange,
  showDescriptions = true,
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value as SecurityTier);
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
          onChange={handleChange}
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
  },
  text: {
    margin: '0',
    lineHeight: '1.5',
  },
};

export default SecuritySettings; 