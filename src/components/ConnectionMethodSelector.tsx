import React, { useState } from 'react';
import { ConnectionMethod } from '../key-exchange/connection-methods';

interface ConnectionMethodSelectorProps {
  onMethodSelect: (method: ConnectionMethod) => void;
}

/**
 * Component for selecting the connection method for key exchange
 * Offers three options: QR Code, WebRTC, and SDP
 */
const ConnectionMethodSelector: React.FC<ConnectionMethodSelectorProps> = ({ 
  onMethodSelect 
}) => {
  const [selectedMethod, setSelectedMethod] = useState<ConnectionMethod | null>(null);

  const handleMethodSelect = (method: ConnectionMethod) => {
    setSelectedMethod(method);
    onMethodSelect(method);
  };

  return (
    <div className="connection-method-selector">
      <h3>Connection Method</h3>
      <p>Choose how you want to connect with another user:</p>

      <div className="methods-grid">
        {/* QR Code option */}
        <div 
          className={`method-card ${selectedMethod === ConnectionMethod.QR_CODE ? 'selected' : ''}`}
          onClick={() => handleMethodSelect(ConnectionMethod.QR_CODE)}
        >
          <div className="method-icon">📱</div>
          <h4>QR Code</h4>
          <p>Scan a QR code to connect securely with someone in person.</p>
          <div className="method-details">
            <span className="security-badge high">High Security</span>
            <span className="usability-badge">Requires Camera</span>
          </div>
        </div>

        {/* WebRTC option */}
        <div 
          className={`method-card ${selectedMethod === ConnectionMethod.WEBRTC ? 'selected' : ''}`}
          onClick={() => handleMethodSelect(ConnectionMethod.WEBRTC)}
        >
          <div className="method-icon">🔗</div>
          <h4>Direct Connection</h4>
          <p>Connect directly with another user using peer-to-peer technology.</p>
          <div className="method-details">
            <span className="security-badge medium">Medium Security</span>
            <span className="usability-badge">Easiest</span>
          </div>
        </div>

        {/* SDP option */}
        <div 
          className={`method-card ${selectedMethod === ConnectionMethod.SDP ? 'selected' : ''}`}
          onClick={() => handleMethodSelect(ConnectionMethod.SDP)}
        >
          <div className="method-icon">📝</div>
          <h4>Manual Exchange</h4>
          <p>Exchange connection codes through another secure channel.</p>
          <div className="method-details">
            <span className="security-badge high">High Security</span>
            <span className="usability-badge">Advanced</span>
          </div>
        </div>
      </div>

      {selectedMethod && (
        <div className="selected-method-info">
          <h4>
            {selectedMethod === ConnectionMethod.QR_CODE && 'QR Code Connection'}
            {selectedMethod === ConnectionMethod.WEBRTC && 'Direct Connection'}
            {selectedMethod === ConnectionMethod.SDP && 'Manual Exchange'}
          </h4>
          {selectedMethod === ConnectionMethod.QR_CODE && (
            <div className="method-instructions">
              <p>To connect with QR code:</p>
              <ol>
                <li>One person generates a QR code</li>
                <li>The other person scans it with their camera</li>
                <li>Both devices will connect securely</li>
              </ol>
              <p className="security-note">
                <strong>Security note:</strong> QR codes should only be shared with someone you trust, 
                in person, to avoid potential interception.
              </p>
            </div>
          )}
          {selectedMethod === ConnectionMethod.WEBRTC && (
            <div className="method-instructions">
              <p>To use direct connection:</p>
              <ol>
                <li>Share your connection ID with the other person</li>
                <li>Enter their connection ID in the field below</li>
                <li>Click connect to establish a secure channel</li>
              </ol>
              <p className="security-note">
                <strong>Security note:</strong> Direct connections are convenient but might be
                blocked by some firewalls or networks.
              </p>
            </div>
          )}
          {selectedMethod === ConnectionMethod.SDP && (
            <div className="method-instructions">
              <p>To use manual exchange:</p>
              <ol>
                <li>Generate your connection code</li>
                <li>Share it through a secure channel (e.g., encrypted messaging)</li>
                <li>Ask the other person to share their code</li>
                <li>Enter their code to establish connection</li>
              </ol>
              <p className="security-note">
                <strong>Security note:</strong> Manual exchange is more secure but requires 
                more steps. Only share codes through secure channels.
              </p>
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        .connection-method-selector {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
          color: #333;
        }

        h3 {
          font-size: 1.5rem;
          margin-bottom: 0.5rem;
        }

        .methods-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 20px;
          margin: 20px 0;
        }

        .method-card {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          flex-direction: column;
          height: 100%;
        }

        .method-card:hover {
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        }

        .method-card.selected {
          border-color: #4a90e2;
          box-shadow: 0 0 0 1px #4a90e2;
        }

        .method-icon {
          font-size: 2rem;
          margin-bottom: 10px;
          text-align: center;
        }

        .method-card h4 {
          font-size: 1.2rem;
          margin: 0 0 10px 0;
          color: #333;
        }

        .method-card p {
          font-size: 0.9rem;
          color: #666;
          flex-grow: 1;
        }

        .method-details {
          display: flex;
          justify-content: space-between;
          margin-top: 15px;
        }

        .security-badge, .usability-badge {
          font-size: 0.75rem;
          border-radius: 12px;
          padding: 3px 8px;
        }

        .security-badge.high {
          background-color: #e7f5ea;
          color: #28a745;
        }

        .security-badge.medium {
          background-color: #fff8e1;
          color: #ffc107;
        }

        .usability-badge {
          background-color: #eee;
          color: #666;
        }

        .selected-method-info {
          margin-top: 30px;
          padding: 20px;
          background-color: #f9f9f9;
          border-radius: 8px;
        }

        .selected-method-info h4 {
          margin-top: 0;
          font-size: 1.2rem;
          color: #333;
        }

        .method-instructions {
          font-size: 0.9rem;
        }

        .method-instructions ol {
          padding-left: 20px;
        }

        .method-instructions li {
          margin-bottom: 5px;
        }

        .security-note {
          margin-top: 15px;
          padding: 10px;
          background-color: #e7f5ea;
          border-radius: 4px;
          font-size: 0.85rem;
        }
      `}</style>
    </div>
  );
};

export default ConnectionMethodSelector; 