import React from 'react';

interface EncryptedQRProps {
  /** Whether this backup method is selected */
  isSelected: boolean;
  /** Selection handler */
  onSelect: () => void;
}

/**
 * Encrypted QR code backup method component
 * Uses BSI-compliant encryption for key storage in QR format
 */
export const EncryptedQR: React.FC<EncryptedQRProps> = ({
  isSelected,
  onSelect
}) => {
  return (
    <div 
      className={`backup-method qr-method ${isSelected ? 'selected' : ''}`}
      onClick={onSelect}
      role="button"
      aria-pressed={isSelected}
      tabIndex={0}
      onKeyPress={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="method-icon">
        <svg 
          width="48" 
          height="48" 
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <rect x="8" y="8" width="32" height="32" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <rect x="12" y="12" width="6" height="6" fill="currentColor" />
          <rect x="12" y="30" width="6" height="6" fill="currentColor" />
          <rect x="30" y="12" width="6" height="6" fill="currentColor" />
          <rect x="24" y="18" width="6" height="6" fill="currentColor" />
          <rect x="18" y="24" width="6" height="6" fill="currentColor" />
          <path d="M36 36L36 30L30 30" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>
      
      <h4>Verschlüsselter QR-Code</h4>
      
      <p>Sichern Sie Ihre Schlüssel als verschlüsselten QR-Code zum Ausdrucken oder Speichern.</p>
      
      <ul className="method-features">
        <li>AES-256 verschlüsselt</li>
        <li>Offline-Nutzung möglich</li>
        <li>Physische Aufbewahrung</li>
      </ul>
      
      <div className="security-rating">
        <span className="security-stars">
          ★★★★☆
          <span className="visually-hidden">4 von 5 Sicherheitssterne</span>
        </span>
      </div>
    </div>
  );
}; 