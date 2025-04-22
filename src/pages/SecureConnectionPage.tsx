import React, { useState, useEffect } from 'react';
import SecurityProfileSelector from '../components/SecurityProfileSelector';
import ConnectionMethodSelector from '../components/ConnectionMethodSelector';
import { SecurityProfile } from '../crypto/crypto-config';
import { ConnectionMethod } from '../key-exchange/connection-methods';
import { CryptoProfileManager } from '../crypto/crypto-config';
import { ExchangeSession } from '../key-exchange/exchange-session';
import { ConnectionMethodManager } from '../key-exchange/connection-methods';
import { ErrorHandler, ErrorInfo } from '../error/error-mapping';

const SecureConnectionPage: React.FC = () => {
  const [securityProfile, setSecurityProfile] = useState<SecurityProfile>(SecurityProfile.STANDARD);
  const [connectionMethod, setConnectionMethod] = useState<ConnectionMethod | null>(null);
  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<string>('');
  const [error, setError] = useState<ErrorInfo | null>(null);
  
  // Initialize managers
  const [managers] = useState(() => {
    const cryptoProfileManager = new CryptoProfileManager(securityProfile);
    const exchangeSession = new ExchangeSession(undefined, cryptoProfileManager);
    const connectionMethodManager = new ConnectionMethodManager(
      cryptoProfileManager,
      exchangeSession
    );
    
    return { cryptoProfileManager, exchangeSession, connectionMethodManager };
  });
  
  // Handle security profile change
  const handleProfileChange = (profile: SecurityProfile) => {
    setSecurityProfile(profile);
    managers.cryptoProfileManager.setSecurityProfile(profile);
  };
  
  // Handle connection method selection
  const handleMethodSelect = (method: ConnectionMethod) => {
    setConnectionMethod(method);
    setError(null);
  };
  
  // Toggle technical details
  useEffect(() => {
    const handleToggleDetails = () => {
      setShowDetails(!showDetails);
    };
    
    window.addEventListener('toggle-security-details', handleToggleDetails);
    
    return () => {
      window.removeEventListener('toggle-security-details', handleToggleDetails);
    };
  }, [showDetails]);
  
  // Handle connection initiation
  const handleConnect = async () => {
    if (!connectionMethod) {
      setError(ErrorHandler.mapError('ERR_UNKNOWN'));
      return;
    }
    
    setIsConnecting(true);
    setConnectionStatus('Initializing secure connection...');
    
    try {
      // This is a placeholder - in a real implementation, this would need a peer ID
      // for WebRTC and SDP methods
      const sessionKeys = await managers.connectionMethodManager.connect(connectionMethod);
      
      setConnectionStatus('Connection established successfully!');
      setTimeout(() => {
        // In a real app, this would navigate to a messaging screen
        alert('Connection established! Session ID: ' + sessionKeys.sessionId);
      }, 1500);
    } catch (error) {
      await ErrorHandler.handleError(error as Error, {
        onShowMessage: async (info) => {
          setError(info);
          setConnectionStatus('Connection failed.');
        }
      });
    } finally {
      setIsConnecting(false);
    }
  };
  
  return (
    <div className="secure-connection-page">
      <h2>Secure Messaging Setup</h2>
      
      <div className="setup-container">
        <div className="setup-section">
          <SecurityProfileSelector
            initialProfile={securityProfile}
            onChange={handleProfileChange}
            showDetails={showDetails}
          />
        </div>
        
        <div className="setup-section">
          <ConnectionMethodSelector
            onMethodSelect={handleMethodSelect}
          />
        </div>
        
        {error && (
          <div className={`error-message ${error.severity}`}>
            <p>{error.userMessage}</p>
            {error.details && <p className="error-details">{error.details}</p>}
          </div>
        )}
        
        <div className="connection-actions">
          <button 
            className="connect-button"
            onClick={handleConnect}
            disabled={!connectionMethod || isConnecting}
          >
            {isConnecting ? 'Connecting...' : 'Connect Securely'}
          </button>
          
          {connectionStatus && (
            <div className="connection-status">
              {connectionStatus}
            </div>
          )}
        </div>
      </div>
      
      <style jsx>{`
        .secure-connection-page {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
          max-width: 900px;
          margin: 0 auto;
          padding: 20px;
          color: #333;
        }
        
        h2 {
          font-size: 2rem;
          margin-bottom: 1.5rem;
          color: #333;
          text-align: center;
        }
        
        .setup-container {
          border: 1px solid #e1e4e8;
          border-radius: 10px;
          overflow: hidden;
          background: white;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
        }
        
        .setup-section {
          padding: 10px;
          border-bottom: 1px solid #e1e4e8;
        }
        
        .setup-section:last-child {
          border-bottom: none;
        }
        
        .error-message {
          margin: 20px;
          padding: 15px;
          border-radius: 5px;
          font-size: 0.9rem;
        }
        
        .error-message.error {
          background-color: #fdf2f2;
          color: #d63939;
          border: 1px solid #f8d7da;
        }
        
        .error-message.warning {
          background-color: #fff8e1;
          color: #856404;
          border: 1px solid #ffeeba;
        }
        
        .error-message.info {
          background-color: #e7f5ea;
          color: #155724;
          border: 1px solid #d4edda;
        }
        
        .error-message.critical {
          background-color: #dc3545;
          color: white;
          border: 1px solid #c82333;
        }
        
        .error-details {
          margin-top: 10px;
          font-size: 0.8rem;
          opacity: 0.8;
        }
        
        .connection-actions {
          padding: 20px;
          text-align: center;
        }
        
        .connect-button {
          background-color: #4a90e2;
          color: white;
          border: none;
          border-radius: 5px;
          padding: 12px 25px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }
        
        .connect-button:hover:not(:disabled) {
          background-color: #3a7bc8;
        }
        
        .connect-button:disabled {
          background-color: #a0a0a0;
          cursor: not-allowed;
        }
        
        .connection-status {
          margin-top: 15px;
          font-size: 0.9rem;
          color: #666;
        }
      `}</style>
    </div>
  );
};

export default SecureConnectionPage; 