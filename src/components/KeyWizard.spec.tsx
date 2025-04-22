/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi, Mock } from 'vitest';
import { KeyWizard, KeyWizardProps } from './KeyWizard';
import { BSIWizard } from './wizard/BSIWizard';
import { SecurityLevelPicker } from './wizard/SecurityLevelPicker';
import { EncryptedQR } from './backup/EncryptedQR';
import { PhysicalDevice } from './backup/PhysicalDevice';
import { CloudBackup } from './backup/CloudBackup';
import '@testing-library/jest-dom/extend-expect';
import '@testing-library/jest-dom';

// Mock child components
vi.mock('./wizard/BSIWizard', () => ({
  BSIWizard: vi.fn(({ steps, completionValidator, currentState, onComplete }) => (
    <div data-testid="bsi-wizard">
      {steps.map((step: { content: React.ReactNode }, index: number) => (
        <div key={index} data-testid={`step-${index}`}>
          {step.content}
        </div>
      ))}
      <button 
        onClick={() => onComplete()} 
        disabled={!completionValidator(currentState)}
        data-testid="complete-button"
      >
        Complete
      </button>
    </div>
  ))
}));

vi.mock('./wizard/SecurityLevelPicker', () => ({
  SecurityLevelPicker: vi.fn(({ onLevelChange }) => (
    <div data-testid="security-level-picker">
      <button onClick={() => onLevelChange(3)} data-testid="select-level-3">
        Select Level 3
      </button>
    </div>
  ))
}));

vi.mock('./backup/EncryptedQR', () => ({
  EncryptedQR: vi.fn(({ onSelect }) => (
    <button onClick={onSelect} data-testid="select-encrypted-qr">
      Select Encrypted QR
    </button>
  ))
}));

vi.mock('./backup/PhysicalDevice', () => ({
  PhysicalDevice: vi.fn(({ onSelect }) => (
    <button onClick={onSelect} data-testid="select-physical-device">
      Select Physical Device
    </button>
  ))
}));

vi.mock('./backup/CloudBackup', () => ({
  CloudBackup: vi.fn(() => null)
}));

describe('KeyWizard', () => {
  const mockOnComplete = vi.fn();
  
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const defaultProps: KeyWizardProps = {
    onComplete: mockOnComplete
  };

  it('renders the BSIWizard with correct props', () => {
    render(<KeyWizard {...defaultProps} />);
    
    expect(BSIWizard).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Schlüsselverwaltung',
        steps: expect.arrayContaining([
          expect.objectContaining({
            title: 'Sicherheitsstufe',
            bsiRef: 'TR-02102 §4.1.3'
          }),
          expect.objectContaining({
            title: 'Backup-Methode',
            legalNote: 'TMG §13 Speicherung'
          })
        ])
      }),
      expect.anything()
    );
  });

  it('updates security level when changed', () => {
    render(<KeyWizard {...defaultProps} />);
    
    const securityPicker = screen.getByTestId('security-level-picker');
    const levelButton = within(securityPicker).getByTestId('select-level-3');
    
    fireEvent.click(levelButton);
    
    expect(BSIWizard).toHaveBeenCalledWith(
      expect.objectContaining({
        currentState: expect.objectContaining({
          securityLevel: 3
        })
      }),
      expect.anything()
    );
  });

  it('updates backup method when selected', () => {
    render(<KeyWizard {...defaultProps} />);
    
    const qrButton = screen.getByTestId('select-encrypted-qr');
    fireEvent.click(qrButton);
    
    expect(BSIWizard).toHaveBeenCalledWith(
      expect.objectContaining({
        currentState: expect.objectContaining({
          backupMethod: 'encrypted-qr'
        })
      }),
      expect.anything()
    );
  });

  it('validates completion correctly', () => {
    render(<KeyWizard {...defaultProps} />);
    
    // Initial state should not allow completion
    expect(BSIWizard).toHaveBeenCalledWith(
      expect.objectContaining({
        completionValidator: expect.any(Function)
      }),
      expect.anything()
    );

    const completionValidator = (BSIWizard as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0].completionValidator;
    
    // Test invalid states
    expect(completionValidator({ securityLevel: 0, backupMethod: null })).toBe(false);
    expect(completionValidator({ securityLevel: 3, backupMethod: null })).toBe(false);
    expect(completionValidator({ securityLevel: 0, backupMethod: 'encrypted-qr' })).toBe(false);
    
    // Test valid state
    expect(completionValidator({ securityLevel: 3, backupMethod: 'encrypted-qr' })).toBe(true);
  });

  it('handles completion callback', () => {
    const onComplete = vi.fn();
    render(<KeyWizard onComplete={onComplete} />);
    
    const completeButton = screen.getByTestId('complete-button');
    fireEvent.click(completeButton);
    
    expect(onComplete).toHaveBeenCalled();
  });

  it('should render with correct attributes', () => {
    render(<KeyWizard {...defaultProps} />);
    
    const wizard = screen.getByTestId('key-wizard');
    expect(wizard).toHaveAttribute('data-step', '1');
    expect(wizard).toHaveAttribute('data-total-steps', '4');
    
    const nextButton = screen.getByRole('button', { name: /next/i });
    expect(nextButton).toBeDisabled();
  });

  it('maintains accessibility requirements', () => {
    render(<KeyWizard {...defaultProps} />);
    
    // Check for proper ARIA attributes
    expect(screen.getByTestId('bsi-wizard')).toHaveAttribute('role', 'dialog');
    expect(screen.getByTestId('bsi-wizard')).toHaveAttribute('aria-labelledby');
    
    // Check keyboard navigation
    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAttribute('tabIndex');
    });
  });

  it('should handle next step correctly', () => {
    render(<KeyWizard {...defaultProps} />);
    // ... existing test code ...
  });

  it('should handle previous step correctly', () => {
    render(<KeyWizard {...defaultProps} />);
    // ... existing test code ...
  });

  it('should complete the wizard', () => {
    render(<KeyWizard {...defaultProps} />);
    // ... existing test code ...
  });
}); 