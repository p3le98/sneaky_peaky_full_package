import { expect } from 'chai';
import { BSI_WARNINGS, formatBSIDate, formatBSIDateWithTZ } from '../../src/i18n/bsi';

describe('BSI i18n', () => {
  describe('Warnings', () => {
    it('should have correct German warnings', () => {
      expect(BSI_WARNINGS.de.pqc).to.equal('Post-Quanten-Kryptographie aktiv (BSI TR-02102)');
      expect(BSI_WARNINGS.de.tor).to.equal('Anonymes Routing über Tor-Netzwerk');
    });

    it('should have correct English warnings', () => {
      expect(BSI_WARNINGS.en.pqc).to.equal('Post-quantum crypto active (BSI TR-02102)');
      expect(BSI_WARNINGS.en.tor).to.equal('Anonymous routing via Tor network');
    });
  });

  describe('Date Formatting', () => {
    const testDate = new Date('2024-04-11T12:00:00Z');

    it('should format dates in German style', () => {
      const formattedDate = formatBSIDate(testDate, 'de');
      expect(formattedDate).to.include('Donnerstag');
      expect(formattedDate).to.include('12:00:00');
      expect(formattedDate).to.include('MESZ');
    });

    it('should format dates in English style', () => {
      const formattedDate = formatBSIDate(testDate, 'en');
      expect(formattedDate).to.include('Thursday');
      expect(formattedDate).to.include('12:00:00');
      expect(formattedDate).to.include('GMT');
    });

    it('should format dates with timezone in German style', () => {
      const formattedDate = formatBSIDateWithTZ(testDate, 'de');
      expect(formattedDate).to.match(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2} Uhr$/);
    });

    it('should format dates with timezone in English style', () => {
      const formattedDate = formatBSIDateWithTZ(testDate, 'en');
      expect(formattedDate).to.match(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} [AP]M$/);
    });
  });
}); 