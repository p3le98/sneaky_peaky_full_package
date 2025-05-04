import React, { useEffect, useState } from 'react';
import EncryptionStatusBadge from './EncryptionStatusBadge';
import { SecurityOptions } from '../types/security';

interface AppHeaderProps {
  title?: string;
  logoSrc?: string;
}

/**
 * Application header component that displays the app title and encryption status
 */
const AppHeader: React.FC<AppHeaderProps> = ({
  title = 'Sneaky Peaky',
  logoSrc = '/logo.png'
}) => {
  const [encryptionEnabled, setEncryptionEnabled] = useState<boolean>(true);
  
  // Load encryption status from localStorage or API
  useEffect(() => {
    try {
      const savedOptions = localStorage.getItem('securityOptions');
      
      if (savedOptions) {
        const options = JSON.parse(savedOptions) as SecurityOptions;
        setEncryptionEnabled(options.encryption);
      }
    } catch (error) {
      console.error('Failed to load security settings:', error);
    }
    
    // Subscribe to security option changes
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'securityOptions' && event.newValue) {
        try {
          const options = JSON.parse(event.newValue) as SecurityOptions;
          setEncryptionEnabled(options.encryption);
        } catch (error) {
          console.error('Failed to parse security options:', error);
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);
  
  return (
    <header className="app-header">
      <div className="header-content">
        <div className="logo-container">
          <img src={logoSrc} alt="Logo" className="app-logo" />
          <h1 className="app-title">{title}</h1>
        </div>
        
        <div className="security-info">
          {!encryptionEnabled && (
            <EncryptionStatusBadge 
              isEncrypted={false} 
              size="normal"
              showIcon={true}
            />
          )}
        </div>
      </div>
      
      <style jsx>{`
        .app-header {
          background-color: #121212;
          color: white;
          padding: 12px 24px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
          position: sticky;
          top: 0;
          z-index: 1000;
        }
        
        .header-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .logo-container {
          display: flex;
          align-items: center;
        }
        
        .app-logo {
          height: 40px;
          margin-right: 12px;
        }
        
        .app-title {
          font-size: 20px;
          font-weight: 600;
          margin: 0;
        }
        
        .security-info {
          display: flex;
          align-items: center;
        }
      `}</style>
    </header>
  );
};

export default AppHeader; 