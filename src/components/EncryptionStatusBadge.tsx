import React from 'react';
import '../styles/security-badges.css';

interface EncryptionStatusBadgeProps {
  isEncrypted: boolean;
  size?: 'compact' | 'normal' | 'large';
  showIcon?: boolean;
}

/**
 * Component that displays a badge indicating whether encryption is enabled or disabled
 */
const EncryptionStatusBadge: React.FC<EncryptionStatusBadgeProps> = ({
  isEncrypted,
  size = 'normal',
  showIcon = true
}) => {
  const badgeClass = isEncrypted 
    ? 'security-badge encrypted-badge' 
    : 'security-badge unencrypted-badge';
  
  const sizeClass = size === 'normal' ? '' : size;
  
  return (
    <span className={`${badgeClass} ${sizeClass}`}>
      {showIcon && (
        <span className="badge-icon">
          {isEncrypted ? '🔒' : '🔓'}
        </span>
      )}
      {isEncrypted ? 'Encrypted' : 'Unencrypted'}
    </span>
  );
};

export default EncryptionStatusBadge; 