import React from 'react';

interface SecurityLevelPickerProps {
  /** Minimum required security level (BSI recommendation) */
  minLevel: number;
  /** Currently selected security level */
  currentLevel: number;
  /** Handler for security level changes */
  onLevelChange: (level: number) => void;
}

/**
 * Security level selection component compliant with BSI TR-02102
 * Level 1: Basic security (password only)
 * Level 2: Medium security (2FA)
 * Level 3: High security (2FA + device binding)
 * Level 4: Very high security (2FA + device binding + hardware token)
 * Level 5: Maximum security (2FA + hardware security module + offline backup)
 */
export const SecurityLevelPicker: React.FC<SecurityLevelPickerProps> = ({
  minLevel,
  currentLevel,
  onLevelChange,
}) => {
  const securityLevels = [
    {
      level: 1,
      name: "Basissicherheit",
      description: "Passwortschutz (nicht BSI-konform für sensitive Daten)",
      features: ["Passwortschutz"],
    },
    {
      level: 2,
      name: "Mittlere Sicherheit",
      description: "Zwei-Faktor-Authentifizierung",
      features: ["Passwortschutz", "Zwei-Faktor-Authentifizierung"],
    },
    {
      level: 3,
      name: "Hohe Sicherheit",
      description: "Zwei-Faktor + Gerätebindung (BSI-Mindestanforderung)",
      features: ["Passwortschutz", "Zwei-Faktor-Authentifizierung", "Gerätebindung"],
    },
    {
      level: 4,
      name: "Sehr hohe Sicherheit",
      description: "2FA + Gerätebindung + Hardware-Token",
      features: ["Passwortschutz", "Zwei-Faktor-Authentifizierung", "Gerätebindung", "Hardware-Token"],
    },
    {
      level: 5,
      name: "Maximale Sicherheit",
      description: "2FA + HSM + Offline-Backup (BSI-Empfehlung für höchste Schutzstufe)",
      features: ["Passwortschutz", "Zwei-Faktor-Authentifizierung", "Gerätebindung", "Hardware-Sicherheitsmodul", "Verschlüsseltes Offline-Backup"],
    },
  ];

  return (
    <div className="security-level-picker">
      <p className="security-level-instruction">
        Wählen Sie eine Sicherheitsstufe (BSI-Empfehlung: mindestens Stufe {minLevel})
      </p>

      <div className="security-levels">
        {securityLevels.map((level) => (
          <div 
            key={level.level}
            className={`security-level-option ${currentLevel === level.level ? 'selected' : ''} ${level.level < minLevel ? 'below-minimum' : ''}`}
            onClick={() => onLevelChange(level.level)}
            role="radio"
            aria-checked={currentLevel === level.level}
            tabIndex={0}
            onKeyPress={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onLevelChange(level.level);
              }
            }}
          >
            <div className="level-header">
              <h4>{level.name}</h4>
              <span className="level-indicator">Stufe {level.level}</span>
            </div>
            
            <p>{level.description}</p>
            
            <ul className="feature-list">
              {level.features.map((feature, index) => (
                <li key={index}>{feature}</li>
              ))}
            </ul>
            
            {level.level < minLevel && (
              <div className="minimum-warning" aria-live="polite">
                <small>Nicht BSI-konform für diesen Anwendungsfall</small>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="current-selection">
        <p>
          Ausgewählte Sicherheitsstufe: {currentLevel > 0 
            ? securityLevels.find(l => l.level === currentLevel)?.name || 'Keine' 
            : 'Keine'}
        </p>
      </div>
    </div>
  );
}; 