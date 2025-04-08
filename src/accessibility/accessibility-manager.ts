import { EventEmitter } from 'events';

interface AccessibilityPreferences {
    contrastRatio: number;
    fontSize: number;
    reducedMotion: boolean;
    reducedTransparency: boolean;
    highContrast: boolean;
}

export class AccessibilityManager extends EventEmitter {
    private static readonly DEFAULT_PREFERENCES: AccessibilityPreferences = {
        contrastRatio: 1.0,
        fontSize: 16,
        reducedMotion: false,
        reducedTransparency: false,
        highContrast: false
    };

    private preferences: AccessibilityPreferences;
    private mediaQueryListeners: Map<string, MediaQueryList>;
    private rootElement: HTMLElement;

    constructor(rootElement: HTMLElement) {
        super();
        this.rootElement = rootElement;
        this.preferences = { ...AccessibilityManager.DEFAULT_PREFERENCES };
        this.mediaQueryListeners = new Map();
        this.initializeMediaQueries();
        this.initializePreferences();
    }

    private initializeMediaQueries(): void {
        const queries = {
            reducedMotion: '(prefers-reduced-motion: reduce)',
            reducedTransparency: '(prefers-reduced-transparency: reduce)',
            highContrast: '(forced-colors: active)'
        };

        Object.entries(queries).forEach(([key, query]) => {
            const mql = window.matchMedia(query);
            this.mediaQueryListeners.set(key, mql);
            mql.addEventListener('change', () => this.updatePreferences());
        });
    }

    private initializePreferences(): void {
        // Load saved preferences from localStorage
        const savedPrefs = localStorage.getItem('accessibilityPreferences');
        if (savedPrefs) {
            try {
                this.preferences = {
                    ...this.preferences,
                    ...JSON.parse(savedPrefs)
                };
            } catch (error) {
                console.warn('Failed to load accessibility preferences:', error);
            }
        }

        // Apply initial preferences
        this.updatePreferences();
    }

    private updatePreferences(): void {
        // Update from media queries
        this.preferences.reducedMotion = this.mediaQueryListeners.get('reducedMotion')?.matches ?? false;
        this.preferences.reducedTransparency = this.mediaQueryListeners.get('reducedTransparency')?.matches ?? false;
        this.preferences.highContrast = this.mediaQueryListeners.get('highContrast')?.matches ?? false;

        // Apply preferences to root element
        this.rootElement.style.setProperty('--contrast-ratio', this.preferences.contrastRatio.toString());
        this.rootElement.style.setProperty('--font-size', `${this.preferences.fontSize}px`);
        
        if (this.preferences.reducedMotion) {
            this.rootElement.classList.add('reduced-motion');
        } else {
            this.rootElement.classList.remove('reduced-motion');
        }

        // Save preferences
        localStorage.setItem('accessibilityPreferences', JSON.stringify(this.preferences));
        
        // Emit change event
        this.emit('preferencesChanged', this.preferences);
    }

    public setContrastRatio(ratio: number): void {
        this.preferences.contrastRatio = Math.max(1.0, Math.min(2.0, ratio));
        this.updatePreferences();
    }

    public setFontSize(size: number): void {
        this.preferences.fontSize = Math.max(12, Math.min(24, size));
        this.updatePreferences();
    }

    public announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
        const liveRegion = document.createElement('div');
        liveRegion.setAttribute('aria-live', priority);
        liveRegion.setAttribute('role', 'status');
        liveRegion.classList.add('sr-only');
        liveRegion.textContent = message;
        
        document.body.appendChild(liveRegion);
        setTimeout(() => liveRegion.remove(), 1000);
    }

    public getPreferences(): AccessibilityPreferences {
        return { ...this.preferences };
    }
} 