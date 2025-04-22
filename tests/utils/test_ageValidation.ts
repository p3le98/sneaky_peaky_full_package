import { validateAge, isAgeVerified } from '../../src/utils/ageValidation';

describe('Age Validation', () => {
  beforeEach(() => {
    // Clear cookies before each test
    document.cookie = 'ageVerified=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  });

  describe('validateAge', () => {
    it('should return true for users above minimum age', async () => {
      const birthDate = '2000-01-01';
      const minAge = 16;
      const result = await validateAge(birthDate, minAge);
      expect(result).toBe(true);
    });

    it('should return false for users below minimum age', async () => {
      const birthDate = '2010-01-01';
      const minAge = 16;
      const result = await validateAge(birthDate, minAge);
      expect(result).toBe(false);
    });

    it('should return false for invalid birth date', async () => {
      const birthDate = '';
      const minAge = 16;
      const result = await validateAge(birthDate, minAge);
      expect(result).toBe(false);
    });

    it('should handle edge case of birthday today', async () => {
      const today = new Date();
      const birthYear = today.getFullYear() - 16;
      const birthDate = `${birthYear}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const minAge = 16;
      const result = await validateAge(birthDate, minAge);
      expect(result).toBe(true);
    });
  });

  describe('isAgeVerified', () => {
    it('should return true when age verification cookie exists', () => {
      document.cookie = 'ageVerified=true; max-age=86400; secure; samesite=strict';
      expect(isAgeVerified()).toBe(true);
    });

    it('should return false when age verification cookie does not exist', () => {
      expect(isAgeVerified()).toBe(false);
    });

    it('should return false when age verification cookie is false', () => {
      document.cookie = 'ageVerified=false; max-age=86400; secure; samesite=strict';
      expect(isAgeVerified()).toBe(false);
    });
  });
}); 