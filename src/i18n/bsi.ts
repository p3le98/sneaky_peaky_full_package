import { format } from 'date-fns-tz';

export const BSI_WARNINGS = {
  de: {
    pqc: "Post-Quanten-Kryptographie aktiv (BSI TR-02102)",
    tor: "Anonymes Routing über Tor-Netzwerk",
    dateFormat: "dd.MM.yyyy HH:mm:ss 'Uhr'",
    timeZone: "Europe/Berlin"
  },
  en: {
    pqc: "Post-quantum crypto active (BSI TR-02102)",
    tor: "Anonymous routing via Tor network",
    dateFormat: "MM/dd/yyyy hh:mm:ss a",
    timeZone: "UTC"
  }
};

export const BSI_DATE_FORMATS = {
  de: {
    full: {
      dateStyle: 'full' as const,
      timeStyle: 'long' as const,
      timeZone: 'Europe/Berlin'
    },
    short: {
      dateStyle: 'short' as const,
      timeStyle: 'short' as const,
      timeZone: 'Europe/Berlin'
    }
  },
  en: {
    full: {
      dateStyle: 'full' as const,
      timeStyle: 'long' as const,
      timeZone: 'UTC'
    },
    short: {
      dateStyle: 'short' as const,
      timeStyle: 'short' as const,
      timeZone: 'UTC'
    }
  }
};

export function formatBSIDate(date: Date, locale: 'de' | 'en' = 'de', formatType: 'full' | 'short' = 'full'): string {
  const formatter = new Intl.DateTimeFormat(
    locale === 'de' ? 'de-DE' : 'en-US',
    BSI_DATE_FORMATS[locale][formatType]
  );
  return formatter.format(date);
}

export function formatBSIDateWithTZ(date: Date, locale: 'de' | 'en' = 'de'): string {
  return format(date, BSI_WARNINGS[locale].dateFormat, {
    timeZone: BSI_WARNINGS[locale].timeZone
  });
} 