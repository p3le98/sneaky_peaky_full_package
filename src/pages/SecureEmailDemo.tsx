import React, { useState } from 'react';
import SecureEmailComposer from '../components/SecureEmailComposer';
import SecuritySettings from '../components/SecuritySettings';
import { useSecurityContext } from '../contexts/SecurityContext';
import { SecurityTier } from '../utils/security';

// Define styles object for inline styling
const styles = {
  secureEmailDemo: {
    maxWidth: '800px',
    margin: '0 auto',
    padding: '20px',
  },
  demoHeader: {
    textAlign: 'center' as const,
    marginBottom: '30px',
  },
  h1: {
    color: '#333',
    marginBottom: '8px',
  },
  headerP: {
    color: '#666',
    fontSize: '16px',
  },
  securitySettings: {
    backgroundColor: '#f8f9fa',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '24px',
  },
  h2: {
    marginTop: '0',
    marginBottom: '16px',
    fontSize: '18px',
  },
  tierSelector: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: '16px',
  },
  label: {
    marginRight: '12px',
    fontWeight: 500,
  },
  select: {
    padding: '8px 12px',
    borderRadius: '4px',
    border: '1px solid #ccc',
    fontSize: '14px',
    flex: 1,
    maxWidth: '300px',
  },
  tierDescription: {
    backgroundColor: 'white',
    padding: '12px',
    borderRadius: '4px',
    borderLeft: '4px solid #2196F3',
  },
  descriptionP: {
    margin: '0',
    lineHeight: '1.5',
  },
  successMessage: {
    backgroundColor: '#4CAF50',
    color: 'white',
    padding: '12px 16px',
    borderRadius: '4px',
    marginBottom: '16px',
    animation: 'fadeOut 3s forwards',
  },
  sentEmails: {
    marginTop: '30px',
  },
  noEmails: {
    color: '#666',
    fontStyle: 'italic',
  },
  emailList: {
    listStyle: 'none',
    padding: '0',
    margin: '0',
  },
  emailItem: {
    border: '1px solid #eee',
    borderRadius: '4px',
    padding: '12px',
    marginBottom: '8px',
  },
  emailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '8px',
  },
  emailSubject: {
    fontWeight: 500,
  },
  emailTime: {
    color: '#666',
    fontSize: '14px',
  },
  emailRecipients: {
    color: '#555',
    fontSize: '14px',
  },
};

// Add keyframe animation style to document
React.useEffect(() => {
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    @keyframes fadeOut {
      0% { opacity: 1; }
      70% { opacity: 1; }
      100% { opacity: 0; }
    }
  `;
  document.head.appendChild(styleEl);
  return () => {
    document.head.removeChild(styleEl);
  };
}, []);

const SecureEmailDemo: React.FC = () => {
  // Use the security context instead of local state
  const { securityTier, setSecurityTier } = useSecurityContext();
  const [sentEmails, setSentEmails] = useState<Array<{
    recipients: string[];
    subject: string;
    timestamp: Date;
  }>>([]);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);

  const handleSend = (content: string, recipients: string[], subject: string) => {
    console.log('Email sent with security tier:', securityTier);
    console.log('Content (encrypted before sending):', content);
    console.log('Recipients:', recipients);
    console.log('Subject:', subject);
    
    setSentEmails(prev => [
      {
        recipients,
        subject,
        timestamp: new Date()
      },
      ...prev
    ]);
    
    setShowSuccessMessage(true);
    setTimeout(() => setShowSuccessMessage(false), 3000);
  };

  const handleDiscard = () => {
    console.log('Email discarded');
  };

  // Handler for security tier changes
  const handleSecurityTierChange = (tier: SecurityTier) => {
    setSecurityTier(tier);
  };

  return (
    <div style={styles.secureEmailDemo}>
      <header style={styles.demoHeader}>
        <h1 style={styles.h1}>Secure Email Composition Demo</h1>
        <p style={styles.headerP}>Test our secure email composition system with different security tiers</p>
      </header>

      {/* Use the reusable SecuritySettings component */}
      <SecuritySettings 
        currentTier={securityTier}
        onChange={handleSecurityTierChange}
        showDescriptions={true}
      />

      {showSuccessMessage && (
        <div style={styles.successMessage}>
          Email sent securely!
        </div>
      )}

      <SecureEmailComposer 
        securityTier={securityTier}
        onSend={handleSend}
        onDiscard={handleDiscard}
      />

      <div style={styles.sentEmails}>
        <h2 style={styles.h2}>Sent Emails</h2>
        {sentEmails.length === 0 ? (
          <p style={styles.noEmails}>No emails sent yet</p>
        ) : (
          <ul style={styles.emailList}>
            {sentEmails.map((email, index) => (
              <li key={index} style={styles.emailItem}>
                <div style={styles.emailHeader}>
                  <span style={styles.emailSubject}>{email.subject}</span>
                  <span style={styles.emailTime}>
                    {email.timestamp.toLocaleTimeString()}
                  </span>
                </div>
                <div style={styles.emailRecipients}>
                  To: {email.recipients.join(', ')}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default SecureEmailDemo; 