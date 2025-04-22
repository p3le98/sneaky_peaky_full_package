/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { GermanConsentManager } from '../../src/cookies/ttdsg';

declare global {
  function encrypt(data: any): Promise<string>;
  function decrypt(data: string): Promise<string>;
}

// Initialize global mock functions using vi.fn()
globalThis.encrypt = vi.fn();
globalThis.decrypt = vi.fn();

describe('GermanConsentManager', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    // Set up mock implementations
    vi.spyOn(global, 'encrypt').mockImplementation(async () => 'encrypted-data');
    vi.spyOn(global, 'decrypt').mockImplementation(async () => '{"necessaryAccepted":true,"timestamp":1234567890,"signature":"test-signature"}');
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should show banner when no consent is stored', () => {
    render(<GermanConsentManager />);
    expect(screen.getByText('Cookie-Einstellungen')).toBeInTheDocument();
  });

  it('should not show banner when valid consent is stored', async () => {
    localStorage.setItem('ttdsg_consent', 'encrypted-consent');
    render(<GermanConsentManager />);
    expect(screen.queryByText('Cookie-Einstellungen')).not.toBeInTheDocument();
  });

  it('should store encrypted consent when accepting necessary cookies', async () => {
    render(<GermanConsentManager />);
    const acceptButton = screen.getByText('Nur notwendige Cookies akzeptieren');
    fireEvent.click(acceptButton);

    expect(localStorage.getItem('ttdsg_consent')).toBe('encrypted-data');
  });

  it('should clear consent when rejecting all cookies', () => {
    localStorage.setItem('ttdsg_consent', 'encrypted-consent');
    render(<GermanConsentManager />);
    const rejectButton = screen.getByText('Alle Cookies ablehnen');
    fireEvent.click(rejectButton);

    expect(localStorage.getItem('ttdsg_consent')).toBeNull();
  });

  it('should display required cookies information', () => {
    render(<GermanConsentManager />);
    expect(screen.getByText('session')).toBeInTheDocument();
    expect(screen.getByText('Aufrechterhaltung der Funktionalität gemäß TTDSG §25 Abs. 2')).toBeInTheDocument();
    expect(screen.getByText('BSI TR-02102-1 konform')).toBeInTheDocument();
  });

  it('should handle encryption errors gracefully', async () => {
    vi.spyOn(global, 'encrypt').mockImplementation(async () => {
      throw new Error('Encryption failed');
    });

    render(<GermanConsentManager />);
    const acceptButton = screen.getByText('Nur notwendige Cookies akzeptieren');
    fireEvent.click(acceptButton);

    // Should still be showing the banner after failed encryption
    expect(screen.getByText('Cookie-Einstellungen')).toBeInTheDocument();
  });
}); 