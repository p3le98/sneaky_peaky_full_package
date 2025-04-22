import { LocalizedStrings } from './de';

interface BITVRequirements {
    minLength: number;
    maxLength: number;
    requiredKeywords: string[];
    prohibitedKeywords: string[];
}

const BITV_RULES: Record<keyof LocalizedStrings['a11y'], BITVRequirements> = {
    encryptButton: {
        minLength: 10,
        maxLength: 100,
        requiredKeywords: ['verschlüsseln'],
        prohibitedKeywords: []
    },
    decryptButton: {
        minLength: 10,
        maxLength: 100,
        requiredKeywords: ['entschlüsseln'],
        prohibitedKeywords: []
    },
    keyStrength: {
        minLength: 5,
        maxLength: 50,
        requiredKeywords: ['Schlüsselstärke'],
        prohibitedKeywords: []
    },
    contactList: {
        minLength: 5,
        maxLength: 50,
        requiredKeywords: ['Kontakte'],
        prohibitedKeywords: []
    },
    backupProgress: {
        minLength: 5,
        maxLength: 50,
        requiredKeywords: ['Sicherung'],
        prohibitedKeywords: []
    },
    emergencyButton: {
        minLength: 10,
        maxLength: 100,
        requiredKeywords: ['NOTFALL', 'löschen'],
        prohibitedKeywords: []
    }
};

export function verifyBITV(strings: LocalizedStrings): void {
    const errors: string[] = [];

    // Check each accessibility string
    Object.entries(strings.a11y).forEach(([key, value]) => {
        const rules = BITV_RULES[key as keyof typeof strings.a11y];
        if (!rules) return;

        // Check length requirements
        if (value.length < rules.minLength) {
            errors.push(`String too short for ${key}: ${value}`);
        }
        if (value.length > rules.maxLength) {
            errors.push(`String too long for ${key}: ${value}`);
        }

        // Check required keywords
        rules.requiredKeywords.forEach(keyword => {
            if (!value.includes(keyword)) {
                errors.push(`Missing required keyword '${keyword}' in ${key}`);
            }
        });

        // Check prohibited keywords
        rules.prohibitedKeywords.forEach(keyword => {
            if (value.includes(keyword)) {
                errors.push(`Contains prohibited keyword '${keyword}' in ${key}`);
            }
        });
    });

    // Check crisis mode strings
    if (!strings.crisis.title.includes('NOTFALL')) {
        errors.push('Crisis title must include "NOTFALL"');
    }
    if (!strings.crisis.action.includes('löschen')) {
        errors.push('Crisis action must include "löschen"');
    }
    if (!strings.crisis.warning.includes('TKG')) {
        errors.push('Crisis warning must reference TKG');
    }

    if (errors.length > 0) {
        throw new Error(`BITV 2.0 compliance errors:\n${errors.join('\n')}`);
    }
} 