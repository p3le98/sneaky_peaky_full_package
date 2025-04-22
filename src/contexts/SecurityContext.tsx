import React, { createContext, useContext, useState, useEffect } from 'react';

/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
export type SecurityTier = 'essential' | 'enhanced' | 'maximum';

interface SecurityContextType {
  securityTier: SecurityTier;
  setSecurityTier: (tier: SecurityTier) => void;
  isBrowserExtension: boolean;
}

// Create context with default values
const SecurityContext = createContext<SecurityContextType>({
  securityTier: 'essential',
  setSecurityTier: () => {},
  isBrowserExtension: false,
});

interface SecurityProviderProps {
  children: React.ReactNode;
}

// Add Chrome API interface to avoid TypeScript errors
declare global {
  interface Window {
    chrome?: {
      runtime?: {
        id?: string;
        sendMessage?: (message: any) => void;
      };
      storage?: {
        local?: {
          get: (key: string, callback: (result: any) => void) => void;
          set: (data: Record<string, any>) => void;
        }
      }
    }
  }
}

export const SecurityProvider: React.FC<SecurityProviderProps> = ({ children }) => {
  const [securityTier, setSecurityTier] = useState<SecurityTier>('essential');
  const [isBrowserExtension, setIsBrowserExtension] = useState<boolean>(false);

  // Check if we're running in a browser extension context
  useEffect(() => {
    setIsBrowserExtension(
      typeof window !== 'undefined' && 
      !!window.chrome &&
      !!window.chrome.runtime && 
      !!window.chrome.runtime.id
    );
  }, []);

  // Load security tier from storage for browser extensions
  useEffect(() => {
    if (isBrowserExtension) {
      const loadTier = async () => {
        try {
          // For Chrome extensions, use chrome.storage.local
          if (window.chrome?.storage?.local) {
            window.chrome.storage.local.get('securityTier', (result) => {
              if (result.securityTier) {
                setSecurityTier(result.securityTier as SecurityTier);
              }
            });
          }
        } catch (error) {
          console.error('Failed to load security tier:', error);
        }
      };

      loadTier();
    } else {
      // For regular web apps, use localStorage
      const savedTier = localStorage.getItem('securityTier');
      if (savedTier) {
        try {
          const tier = savedTier as SecurityTier;
          if (tier === 'essential' || tier === 'enhanced' || tier === 'maximum') {
            setSecurityTier(tier);
          }
        } catch (error) {
          console.error('Invalid security tier in storage:', error);
        }
      }
    }
  }, [isBrowserExtension]);

  // Save security tier when it changes
  const handleSetSecurityTier = (tier: SecurityTier) => {
    setSecurityTier(tier);

    if (isBrowserExtension) {
      // For Chrome extensions
      if (window.chrome?.storage?.local) {
        window.chrome.storage.local.set({ securityTier: tier });
      }

      // Also send to background script if applicable
      if (window.chrome?.runtime?.sendMessage) {
        window.chrome.runtime.sendMessage({ 
          action: 'setSecurityTier', 
          tier 
        });
      }
    } else {
      // For regular web apps
      localStorage.setItem('securityTier', tier);
    }
  };

  return (
    <SecurityContext.Provider
      value={{
        securityTier,
        setSecurityTier: handleSetSecurityTier,
        isBrowserExtension,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
};

// Custom hook to use the security context
export const useSecurityContext = () => useContext(SecurityContext);

export default SecurityContext; 