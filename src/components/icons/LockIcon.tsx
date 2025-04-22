import React from 'react';

interface LockIconProps {
  /** Whether the icon should be hidden from screen readers */
  'aria-hidden'?: boolean;
}

/**
 * Lock icon component for security indicators
 */
export const LockIcon: React.FC<LockIconProps> = ({ 'aria-hidden': ariaHidden = true }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden={ariaHidden}
  >
    <path
      d="M12 1C8.676 1 6 3.676 6 7V9H4C2.895 9 2 9.895 2 11V23C2 24.105 2.895 25 4 25H20C21.105 25 22 24.105 22 23V11C22 9.895 21.105 9 20 9H18V7C18 3.676 15.324 1 12 1ZM12 3C14.277 3 16 4.723 16 7V9H8V7C8 4.723 9.723 3 12 3ZM4 11H20V23H4V11ZM12 17C13.105 17 14 17.895 14 19C14 20.105 13.105 21 12 21C10.895 21 10 20.105 10 19C10 17.895 10.895 17 12 17Z"
      fill="currentColor"
    />
  </svg>
); 