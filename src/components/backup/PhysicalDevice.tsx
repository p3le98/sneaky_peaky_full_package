import React from 'react';

interface PhysicalDeviceProps {
  /** Whether this backup method is selected */
  isSelected: boolean;
  /** Selection handler */
  onSelect: () => void;
}

/**
 * Physical device backup method component
 * BSI-recommended hardware security module approach
 */
export const PhysicalDevice: React.FC<PhysicalDeviceProps> = ({
  isSelected,
  onSelect
}) => {
  return (
    <div 
      className={`backup-method physical-device-method ${isSelected ? 'selected' : ''}`}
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
          <rect x="10" y="14" width="28" height="20" rx="2" stroke="currentColor" strokeWidth="2" />
          <rect x="14" y="18" width="20" height="6" rx="1" fill="currentColor" />
          <circle cx="18" cy="29" r="2" fill="currentColor" />
          <circle cx="24" cy="29" r="2" fill="currentColor" />
          <circle cx="30" cy="29" r="2" fill="currentColor" />
          <path d="M24 10V14" stroke="currentColor" strokeWidth="2" />
          <path d="M30 10V14" stroke="currentColor" strokeWidth="2" />
          <path d="M18 10V14" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>
      
      <h4>Hardware-Sicherheitsmodul</h4>
      
      <p>Speichern Sie Ihre Schlüssel auf einem dedizierten Sicherheitsgerät (FIDO2, HSM).</p>
      
      <ul className="method-features">
        <li>BSI-zertifizierte Geräte</li>
        <li>Manipulationsschutz</li>
        <li>Höchste Sicherheitsstufe</li>
      </ul>
      
      <div className="security-rating">
        <span className="security-stars">
          ★★★★★
          <span className="visually-hidden">5 von 5 Sicherheitssterne</span>
        </span>
      </div>
    </div>
  );
}; 