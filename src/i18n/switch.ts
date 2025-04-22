import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { DE } from './de';
import { EN } from './en';

export type Language = 'de' | 'en';

export class LanguageManager {
    private static instance: LanguageManager;
    private currentLanguage: Language;
    private readonly auditor: BsiAuditor;
    private readonly defaultLanguage: Language = 'de';

    private constructor() {
        this.auditor = new BsiAuditor();
        // Get language from user preferences or default to German
        this.currentLanguage = this.getStoredLanguage() || this.defaultLanguage;
    }

    public static getInstance(): LanguageManager {
        if (!LanguageManager.instance) {
            LanguageManager.instance = new LanguageManager();
        }
        return LanguageManager.instance;
    }

    /**
     * Gets the current language strings
     */
    public getStrings(): typeof DE {
        return this.currentLanguage === 'de' ? DE : EN;
    }

    /**
     * Switches the language
     * @param language The new language
     */
    public async switchLanguage(language: Language): Promise<void> {
        try {
            // Log language switch for compliance
            await this.auditor.logOperation(
                'MODIFICATION' as AuditOperationType,
                'LanguageManager',
                'switchLanguage',
                { from: this.currentLanguage, to: language }
            );

            // Store the new language
            this.storeLanguage(language);
            this.currentLanguage = language;

            // Update UI language
            document.documentElement.lang = language;
        } catch (error) {
            console.error('Language switch failed:', error);
            throw error;
        }
    }

    /**
     * Gets the stored language from localStorage
     */
    private getStoredLanguage(): Language | null {
        const stored = localStorage.getItem('language');
        return (stored === 'de' || stored === 'en') ? stored : null;
    }

    /**
     * Stores the language in localStorage
     * @param language The language to store
     */
    private storeLanguage(language: Language): void {
        localStorage.setItem('language', language);
    }

    /**
     * Gets the current language
     */
    public getCurrentLanguage(): Language {
        return this.currentLanguage;
    }

    /**
     * Checks if the current language is German
     */
    public isGerman(): boolean {
        return this.currentLanguage === 'de';
    }
} 