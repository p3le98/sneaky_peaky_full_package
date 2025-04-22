/**
 * Validates user age according to JMStV requirements
 * @param birthDate - User's birth date in ISO format (YYYY-MM-DD)
 * @param minAge - Minimum required age
 * @returns Promise<boolean> - Whether user meets age requirement
 */
export async function validateAge(birthDate: string, minAge: number): Promise<boolean> {
  if (!birthDate) return false;
  
  const birth = new Date(birthDate);
  const today = new Date();
  
  // Calculate age
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age >= minAge;
}

/**
 * Checks if user has already been age-verified
 * @returns boolean - Whether user has valid age verification
 */
export function isAgeVerified(): boolean {
  const cookies = document.cookie.split(';');
  return cookies.some(cookie => 
    cookie.trim().startsWith('ageVerified=') && 
    cookie.includes('true')
  );
} 