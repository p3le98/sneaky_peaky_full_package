import React, { useState, useEffect } from 'react';
import { SecurityProfile, SECURITY_PROFILES } from '../crypto/crypto-config';

interface SecurityProfileSelectorProps {
  initialProfile?: SecurityProfile;
  onChange: (profile: SecurityProfile) => void;
  showDetails?: boolean;
}

/**
 * Component for selecting security profiles
 * Implements a tiered approach for different security levels
 */
const SecurityProfileSelector: React.FC<SecurityProfileSelectorProps> = ({
  initialProfile = SecurityProfile.STANDARD,
  onChange,
  showDetails = false
}) => {
  const [selectedProfile, setSelectedProfile] = useState<SecurityProfile>(initialProfile);

  useEffect(() => {
    onChange(selectedProfile);
  }, [selectedProfile, onChange]);

  const handleProfileChange = (profile: SecurityProfile) => {
    setSelectedProfile(profile);
  };

  // Get human-readable descriptions for profiles
  const getProfileDescription = (profile: SecurityProfile): string => {
    switch (profile) {
      case SecurityProfile.STANDARD:
        return 'Good balance of security and performance. Recommended for most users.';
      case SecurityProfile.ENHANCED:
        return 'Higher security with some performance impact. Recommended for sensitive communications.';
      case SecurityProfile.PARANOID:
        return 'Maximum security that may impact performance. Recommended for highly sensitive communications.';
      default:
        return '';
    }
  };

  // Get more detailed information about the profile
  const getProfileDetails = (profile: SecurityProfile): React.ReactNode => {
    if (!showDetails) return null;

    const profileConfig = SECURITY_PROFILES[profile];
    return (
      <div className="security-profile-details">
        <h4>Technical Details</h4>
        <ul>
          <li>
            <strong>Key Exchange:</strong> {profileConfig.keyExchange}
          </li>
          <li>
            <strong>Encryption:</strong> {profileConfig.encryption}
          </li>
          <li>
            <strong>Signature:</strong> {profileConfig.signature}
          </li>
          <li>
            <strong>Hash:</strong> {profileConfig.hash}
          </li>
          <li>
            <strong>Session Key Lifetime:</strong>{' '}
            {profileConfig.sessionKeyLifetime / (60 * 60 * 1000)} hours
          </li>
        </ul>
      </div>
    );
  };

  return (
    <div className="security-profile-selector">
      <h3>Security Level</h3>
      <p>Choose your preferred security level:</p>

      <div className="profiles">
        {/* Standard profile */}
        <div className={`profile-card ${selectedProfile === SecurityProfile.STANDARD ? 'selected' : ''}`}>
          <div className="profile-header" onClick={() => handleProfileChange(SecurityProfile.STANDARD)}>
            <div className="profile-radio">
              <input
                type="radio"
                id="standard"
                name="security-profile"
                checked={selectedProfile === SecurityProfile.STANDARD}
                onChange={() => handleProfileChange(SecurityProfile.STANDARD)}
              />
              <label htmlFor="standard">Standard</label>
            </div>
            <div className="profile-icon">🔒</div>
          </div>
          <div className="profile-description">
            <p>{getProfileDescription(SecurityProfile.STANDARD)}</p>
            {selectedProfile === SecurityProfile.STANDARD && getProfileDetails(SecurityProfile.STANDARD)}
          </div>
        </div>

        {/* Enhanced profile */}
        <div className={`profile-card ${selectedProfile === SecurityProfile.ENHANCED ? 'selected' : ''}`}>
          <div className="profile-header" onClick={() => handleProfileChange(SecurityProfile.ENHANCED)}>
            <div className="profile-radio">
              <input
                type="radio"
                id="enhanced"
                name="security-profile"
                checked={selectedProfile === SecurityProfile.ENHANCED}
                onChange={() => handleProfileChange(SecurityProfile.ENHANCED)}
              />
              <label htmlFor="enhanced">Enhanced</label>
            </div>
            <div className="profile-icon">🔐</div>
          </div>
          <div className="profile-description">
            <p>{getProfileDescription(SecurityProfile.ENHANCED)}</p>
            {selectedProfile === SecurityProfile.ENHANCED && getProfileDetails(SecurityProfile.ENHANCED)}
          </div>
        </div>

        {/* Paranoid profile */}
        <div className={`profile-card ${selectedProfile === SecurityProfile.PARANOID ? 'selected' : ''}`}>
          <div className="profile-header" onClick={() => handleProfileChange(SecurityProfile.PARANOID)}>
            <div className="profile-radio">
              <input
                type="radio"
                id="paranoid"
                name="security-profile"
                checked={selectedProfile === SecurityProfile.PARANOID}
                onChange={() => handleProfileChange(SecurityProfile.PARANOID)}
              />
              <label htmlFor="paranoid">Maximum</label>
            </div>
            <div className="profile-icon">🛡️</div>
          </div>
          <div className="profile-description">
            <p>{getProfileDescription(SecurityProfile.PARANOID)}</p>
            {selectedProfile === SecurityProfile.PARANOID && getProfileDetails(SecurityProfile.PARANOID)}
          </div>
        </div>
      </div>

      <div className="profile-toggle">
        <button 
          className="toggle-details-button"
          onClick={() => window.dispatchEvent(new CustomEvent('toggle-security-details'))}
        >
          {showDetails ? 'Hide Technical Details' : 'Show Technical Details'}
        </button>
      </div>

      <style jsx>{`
        .security-profile-selector {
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

        .profiles {
          display: flex;
          flex-direction: column;
          gap: 15px;
          margin: 20px 0;
        }

        .profile-card {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 15px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .profile-card:hover {
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        }

        .profile-card.selected {
          border-color: #4a90e2;
          box-shadow: 0 0 0 1px #4a90e2;
        }

        .profile-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .profile-radio {
          display: flex;
          align-items: center;
        }

        .profile-radio input[type="radio"] {
          margin-right: 10px;
        }

        .profile-radio label {
          font-weight: bold;
          font-size: 1.1rem;
        }

        .profile-icon {
          font-size: 1.5rem;
        }

        .profile-description {
          margin-top: 10px;
          font-size: 0.9rem;
          color: #666;
        }

        .security-profile-details {
          margin-top: 15px;
          padding-top: 15px;
          border-top: 1px dashed #ddd;
        }

        .security-profile-details h4 {
          font-size: 1rem;
          margin-bottom: 10px;
        }

        .security-profile-details ul {
          list-style-type: none;
          padding: 0;
        }

        .security-profile-details li {
          margin-bottom: 5px;
          font-size: 0.85rem;
        }

        .toggle-details-button {
          background-color: transparent;
          border: 1px solid #ddd;
          border-radius: 4px;
          padding: 8px 12px;
          font-size: 0.85rem;
          cursor: pointer;
          color: #4a90e2;
        }

        .toggle-details-button:hover {
          background-color: #f0f7ff;
        }
      `}</style>
    </div>
  );
};

export default SecurityProfileSelector; 