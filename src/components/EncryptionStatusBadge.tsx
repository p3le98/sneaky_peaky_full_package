import React from 'react';
import '../styles/security-badges.css';

interface EncryptionStatusBadgeProps {
  isEncrypted: boolean;
  isQuantumResistant?: boolean;
  size?: 'compact' | 'normal' | 'large';
  showIcon?: boolean;
  showQuantumStatus?: boolean;
}

/**
 * Component that displays a badge indicating whether encryption is enabled or disabled
 * and whether quantum-resistant encryption is in use
 */
const EncryptionStatusBadge: React.FC<EncryptionStatusBadgeProps> = ({
  isEncrypted,
  isQuantumResistant = false,
  size = 'normal',
  showIcon = true,
  showQuantumStatus = true
}) => {
  // Determine the base badge class based on encryption status
  let badgeClass = isEncrypted 
    ? 'security-badge encrypted-badge' 
    : 'security-badge unencrypted-badge';
  
  // Add quantum resistant class if applicable
  if (isEncrypted && isQuantumResistant && showQuantumStatus) {
    badgeClass += ' quantum-resistant-badge';
  }
  
  const sizeClass = size === 'normal' ? '' : size;
  
  // Determine the badge text
  let badgeText = isEncrypted ? 'Encrypted' : 'Unencrypted';
  
  // Add quantum resistant indication if applicable
  if (isEncrypted && isQuantumResistant && showQuantumStatus) {
    badgeText = 'Quantum-Protected';
  }
  
  // Determine the icon to display
  let iconContent;
  if (showIcon) {
    if (!isEncrypted) {
      iconContent = '🔓';
    } else if (isQuantumResistant && showQuantumStatus) {
      iconContent = '🛡️'; // Shield for quantum protection
    } else {
      iconContent = '🔒';
    }
  }
  
  return (
    <span className={`${badgeClass} ${sizeClass}`} title={getTooltipText(isEncrypted, isQuantumResistant)}>
      {showIcon && (
        <span className="badge-icon">
          {iconContent}
        </span>
      )}
      {badgeText}
    </span>
  );
};

/**
 * Get tooltip text explaining the current security state
 */
function getTooltipText(isEncrypted: boolean, isQuantumResistant: boolean): string {
  if (!isEncrypted) {
    return 'Communication is not encrypted. Your messages can be read by others.';
  } else if (isQuantumResistant) {
    return 'This chat is protected with quantum-resistant encryption, securing against both conventional and quantum computer attacks.';
  } else {
    return 'This chat is encrypted, but not protected against quantum computer attacks.';
  }
}

export default EncryptionStatusBadge; 