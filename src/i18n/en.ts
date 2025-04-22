import { LocalizedStrings } from './de';
import { verifyBITV } from './compliance';

export const EN: LocalizedStrings = {
    crisis: {
        title: 'CRITICAL EMERGENCY PROTOCOL',
        action: 'Delete all data immediately (BSI-TR-03145)',
        warning: 'Forensic evidence will be preserved according to §113 TKG',
        confirm: 'Confirm deletion of all data',
        cancel: 'Cancel'
    },
    wizard: {
        keyGen: {
            title: 'Create Key',
            button: 'Generate Key',
            help: 'Your key will be securely stored in the TPM (BSI TR-03111)'
        },
        contacts: {
            title: 'Select Recipients',
            verify: 'Verify Contact',
            add: 'Add Contact'
        },
        backup: {
            title: 'Create Backup',
            create: 'Create Backup',
            progress: 'Creating backup...'
        }
    },
    a11y: {
        encryptButton: 'Encrypt message (Enter)',
        decryptButton: 'Decrypt message (Enter)',
        keyStrength: 'Key strength: {strength}%',
        contactList: 'Contact list',
        backupProgress: 'Backup progress: {progress}%',
        emergencyButton: 'EMERGENCY: Delete all data (BSI-KritisV §13)'
    },
    common: {
        next: 'Next',
        back: 'Back',
        cancel: 'Cancel',
        error: 'An error occurred'
    }
};

// Verify BITV 2.0 compliance
verifyBITV(EN); 