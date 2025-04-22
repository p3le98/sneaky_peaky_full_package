import React from 'react';
import { LockIcon } from './icons/LockIcon';
import './SecurityPreset.css';

interface SecurityPresetProps {
  preset: 'journalist' | 'whistleblower' | 'enterprise' | 'default';
  children: React.ReactNode;
}

export const SecurityPreset: React.FC<SecurityPresetProps> = ({ preset, children }) => {
  const getPresetConfig = () => {
    switch (preset) {
      case 'journalist':
        return {
          color: '#4a90e2',
          icon: <LockIcon />,
          label: 'BSI-TR-02102 Strict Mode'
        };
      case 'whistleblower':
        return {
          color: '#e24a4a',
          icon: <LockIcon />,
          label: 'Maximum Protection Mode'
        };
      case 'enterprise':
        return {
          color: '#4ae24a',
          icon: <LockIcon />,
          label: 'Enterprise Security Mode'
        };
      default:
        return {
          color: '#9b9b9b',
          icon: <LockIcon />,
          label: 'Standard Security Mode'
        };
    }
  };

  const config = getPresetConfig();

  return (
    <div 
      className="security-preset"
      style={{
        backgroundColor: `${config.color}20`,
        border: `1px solid ${config.color}`,
        color: config.color
      }}
    >
      {config.icon}
      <span>{config.label}</span>
      {children}
    </div>
  );
}; 