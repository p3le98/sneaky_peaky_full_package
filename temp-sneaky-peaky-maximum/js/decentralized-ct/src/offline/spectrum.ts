/**
 * Spectrum Compliance Module
 * 
 * This module provides country-specific spectrum compliance information
 * for wireless communication.
 */

/**
 * Frequency band information
 */
interface FrequencyBand {
  /** Start frequency in MHz */
  start: number;
  /** End frequency in MHz */
  end: number;
  /** Maximum power in dBm */
  maxPower: number;
  /** Channel width in MHz */
  channelWidth: number;
  /** Allowed modulation types */
  allowedModulations: string[];
}

/**
 * Country-specific regulations
 */
interface CountryRegulations {
  /** Country code (ISO 3166-1 alpha-2) */
  countryCode: string;
  /** Allowed frequency bands */
  frequencyBands: FrequencyBand[];
  /** Maximum duty cycle in percent */
  maxDutyCycle: number;
  /** Maximum transmission duration in milliseconds */
  maxTxDuration: number;
  /** Minimum channel switching time in milliseconds */
  minChannelSwitchTime: number;
  /** Required listen-before-talk */
  lbtRequired: boolean;
  /** Required adaptive frequency agility */
  afaRequired: boolean;
}

/**
 * Spectrum compliance class
 */
export class SpectrumCompliance {
  private regulations: Map<string, CountryRegulations>;

  /**
   * Initialize the spectrum compliance module
   */
  constructor() {
    this.regulations = new Map();
    this.initializeRegulations();
  }

  /**
   * Initialize country regulations
   */
  private initializeRegulations(): void {
    // European Union (ETSI EN 300 220)
    this.regulations.set('EU', {
      countryCode: 'EU',
      frequencyBands: [
        {
          start: 863,
          end: 870,
          maxPower: 25,
          channelWidth: 0.2,
          allowedModulations: ['GFSK', 'O-QPSK', 'BPSK']
        }
      ],
      maxDutyCycle: 10,
      maxTxDuration: 4000,
      minChannelSwitchTime: 5,
      lbtRequired: true,
      afaRequired: true
    });

    // United States (FCC Part 15)
    this.regulations.set('US', {
      countryCode: 'US',
      frequencyBands: [
        {
          start: 902,
          end: 928,
          maxPower: 30,
          channelWidth: 0.5,
          allowedModulations: ['DSSS', 'FHSS', 'OFDM']
        }
      ],
      maxDutyCycle: 100,
      maxTxDuration: 400,
      minChannelSwitchTime: 0.4,
      lbtRequired: false,
      afaRequired: false
    });

    // Japan (ARIB STD-T108)
    this.regulations.set('JP', {
      countryCode: 'JP',
      frequencyBands: [
        {
          start: 920,
          end: 928,
          maxPower: 20,
          channelWidth: 0.2,
          allowedModulations: ['GFSK', 'O-QPSK']
        }
      ],
      maxDutyCycle: 10,
      maxTxDuration: 4000,
      minChannelSwitchTime: 5,
      lbtRequired: true,
      afaRequired: true
    });

    // China (SRRC)
    this.regulations.set('CN', {
      countryCode: 'CN',
      frequencyBands: [
        {
          start: 779,
          end: 787,
          maxPower: 10,
          channelWidth: 0.2,
          allowedModulations: ['GFSK']
        },
        {
          start: 470,
          end: 510,
          maxPower: 10,
          channelWidth: 0.2,
          allowedModulations: ['GFSK']
        }
      ],
      maxDutyCycle: 1,
      maxTxDuration: 1000,
      minChannelSwitchTime: 5,
      lbtRequired: true,
      afaRequired: true
    });
  }

  /**
   * Get regulations for a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns Country regulations
   */
  getRegulations(countryCode: string): CountryRegulations | null {
    return this.regulations.get(countryCode) || null;
  }

  /**
   * Check if frequency is allowed in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @param frequency Frequency in MHz
   * @returns True if frequency is allowed
   */
  isFrequencyAllowed(countryCode: string, frequency: number): boolean {
    const regulations = this.getRegulations(countryCode);
    if (!regulations) {
      return false;
    }

    return regulations.frequencyBands.some(band => 
      frequency >= band.start && frequency <= band.end
    );
  }

  /**
   * Check if modulation is allowed in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @param modulation Modulation type
   * @returns True if modulation is allowed
   */
  isModulationAllowed(countryCode: string, modulation: string): boolean {
    const regulations = this.getRegulations(countryCode);
    if (!regulations) {
      return false;
    }

    return regulations.frequencyBands.some(band =>
      band.allowedModulations.includes(modulation)
    );
  }

  /**
   * Get maximum allowed power for a frequency in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @param frequency Frequency in MHz
   * @returns Maximum power in dBm
   */
  getMaxPower(countryCode: string, frequency: number): number | null {
    const regulations = this.getRegulations(countryCode);
    if (!regulations) {
      return null;
    }

    const band = regulations.frequencyBands.find(band =>
      frequency >= band.start && frequency <= band.end
    );

    return band ? band.maxPower : null;
  }

  /**
   * Get channel width for a frequency in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @param frequency Frequency in MHz
   * @returns Channel width in MHz
   */
  getChannelWidth(countryCode: string, frequency: number): number | null {
    const regulations = this.getRegulations(countryCode);
    if (!regulations) {
      return null;
    }

    const band = regulations.frequencyBands.find(band =>
      frequency >= band.start && frequency <= band.end
    );

    return band ? band.channelWidth : null;
  }

  /**
   * Get maximum duty cycle for a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns Maximum duty cycle in percent
   */
  getMaxDutyCycle(countryCode: string): number | null {
    const regulations = this.getRegulations(countryCode);
    return regulations ? regulations.maxDutyCycle : null;
  }

  /**
   * Get maximum transmission duration for a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns Maximum transmission duration in milliseconds
   */
  getMaxTxDuration(countryCode: string): number | null {
    const regulations = this.getRegulations(countryCode);
    return regulations ? regulations.maxTxDuration : null;
  }

  /**
   * Get minimum channel switching time for a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns Minimum channel switching time in milliseconds
   */
  getMinChannelSwitchTime(countryCode: string): number | null {
    const regulations = this.getRegulations(countryCode);
    return regulations ? regulations.minChannelSwitchTime : null;
  }

  /**
   * Check if listen-before-talk is required in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns True if LBT is required
   */
  isLBTRequired(countryCode: string): boolean | null {
    const regulations = this.getRegulations(countryCode);
    return regulations ? regulations.lbtRequired : null;
  }

  /**
   * Check if adaptive frequency agility is required in a country
   * 
   * @param countryCode Country code (ISO 3166-1 alpha-2)
   * @returns True if AFA is required
   */
  isAFARequired(countryCode: string): boolean | null {
    const regulations = this.getRegulations(countryCode);
    return regulations ? regulations.afaRequired : null;
  }
} 