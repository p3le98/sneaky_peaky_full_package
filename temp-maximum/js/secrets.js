/**
 * Secrets.js - A JavaScript implementation of Shamir's Secret Sharing
 * Simplified for Sneaky Peaky extension
 * 
 * Based on the original by Alexander Stetsyuk
 * Modified for performance and integration with Sneaky Peaky extension
 */

// Library initialization flag
let initialized = false;

// Prime number used for finite field arithmetic (2^127 - 1, a Mersenne prime)
const PRIME = BigInt('0x7fffffffffffffffffffffffffffffff');

// Constructor functions
const BigInteger = {
  create: function(value) {
    return BigInt(value);
  }
};

/**
 * Initialize the library
 */
export function init() {
  if (initialized) return;
  initialized = true;
}

/**
 * Generate a random polynomial of degree (threshold-1)
 * @param {BigInt} secret - The secret to share
 * @param {number} threshold - The number of shares required to reconstruct
 * @returns {Array<BigInt>} - The polynomial coefficients
 */
function generatePolynomial(secret, threshold) {
  const coef = new Array(threshold);
  coef[0] = secret;
  
  // Generate random coefficients
  for (let i = 1; i < threshold; i++) {
    coef[i] = randomBigInt();
  }
  
  return coef;
}

/**
 * Generate a random BigInt less than PRIME
 * @returns {BigInt} - Random BigInt
 */
function randomBigInt() {
  // Generate 16 random bytes (128 bits)
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  
  // Convert to hex string
  let hexString = '0x';
  bytes.forEach(byte => {
    hexString += byte.toString(16).padStart(2, '0');
  });
  
  // Convert to BigInt and ensure it's less than PRIME
  return BigInt(hexString) % PRIME;
}

/**
 * Evaluate the polynomial at point x
 * @param {Array<BigInt>} polynomial - The polynomial coefficients
 * @param {BigInt} x - The point to evaluate
 * @returns {BigInt} - The result
 */
function evaluatePolynomial(polynomial, x) {
  let result = BigInt(0);
  
  for (let i = polynomial.length - 1; i >= 0; i--) {
    result = (result * x + polynomial[i]) % PRIME;
  }
  
  return result;
}

/**
 * Convert a string to a BigInt
 * @param {string} str - Input string
 * @returns {BigInt} - BigInt representation
 */
function stringToBigInt(str) {
  return BigInt('0x' + str);
}

/**
 * Convert a BigInt to a hex string with padding
 * @param {BigInt} num - Input BigInt
 * @returns {string} - Hex string
 */
function bigIntToString(num) {
  // Remove '0x' prefix and ensure even length
  let hexStr = num.toString(16);
  if (hexStr.length % 2 !== 0) {
    hexStr = '0' + hexStr;
  }
  return hexStr;
}

/**
 * Split a secret into multiple shares
 * @param {string} secret - The secret to share (hex string)
 * @param {number} numShares - Total number of shares to generate
 * @param {number} threshold - Number of shares required to reconstruct
 * @returns {Array<string>} - Array of shares
 */
export function share(secret, numShares, threshold) {
  if (!initialized) init();
  
  if (numShares < threshold) {
    throw new Error('Number of shares must be greater than or equal to threshold');
  }
  
  // Convert secret hex to BigInt
  const secretBigInt = stringToBigInt(secret);
  
  // Generate random polynomial
  const polynomial = generatePolynomial(secretBigInt, threshold);
  
  // Generate shares
  const shares = [];
  for (let i = 1; i <= numShares; i++) {
    const x = BigInt(i);
    const y = evaluatePolynomial(polynomial, x);
    
    // Format: index-share
    const share = `${i.toString(16).padStart(2, '0')}-${bigIntToString(y)}`;
    shares.push(share);
  }
  
  return shares;
}

/**
 * Combine shares to reconstruct the secret
 * @param {Array<string>} shares - Array of shares
 * @returns {string} - The original secret (hex string)
 */
export function combine(shares) {
  if (!initialized) init();
  
  if (!shares || shares.length === 0) {
    throw new Error('No shares provided');
  }
  
  const points = [];
  
  // Parse shares
  for (const share of shares) {
    const [indexStr, valueStr] = share.split('-');
    if (!indexStr || !valueStr) {
      throw new Error('Invalid share format');
    }
    
    const x = BigInt(parseInt(indexStr, 16));
    const y = stringToBigInt(valueStr);
    
    points.push({ x, y });
  }
  
  // Use Lagrange interpolation to reconstruct the secret
  const secret = lagrangeInterpolation(points, BigInt(0));
  
  return bigIntToString(secret);
}

/**
 * Lagrange interpolation at point 0
 * @param {Array<{x: BigInt, y: BigInt}>} points - The points to interpolate
 * @param {BigInt} x - The point to evaluate (typically 0 for secret sharing)
 * @returns {BigInt} - The interpolated value
 */
function lagrangeInterpolation(points, x) {
  let result = BigInt(0);
  
  for (let i = 0; i < points.length; i++) {
    let term = points[i].y;
    
    for (let j = 0; j < points.length; j++) {
      if (i !== j) {
        // Calculate li(x) for the Lagrange basis polynomial
        const num = (x - points[j].x) % PRIME;
        const denom = (points[i].x - points[j].x) % PRIME;
        
        // Calculate the modular inverse for division in finite field
        const denomInverse = modInverse(denom);
        
        term = (term * ((num * denomInverse) % PRIME)) % PRIME;
      }
    }
    
    result = (result + term) % PRIME;
    if (result < BigInt(0)) {
      result += PRIME;
    }
  }
  
  return result;
}

/**
 * Calculate the modular inverse using Extended Euclidean Algorithm
 * @param {BigInt} a - The number to find inverse for
 * @returns {BigInt} - Modular inverse of a under PRIME
 */
function modInverse(a) {
  if (a < BigInt(0)) {
    a = (a % PRIME) + PRIME;
  }
  
  let [old_r, r] = [a, PRIME];
  let [old_s, s] = [BigInt(1), BigInt(0)];
  
  while (r !== BigInt(0)) {
    const quotient = old_r / r;
    [old_r, r] = [r, old_r - quotient * r];
    [old_s, s] = [s, old_s - quotient * s];
  }
  
  // If old_r > 1, a is not invertible
  if (old_r > BigInt(1)) {
    throw new Error('Modular inverse does not exist');
  }
  
  if (old_s < BigInt(0)) {
    old_s += PRIME;
  }
  
  return old_s;
} 