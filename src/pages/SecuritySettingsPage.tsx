import React, { useState, useEffect } from 'react';
import AdvancedSecuritySettings from '../components/AdvancedSecuritySettings';
import { SecurityTier, SecurityOptions } from '../types/security';

/**
 * Security settings page component
 */
const SecuritySettingsPage: React.FC = () => {
  const [currentTier, setCurrentTier] = useState<SecurityTier>('essential');
  const [securityOptions, setSecurityOptions] = useState<SecurityOptions | null>(null);
  
  // Load user's current security settings on component mount
  useEffect(() => {
    // This would typically load from a user preferences store or API
    // For now, we'll just simulate loading from localStorage
    try {
      const savedTier = localStorage.getItem('securityTier') as SecurityTier | null;
      const savedOptions = localStorage.getItem('securityOptions');
      
      if (savedTier) {
        setCurrentTier(savedTier);
      }
      
      if (savedOptions) {
        setSecurityOptions(JSON.parse(savedOptions));
      }
    } catch (error) {
      console.error('Failed to load security settings:', error);
    }
  }, []);
  
  // Save security tier changes
  const handleTierChange = (tier: SecurityTier) => {
    setCurrentTier(tier);
    localStorage.setItem('securityTier', tier);
    
    // Additional logic to apply the security tier changes
    console.log(`Security tier changed to: ${tier}`);
  };
  
  // Save custom security options changes
  const handleOptionsChange = (options: SecurityOptions) => {
    setSecurityOptions(options);
    localStorage.setItem('securityOptions', JSON.stringify(options));
    
    // Additional logic to apply the security options
    console.log('Security options updated:', options);
    
    // Display a persistent warning if encryption is disabled
    if (!options.encryption) {
      console.warn('WARNING: Encryption has been disabled!');
    }
  };
  
  return (
    <div className="security-settings-page">
      <header className="page-header">
        <h1>Security Settings</h1>
        <p className="subtitle">Configure security options for your communications</p>
      </header>
      
      <section className="settings-container">
        <AdvancedSecuritySettings 
          initialTier={currentTier}
          onTierChange={handleTierChange}
          onOptionsChange={handleOptionsChange}
        />
      </section>
      
      <style jsx>{`
        .security-settings-page {
          padding: 30px;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .page-header {
          margin-bottom: 30px;
          text-align: center;
        }
        
        h1 {
          font-size: 28px;
          color: #333;
          margin-bottom: 10px;
        }
        
        .subtitle {
          font-size: 16px;
          color: #666;
          margin: 0;
        }
        
        .settings-container {
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          padding: 30px;
        }
      `}</style>
    </div>
  );
};

export default SecuritySettingsPage; 