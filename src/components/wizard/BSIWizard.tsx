import React, { useState, useEffect } from 'react';

interface WizardStep {
  title: string;
  content: React.ReactNode;
  bsiRef?: string;
  legalNote?: string;
}

interface BSIWizardProps {
  /** Title of the wizard */
  title: string;
  /** Steps for the wizard process */
  steps: WizardStep[];
  /** Function to validate if wizard can be completed */
  completionValidator: (state: any) => boolean;
  /** Current state of the wizard */
  currentState: any;
  /** Handler for wizard completion */
  onComplete: () => void;
}

/**
 * BSI-compliant wizard component for guided processes
 */
export const BSIWizard: React.FC<BSIWizardProps> = ({
  title,
  steps,
  completionValidator,
  currentState,
  onComplete
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [canComplete, setCanComplete] = useState(false);

  // Evaluate if the wizard can be completed
  useEffect(() => {
    setCanComplete(completionValidator(currentState));
  }, [currentState, completionValidator]);

  const goToNextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const goToPreviousStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    if (canComplete) {
      onComplete();
    }
  };

  return (
    <div className="bsi-wizard" role="dialog" aria-labelledby="wizard-title">
      <div className="bsi-wizard-header">
        <h2 id="wizard-title">{title}</h2>
        <div className="bsi-wizard-progress">
          {steps.map((_, index) => (
            <div 
              key={index}
              className={`progress-step ${index === currentStep ? 'active' : ''} ${index < currentStep ? 'completed' : ''}`}
              aria-current={index === currentStep ? 'step' : undefined}
            />
          ))}
        </div>
      </div>

      <div className="bsi-wizard-content">
        <h3>{steps[currentStep].title}</h3>
        <div className="step-content">
          {steps[currentStep].content}
        </div>

        {steps[currentStep].bsiRef && (
          <div className="bsi-reference" aria-live="polite">
            <small>Gemäß {steps[currentStep].bsiRef}</small>
          </div>
        )}

        {steps[currentStep].legalNote && (
          <div className="legal-notice" aria-live="polite">
            <small>Hinweis: {steps[currentStep].legalNote}</small>
          </div>
        )}
      </div>

      <div className="bsi-wizard-actions">
        <button 
          type="button"
          onClick={goToPreviousStep}
          disabled={currentStep === 0}
          aria-label="Zurück zum vorherigen Schritt"
          className="previous-button"
        >
          Zurück
        </button>
        
        {currentStep < steps.length - 1 ? (
          <button 
            type="button"
            onClick={goToNextStep}
            className="next-button"
            aria-label="Weiter zum nächsten Schritt"
          >
            Weiter
          </button>
        ) : (
          <button 
            type="button"
            onClick={handleComplete}
            disabled={!canComplete}
            className="complete-button"
            aria-label="Konfiguration abschließen"
          >
            Abschließen
          </button>
        )}
      </div>
    </div>
  );
}; 