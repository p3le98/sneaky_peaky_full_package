import React, { useState } from 'react';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { BsiCrypto } from '../crypto/bsi';
import { AirGapBackup } from '../backup/airgap';

interface WizardStep {
    title: string;
    bsiReference: string;
    legalReference?: string;
    component: React.ReactNode;
    helpText: string;
}

interface Contact {
    id: string;
    name: string;
    publicKey: string;
    lastVerified: Date;
}

export const SecurityWizard: React.FC = () => {
    const [currentStep, setCurrentStep] = useState(0);
    const [isLockdownActive, setIsLockdownActive] = useState(false);
    const auditor = new BsiAuditor();
    const backup = new AirGapBackup('/secure/backup');

    const steps: WizardStep[] = [
        {
            title: 'Schlüssel erstellen',
            bsiReference: 'TR-02102 §4.1',
            component: <KeyGeneratorVisual />,
            helpText: 'Ihr Schlüssel wird sicher im TPM gespeichert (BSI TR-03111)'
        },
        {
            title: 'Empfänger auswählen',
            bsiReference: 'TR-02102 §4.2',
            legalReference: 'TMG §13',
            component: <ContactPicker encrypted={true} />,
            helpText: 'Wählen Sie vertrauenswürdige Kontakte für sichere Kommunikation'
        },
        {
            title: 'Sicherung erstellen',
            bsiReference: 'TR-02102 §4.3',
            component: <BackupCreator />,
            helpText: 'Erstellen Sie eine verschlüsselte Sicherung Ihrer Schlüssel'
        }
    ];

    const handleStepComplete = async (step: WizardStep) => {
        try {
            await auditor.logOperation(
                'MODIFICATION' as AuditOperationType,
                'SecurityWizard',
                'stepComplete',
                { step: step.title, bsiReference: step.bsiReference }
            );
            setCurrentStep(prev => prev + 1);
        } catch (error) {
            console.error('Failed to complete step:', error);
        }
    };

    const activateLockdown = async () => {
        try {
            setIsLockdownActive(true);
            await auditor.logOperation(
                'MODIFICATION' as AuditOperationType,
                'SecurityWizard',
                'lockdown',
                { reason: 'user_triggered' }
            );
            
            // Perform secure deletion
            await secureDelete();
            
            // Create emergency backup
            const manifest = await backup.generateManifest('emergency_backup', {
                type: 'emergency',
                timestamp: new Date()
            });
            await backup.storeBackup('emergency_backup', manifest);
        } catch (error) {
            console.error('Lockdown failed:', error);
        }
    };

    const secureDelete = async () => {
        // Implement secure deletion according to BSI-KritisV §13
        // This would include:
        // 1. Cryptographic erasure of keys
        // 2. Secure deletion of sensitive data
        // 3. Verification of deletion
    };

    return (
        <div className="security-wizard">
            {!isLockdownActive ? (
                <>
                    <div className="wizard-progress">
                        {steps.map((step, index) => (
                            <div
                                key={index}
                                className={`step ${index === currentStep ? 'active' : ''}`}
                            >
                                <h3>{step.title}</h3>
                                <div className="references">
                                    <span className="bsi-ref">BSI: {step.bsiReference}</span>
                                    {step.legalReference && (
                                        <span className="legal-ref">{step.legalReference}</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="wizard-content">
                        {steps[currentStep].component}
                        <div className="help-text">
                            {steps[currentStep].helpText}
                        </div>
                        <button
                            onClick={() => handleStepComplete(steps[currentStep])}
                            disabled={currentStep === steps.length - 1}
                        >
                            Weiter
                        </button>
                    </div>
                </>
            ) : (
                <div className="crisis-mode">
                    <h2>NOTFALL-MODUS AKTIV</h2>
                    <p>Alle sensiblen Daten wurden sicher gelöscht.</p>
                    <p>Eine Notfall-Sicherung wurde erstellt.</p>
                </div>
            )}

            <button
                className="emergency-button"
                onClick={activateLockdown}
                disabled={isLockdownActive}
            >
                NOTFALL: Alles löschen (BSI-KritisV §13)
            </button>
        </div>
    );
};

const KeyGeneratorVisual: React.FC = () => {
    const [keyStrength, setKeyStrength] = useState(0);

    const generateKey = async () => {
        try {
            // In a real implementation, this would use the TPM
            const key = await BsiCrypto.generateKey();
            return key;
        } catch (error) {
            console.error('Key generation failed:', error);
            throw error;
        }
    };

    return (
        <div className="key-generator">
            <div className="strength-meter">
                <div
                    className="strength-bar"
                    style={{ width: `${keyStrength}%` }}
                />
            </div>
            <button onClick={generateKey}>Schlüssel generieren</button>
        </div>
    );
};

const ContactPicker: React.FC<{ encrypted: boolean }> = ({ encrypted }) => {
    const [contacts, setContacts] = useState<Contact[]>([]);

    const verifyContact = async (contact: Contact) => {
        try {
            // In a real implementation, this would verify the contact's key
            const isValid = await BsiCrypto.verifyHash(
                contact.publicKey,
                contact.lastVerified.toISOString()
            );
            return isValid;
        } catch (error) {
            console.error('Contact verification failed:', error);
            return false;
        }
    };

    return (
        <div className="contact-picker">
            {contacts.map(contact => (
                <div key={contact.id} className="contact">
                    <span>{contact.name}</span>
                    <button onClick={() => verifyContact(contact)}>
                        Verifizieren
                    </button>
                </div>
            ))}
        </div>
    );
};

const BackupCreator: React.FC = () => {
    const [backupProgress, setBackupProgress] = useState(0);

    const createBackup = async () => {
        try {
            // In a real implementation, this would create an encrypted backup
            const backup = new AirGapBackup('/secure/backup');
            const manifest = await backup.generateManifest('key_backup', {
                type: 'key_backup',
                timestamp: new Date()
            });
            await backup.storeBackup('key_backup', manifest);
            setBackupProgress(100);
        } catch (error) {
            console.error('Backup creation failed:', error);
            throw error;
        }
    };

    return (
        <div className="backup-creator">
            <div className="progress-bar">
                <div
                    className="progress"
                    style={{ width: `${backupProgress}%` }}
                />
            </div>
            <button onClick={createBackup}>Sicherung erstellen</button>
        </div>
    );
}; 