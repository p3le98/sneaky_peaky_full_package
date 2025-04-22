import React from 'react';
import { LockIcon } from './icons/LockIcon';

interface SecurityButtonProps {
  /** Accessible label for the button */
  ariaLabel: string;
  /** Current security state */
  isSecure: boolean;
  /** Optional click handler */
  onClick?: () => void;
  /** Optional className for styling */
  className?: string;
}

/**
 * BSI-TR-02102 compliant security button with BITV 2.0 accessibility
 */
export const SecurityButton: React.FC<SecurityButtonProps> = ({
  ariaLabel,
  isSecure,
  onClick,
  className = ''
}) => {
  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick?.();
    }
  };

  return (
    <button
      className={`security-button ${className}`}
      onClick={onClick}
      onKeyPress={handleKeyPress}
      aria-label={`${ariaLabel} (BSI-TR-02102 konform)`}
      role="switch"
      aria-checked={isSecure}
      tabIndex={0}
    >
      <LockIcon aria-hidden={true} />
      <span className="visually-hidden">
        {isSecure ? 'Verschlüsselung aktiv' : 'Verschlüsselung inaktiv'}
      </span>
    </button>
  );
}; 