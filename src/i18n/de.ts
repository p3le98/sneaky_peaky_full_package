import { verifyBITV } from './compliance';

export interface LocalizedStrings {
    crisis: {
        title: string;
        action: string;
        warning: string;
        confirm: string;
        cancel: string;
    };
    wizard: {
        keyGen: {
            title: string;
            button: string;
            help: string;
        };
        contacts: {
            title: string;
            verify: string;
            add: string;
        };
        backup: {
            title: string;
            create: string;
            progress: string;
        };
    };
    a11y: {
        encryptButton: string;
        decryptButton: string;
        keyStrength: string;
        contactList: string;
        backupProgress: string;
        emergencyButton: string;
    };
    common: {
        next: string;
        back: string;
        cancel: string;
        error: string;
    };
}

export const DE: LocalizedStrings = {
    crisis: {
        title: 'KRITIS-NOTFALLPROTOKOLL',
        action: 'Alle Daten sofort löschen (BSI-TR-03145)',
        warning: 'Gemäß §113 TKG werden forensische Beweise gesichert',
        confirm: 'Bestätigen Sie die Löschung aller Daten',
        cancel: 'Abbrechen'
    },
    wizard: {
        keyGen: {
            title: 'Schlüssel erstellen',
            button: 'Schlüssel generieren',
            help: 'Ihr Schlüssel wird sicher im TPM gespeichert (BSI TR-03111)'
        },
        contacts: {
            title: 'Empfänger auswählen',
            verify: 'Kontakt verifizieren',
            add: 'Kontakt hinzufügen'
        },
        backup: {
            title: 'Sicherung erstellen',
            create: 'Sicherung erstellen',
            progress: 'Sicherung wird erstellt...'
        }
    },
    a11y: {
        encryptButton: 'Nachricht verschlüsseln (Enter)',
        decryptButton: 'Nachricht entschlüsseln (Enter)',
        keyStrength: 'Schlüsselstärke: {strength}%',
        contactList: 'Liste der Kontakte',
        backupProgress: 'Sicherungsfortschritt: {progress}%',
        emergencyButton: 'NOTFALL: Alle Daten löschen (BSI-KritisV §13)'
    },
    common: {
        next: 'Weiter',
        back: 'Zurück',
        cancel: 'Abbrechen',
        error: 'Ein Fehler ist aufgetreten'
    }
};

// Verify BITV 2.0 compliance
verifyBITV(DE); 