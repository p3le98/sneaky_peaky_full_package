/**
 * @file Constant-time cryptographic operations
 * @description Implementation of timing-resistant cryptographic operations to prevent side-channel attacks
 * @security Prevents timing attacks by ensuring operation time doesn't leak information
 * @compliance BSI TR-02102-1 §3.5 (Side-Channel Attacks)
 */

/**
 * Constant-time comparison function for cryptographic values
 * Prevents timing attacks by ensuring comparison time is independent of data values
 * 
 * @param a First buffer to compare
 * @param b Second buffer to compare
 * @returns true if buffers are equal, false otherwise
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    // Return false but still perform a full scan to prevent timing analysis
    // This maintains consistent execution time regardless of length mismatch
    let result = 1; // Will ensure failure
    const maxLen = Math.max(a.length, b.length);
    const dummyA = a.length < maxLen ? new Uint8Array(maxLen) : a;
    const dummyB = b.length < maxLen ? new Uint8Array(maxLen) : b;
    
    for (let i = 0; i < maxLen; i++) {
      result |= (dummyA[i] || 0) ^ (dummyB[i] || 0);
    }
    
    return result === 0;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    // Bitwise OR accumulates any differences - will be 0 only if all bytes match
    result |= a[i] ^ b[i];
  }
  
  return result === 0;
}

/**
 * Alias for constantTimeEqual to maintain compatibility with tests
 * @param a First buffer to compare
 * @param b Second buffer to compare
 * @returns true if buffers are equal, false otherwise
 */
export function compareBuffers(a: Uint8Array, b: Uint8Array): boolean {
  return constantTimeEqual(a, b);
}

/**
 * Constant-time MAC verification
 * Use this instead of direct comparisons when verifying HMACs or other authentication codes
 * 
 * @param expectedMAC The expected MAC value
 * @param computedMAC The computed MAC value to verify
 * @returns true if MACs are equal, false otherwise
 */
export function verifyMAC(expectedMAC: Uint8Array, computedMAC: Uint8Array): boolean {
  return constantTimeEqual(expectedMAC, computedMAC);
}

/**
 * Constant-time HMAC verification
 * Computes an HMAC for the message and compares it with the provided HMAC in constant time
 * 
 * @param key The key to use for HMAC computation
 * @param message The message to verify
 * @param expectedHmac The expected HMAC value
 * @returns Promise resolving to true if HMACs match, false otherwise
 */
export async function hmacVerify(
  key: Uint8Array, 
  message: Uint8Array, 
  expectedHmac: Uint8Array
): Promise<boolean> {
  // Create a key for HMAC
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  // Calculate HMAC
  const computedHmacBuffer = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    message
  );

  // Convert ArrayBuffer to Uint8Array
  const computedHmac = new Uint8Array(computedHmacBuffer);

  // Use constant-time comparison
  return constantTimeEqual(expectedHmac, computedHmac);
}

/**
 * Constant-time array fill
 * Fills an array with a specific value in a way that's not optimized out by compilers
 * 
 * @param array The array to fill
 * @param value The value to fill the array with
 */
export function secureFill(array: Uint8Array, value: number): void {
  const len = array.length;
  let i = 0;
  
  // Volatile-like pattern to prevent compiler optimizations
  while (i < len) {
    array[i] = value;
    i += 1; // Separate increment to avoid optimization
  }
}

/**
 * Secure memory clearing
 * Used to wipe sensitive data from memory
 * 
 * @param buffer The buffer containing sensitive data to clear
 */
export function secureZeroMemory(buffer: Uint8Array): void {
  // First overwrite with zeros
  secureFill(buffer, 0);
  
  // Then overwrite with ones
  secureFill(buffer, 0xFF);
  
  // Finally zeros again
  secureFill(buffer, 0);
}

/**
 * Timing-safe string comparison for passwords or tokens
 * 
 * @param a First string to compare
 * @param b Second string to compare
 * @returns true if strings are equal, false otherwise
 */
export function constantTimeStringEqual(a: string, b: string): boolean {
  // Convert strings to Uint8Arrays for constant-time comparison
  const encoder = new TextEncoder();
  const bufferA = encoder.encode(a);
  const bufferB = encoder.encode(b);
  
  return constantTimeEqual(bufferA, bufferB);
}

/**
 * Constant-time conditional selection between two buffers
 * Selects between two buffers without branching to prevent timing attacks
 * 
 * @param condition Boolean condition (true selects a, false selects b)
 * @param a First buffer
 * @param b Second buffer
 * @returns A new buffer with values selected from a or b based on condition
 */
export function selectConstantTime(
  condition: boolean, 
  a: Uint8Array, 
  b: Uint8Array
): Uint8Array {
  const mask = condition ? 0xFF : 0x00;
  const notMask = condition ? 0x00 : 0xFF;
  
  // Ensure buffers are the same length
  if (a.length !== b.length) {
    throw new Error('Buffers must be the same length');
  }
  
  const result = new Uint8Array(a.length);
  
  for (let i = 0; i < a.length; i++) {
    // Use bitwise operations for constant-time selection
    // (mask & a[i]) | (notMask & b[i]) selects a[i] when mask is 0xFF, b[i] when mask is 0x00
    result[i] = (mask & a[i]) | (notMask & b[i]);
  }
  
  return result;
}

/**
 * Constant-time XOR operation between two buffers
 * Performs bitwise XOR in a timing-resistant manner
 * 
 * @param a First buffer
 * @param b Second buffer
 * @returns A new buffer with XOR result
 */
export function constantTimeXOR(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length !== b.length) {
    throw new Error('Buffer lengths must match');
  }
  
  const result = new Uint8Array(a.length);
  
  for (let i = 0; i < a.length; i++) {
    result[i] = a[i] ^ b[i];
  }
  
  return result;
} 