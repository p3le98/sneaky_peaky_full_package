import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material';

interface EncryptionWarningModalProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal component that warns users when they attempt to disable encryption
 */
const EncryptionWarningModal: React.FC<EncryptionWarningModalProps> = ({
  open,
  onConfirm,
  onCancel,
}) => {
  return (
    <Dialog 
      open={open} 
      onClose={onCancel}
      aria-labelledby="encryption-warning-title"
      aria-describedby="encryption-warning-description"
      PaperProps={{
        style: {
          borderTop: '4px solid #f44336', // Red warning bar
          maxWidth: '500px',
          width: '100%'
        }
      }}
    >
      <DialogTitle id="encryption-warning-title" style={{ fontWeight: 'bold' }}>
        ⚠️ Warning: Disabling Encryption
      </DialogTitle>
      <DialogContent>
        <DialogContentText id="encryption-warning-description">
          <p style={{ marginBottom: '16px' }}>
            <strong>Disabling encryption will expose your communications to third parties.</strong>
          </p>
          <p style={{ marginBottom: '16px' }}>
            Without encryption, your messages and data can be intercepted and read by:
          </p>
          <ul style={{ marginBottom: '16px' }}>
            <li>Internet service providers</li>
            <li>Network administrators</li> 
            <li>Malicious actors</li>
            <li>Government agencies</li>
          </ul>
          <p>
            Proceed only if you understand the risks and have a specific reason to disable encryption.
          </p>
        </DialogContentText>
      </DialogContent>
      <DialogActions style={{ padding: '16px 24px' }}>
        <Button 
          onClick={onCancel}
          variant="outlined"
          style={{ marginRight: '8px' }}
        >
          Cancel
        </Button>
        <Button 
          onClick={onConfirm}
          variant="contained"
          color="error"
          style={{ fontWeight: 'bold' }}
        >
          I Understand
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EncryptionWarningModal; 