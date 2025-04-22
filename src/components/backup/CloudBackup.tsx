import React from 'react';

interface CloudBackupProps {
  /** Whether this backup method is selected */
  isSelected: boolean;
  /** Selection handler */
  onSelect: () => void;
}

/**
 * Cloud backup method component
 * BSI-compliant encrypted cloud storage approach
 */
export const CloudBackup: React.FC<CloudBackupProps> = ({
  isSelected,
  onSelect
}) => {
  return (
    <div 
      className={`backup-method cloud-method ${isSelected ? 'selected' : ''}`}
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
          <path d="M14 30C9.58172 30 6 26.4183 6 22C6 17.5817 9.58172 14 14 14C14.3417 14 14.6782 14.0229 15.008 14.0673C16.4373 10.2041 20.33 7.5 25 7.5C30.799 7.5 35.5 12.201 35.5 18C35.5 18.9021 35.3708 19.7743 35.1307 20.5982C35.5768 20.5335 36.0336 20.5 36.5 20.5C40.0899 20.5 43 23.4101 43 27C43 30.5899 40.0899 33.5 36.5 33.5H35.5" stroke="currentColor" strokeWidth="2"/>
          <path d="M22 28L28 34M28 34L34 28M28 34V20" stroke="currentColor" strokeWidth="2"/>
          <path d="M14 36H22" stroke="currentColor" strokeWidth="2"/>
        </svg>
      </div>
      
      <h4>Cloud-Backup</h4>
      
      <p>Speichern Sie Ihre verschlüsselten Schlüssel in der Cloud mit Ende-zu-Ende-Verschlüsselung.</p>
      
      <ul className="method-features">
        <li>Zero-Knowledge-Verschlüsselung</li>
        <li>Automatische Synchronisierung</li>
        <li>DSGVO-konform in der EU</li>
      </ul>
      
      <div className="security-rating">
        <span className="security-stars">
          ★★★☆☆
          <span className="visually-hidden">3 von 5 Sicherheitssterne</span>
        </span>
      </div>
      
      <div className="legal-notice" aria-live="polite">
        <small>Hinweis: Gemäß TMG §13 werden Ihre Daten verschlüsselt gespeichert.</small>
      </div>
    </div>
  );
}; 