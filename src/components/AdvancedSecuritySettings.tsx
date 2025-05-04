import React, { useState, useEffect } from 'react';
import SecuritySettings from './SecuritySettings';
import { SecurityTier, SecurityOptions, securityConfig } from '../types/security';
import { getSecurityFeatures } from '../utils/security';

interface AdvancedSecuritySettingsProps {
  initialTier?: SecurityTier;
  onTierChange?: (tier: SecurityTier) => void;
  onOptionsChange?: (options: SecurityOptions) => void;
}

/**
 * Advanced security settings component that allows customization of security options
 * including the ability to disable encryption (with warning)
 */
const AdvancedSecuritySettings: React.FC<AdvancedSecuritySettingsProps> = ({
  initialTier = 'essential',
  onTierChange,
  onOptionsChange,
}) => {
  const [securityTier, setSecurityTier] = useState<SecurityTier>(initialTier);
  const [securityOptions, setSecurityOptions] = useState<SecurityOptions>({
    ...securityConfig[initialTier]
  });
  
  // Update options when tier changes
  useEffect(() => {
    setSecurityOptions({...securityConfig[securityTier]});
  }, [securityTier]);
  
  // Callback when user changes the security tier
  const handleTierChange = (tier: SecurityTier) => {
    setSecurityTier(tier);
    if (onTierChange) {
      onTierChange(tier);
    }
  };
  
  // Callback when user changes encryption setting
  const handleEncryptionChange = (enabled: boolean) => {
    const newOptions = {
      ...securityOptions,
      encryption: enabled
    };
    
    setSecurityOptions(newOptions);
    
    if (onOptionsChange) {
      onOptionsChange(newOptions);
    }
  };
  
  return (
    <div className="advanced-security-settings">
      <h2>Security Configuration</h2>
      
      <SecuritySettings 
        currentTier={securityTier}
        onChange={handleTierChange}
        showDescriptions={true}
        customOptions={{
          encryptionEnabled: securityOptions.encryption,
          onEncryptionChange: handleEncryptionChange
        }}
      />
      
      {!securityOptions.encryption && (
        <div className="security-warning-banner">
          <div className="warning-icon">⚠️</div>
          <div className="warning-text">
            <strong>Encryption is disabled!</strong> Your communications are not protected.
          </div>
        </div>
      )}
      
      <style jsx>{`
        .advanced-security-settings {
          width: 100%;
          max-width: 800px;
          margin: 0 auto;
        }
        
        h2 {
          margin-bottom: 20px;
          color: #333;
        }
        
        .security-warning-banner {
          background-color: #f44336;
          color: white;
          padding: 12px 16px;
          border-radius: 4px;
          margin-bottom: 24px;
          display: flex;
          align-items: center;
        }
        
        .warning-icon {
          font-size: 24px;
          margin-right: 12px;
        }
        
        .warning-text {
          font-size: 16px;
        }
      `}</style>
    </div>
  );
};

export default AdvancedSecuritySettings; 