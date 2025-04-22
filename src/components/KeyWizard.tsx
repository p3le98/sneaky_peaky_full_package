import React, { useState, useCallback } from 'react';
import { BSIWizard } from './wizard/BSIWizard';
import { SecurityLevelPicker } from './wizard/SecurityLevelPicker';
import { EncryptedQR } from './backup/EncryptedQR';
import { PhysicalDevice } from './backup/PhysicalDevice';
import { CloudBackup } from './backup/CloudBackup';

export interface KeyWizardProps {
  onComplete: () => void;
}

/**
 * Key Management Wizard following BSI TR-02102 guidelines
 */
export const KeyWizard: React.FC<KeyWizardProps> = ({ onComplete }) => {
  const [wizardState, setWizardState] = useState({
    securityLevel: 0,
    backupMethod: null as string | null,
  });

  const handleStateChange = useCallback((newState: Partial<typeof wizardState>) => {
    setWizardState(prevState => ({ ...prevState, ...newState }));
  }, []);

  const validateCompletion = useCallback((state: typeof wizardState) => {
    return state.securityLevel >= 3 && state.backupMethod !== null;
  }, []);

  const renderBackupMethodSelector = useCallback(() => {
    return (
      <div className="backup-method-container">
        <h3>Wählen Sie eine Backup-Methode</h3>
        <div className="backup-options">
          <EncryptedQR 
            onSelect={() => handleStateChange({ backupMethod: 'encrypted-qr' })}
            isSelected={wizardState.backupMethod === 'encrypted-qr'} 
          />
          <PhysicalDevice 
            onSelect={() => handleStateChange({ backupMethod: 'physical-device' })}
            isSelected={wizardState.backupMethod === 'physical-device'} 
          />
          <CloudBackup 
            onSelect={() => handleStateChange({ backupMethod: 'cloud-backup' })}
            isSelected={wizardState.backupMethod === 'cloud-backup'} 
          />
        </div>
      </div>
    );
  }, [wizardState.backupMethod, handleStateChange]);

  return (
    <div className="key-wizard-container">
      <BSIWizard
        title="Schlüsselverwaltung"
        steps={[
          {
            title: "Sicherheitsstufe",
            content: (
              <SecurityLevelPicker 
                minLevel={3} 
                currentLevel={wizardState.securityLevel}
                onLevelChange={(level) => handleStateChange({ securityLevel: level })}
              />
            ),
            bsiRef: "TR-02102 §4.1.3"
          },
          {
            title: "Backup-Methode",
            content: renderBackupMethodSelector(),
            legalNote: "TMG §13 Speicherung"
          }
        ]}
        completionValidator={validateCompletion}
        currentState={wizardState}
        onComplete={onComplete}
      />
    </div>
  );
}; 