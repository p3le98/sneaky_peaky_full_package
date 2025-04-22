import React, { useEffect, useState, useRef, CSSProperties } from 'react';
import { SecureEmailComposition, SecureEmailCompositionOptions } from '../security/secure-email-composition';

/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
type SecurityTier = 'essential' | 'enhanced' | 'maximum';

interface SecureEmailComposerProps {
  securityTier: SecurityTier;
  onSend: (content: string, recipients: string[], subject: string) => void;
  onDiscard: () => void;
}

const SecureEmailComposer: React.FC<SecureEmailComposerProps> = ({
  securityTier,
  onSend,
  onDiscard,
}) => {
  const [subject, setSubject] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState('');
  const [composerReady, setComposerReady] = useState(false);
  const secureComposerRef = useRef<SecureEmailComposition | null>(null);
  const composerContainerRef = useRef<HTMLDivElement>(null);

  // Initialize secure email composition
  useEffect(() => {
    const initializeComposer = async () => {
      // Clean up previous instance if it exists
      if (secureComposerRef.current) {
        await secureComposerRef.current.cleanup();
      }

      // Create new instance with current security tier
      secureComposerRef.current = new SecureEmailComposition(securityTier);
      await secureComposerRef.current.initialize();
      setComposerReady(true);
    };

    initializeComposer();

    // Clean up when component unmounts
    return () => {
      if (secureComposerRef.current) {
        secureComposerRef.current.cleanup();
      }
    };
  }, [securityTier]);

  // Handle recipient input
  const handleRecipientInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRecipientInput(e.target.value);
  };

  // Add recipient when Enter is pressed
  const handleRecipientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && recipientInput.trim()) {
      if (recipientInput.includes('@')) {
        setRecipients([...recipients, recipientInput.trim()]);
        setRecipientInput('');
      }
    }
  };

  // Remove recipient
  const removeRecipient = (index: number) => {
    const newRecipients = [...recipients];
    newRecipients.splice(index, 1);
    setRecipients(newRecipients);
  };

  // Handle send button click
  const handleSend = async () => {
    if (!secureComposerRef.current) return;
    
    const content = await secureComposerRef.current.getComposedContent();
    if (content && recipients.length > 0 && subject.trim()) {
      onSend(content, recipients, subject);
      // Purge content after sending
      await secureComposerRef.current.purgeContent();
    }
  };

  // Handle discard button click
  const handleDiscard = async () => {
    if (secureComposerRef.current) {
      await secureComposerRef.current.purgeContent();
    }
    setSubject('');
    setRecipients([]);
    setRecipientInput('');
    onDiscard();
  };

  // Security indicator based on tier
  const renderSecurityIndicator = () => {
    const indicators = {
      essential: { color: '#4CAF50', text: 'Basic Security' },
      enhanced: { color: '#2196F3', text: 'Enhanced Security' },
      maximum: { color: '#9C27B0', text: 'Maximum Security' },
    };
    
    const { color, text } = indicators[securityTier];
    
    return (
      <div style={styles.securityIndicator}>
        <span style={{ ...styles.securityDot, backgroundColor: color }}></span>
        {text}
      </div>
    );
  };

  return (
    <div style={styles.secureEmailComposer}>
      <div style={styles.composerHeader}>
        <h3>Compose Secure Email</h3>
        {renderSecurityIndicator()}
      </div>

      <div style={styles.composerFields}>
        <div style={styles.fieldContainer}>
          <label style={styles.label}>To:</label>
          <div style={styles.recipientsContainer}>
            {recipients.map((recipient, index) => (
              <div key={index} style={styles.recipientChip}>
                <span>{recipient}</span>
                <button onClick={() => removeRecipient(index)} style={styles.removeRecipient}>×</button>
              </div>
            ))}
            <input
              type="email"
              value={recipientInput}
              onChange={handleRecipientInputChange}
              onKeyDown={handleRecipientKeyDown}
              placeholder="Enter recipient email"
              style={styles.recipientInput}
            />
          </div>
        </div>

        <div style={styles.fieldContainer}>
          <label style={styles.label}>Subject:</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            style={styles.subjectInput}
          />
        </div>
      </div>

      <div 
        id="email-composition-container" 
        ref={composerContainerRef} 
        className="secure-email-area"
        style={{ ...styles.secureEmailArea, minHeight: '300px' }}
      >
        {!composerReady && <div style={styles.loadingComposer}>Initializing secure composer...</div>}
      </div>

      <div style={styles.composerActions}>
        <button onClick={handleDiscard} style={styles.discardButton}>Discard</button>
        <button 
          onClick={handleSend} 
          style={styles.sendButton}
          disabled={!composerReady || recipients.length === 0 || !subject.trim()}
        >
          Send Securely
        </button>
      </div>
    </div>
  );
};

// Add styles object with proper typing
const styles: Record<string, CSSProperties> = {
  secureEmailComposer: {
    border: '1px solid #e0e0e0',
    borderRadius: '4px',
    backgroundColor: '#fff',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
    padding: '16px',
    marginBottom: '20px',
  },
  composerHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    paddingBottom: '10px',
    borderBottom: '1px solid #eee',
  },
  securityIndicator: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '14px',
    fontWeight: 500,
  },
  securityDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    marginRight: '6px',
  },
  composerFields: {
    marginBottom: '16px',
  },
  fieldContainer: {
    display: 'flex',
    marginBottom: '12px',
  },
  label: {
    width: '80px',
    paddingTop: '8px',
  },
  recipientsContainer: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    flex: 1,
    border: '1px solid #ccc',
    borderRadius: '4px',
    padding: '4px',
    minHeight: '36px',
  },
  recipientChip: {
    backgroundColor: '#f0f0f0',
    borderRadius: '16px',
    padding: '4px 8px',
    margin: '2px',
    display: 'flex',
    alignItems: 'center',
  },
  removeRecipient: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '16px',
    marginLeft: '4px',
    padding: '0 4px',
  },
  recipientInput: {
    flex: 1,
    border: 'none',
    outline: 'none',
    padding: '8px 4px',
    minWidth: '120px',
  },
  subjectInput: {
    flex: 1,
    padding: '8px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '14px',
  },
  secureEmailArea: {
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#fafafa',
    marginBottom: '16px',
    position: 'relative' as const,
  },
  loadingComposer: {
    padding: '16px',
    textAlign: 'center' as const,
    color: '#666',
  },
  composerActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
  },
  discardButton: {
    padding: '8px 16px',
    backgroundColor: '#f1f1f1',
    border: '1px solid #ddd',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  sendButton: {
    padding: '8px 16px',
    backgroundColor: '#4CAF50',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 500,
  },
};

export default SecureEmailComposer; 