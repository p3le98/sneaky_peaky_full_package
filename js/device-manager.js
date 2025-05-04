/**
 * Device Manager Module
 * Handles device-specific secrets and device binding
 */

import { subtle } from 'crypto';

// Constants
const DEVICE_SECRET_LENGTH = 32; // 256 bits
const DEVICE_ID_LENGTH = 16; // 128 bits

/**
 * Generates a cryptographically secure random device secret
 * @returns {Promise<Uint8Array>} The device secret
 */
async function generateDeviceSecret() {
  const secret = new Uint8Array(DEVICE_SECRET_LENGTH);
  crypto.getRandomValues(secret);
  return secret;
}

/**
 * Generates a device ID from a device secret
 * @param {Uint8Array} deviceSecret - The device secret
 * @returns {Promise<string>} The device ID
 */
async function generateDeviceId(deviceSecret) {
  const hash = await subtle.digest('SHA-256', deviceSecret);
  return Array.from(new Uint8Array(hash))
    .slice(0, DEVICE_ID_LENGTH)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Binds a user parameter to a device secret
 * @param {string} userParameter - The user's parameter
 * @param {Uint8Array} deviceSecret - The device secret
 * @returns {Promise<string>} The device binding hash
 */
async function createDeviceBinding(userParameter, deviceSecret) {
  const encoder = new TextEncoder();
  const parameterBytes = encoder.encode(userParameter);
  
  // Combine parameter and device secret
  const combined = new Uint8Array(parameterBytes.length + deviceSecret.length);
  combined.set(parameterBytes);
  combined.set(deviceSecret, parameterBytes.length);
  
  // Hash the combination
  const hash = await subtle.digest('SHA-256', combined);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verifies a device binding
 * @param {string} userParameter - The user's parameter
 * @param {Uint8Array} deviceSecret - The device secret
 * @param {string} bindingHash - The stored binding hash
 * @returns {Promise<boolean>} Whether the binding is valid
 */
async function verifyDeviceBinding(userParameter, deviceSecret, bindingHash) {
  const newBinding = await createDeviceBinding(userParameter, deviceSecret);
  return newBinding === bindingHash;
}

/**
 * Device Manager Class
 */
class DeviceManager {
  constructor() {
    this.deviceSecret = null;
    this.deviceId = null;
    this.bindingHash = null;
  }

  /**
   * Initializes the device manager
   * @returns {Promise<void>}
   */
  async initialize() {
    // Try to load existing device secret
    const storedSecret = await this.loadDeviceSecret();
    
    if (storedSecret) {
      this.deviceSecret = storedSecret;
      this.deviceId = await generateDeviceId(storedSecret);
    } else {
      // Generate new device secret
      this.deviceSecret = await generateDeviceSecret();
      this.deviceId = await generateDeviceId(this.deviceSecret);
      await this.saveDeviceSecret();
    }
  }

  /**
   * Loads the device secret from storage
   * @returns {Promise<Uint8Array|null>} The device secret or null if not found
   */
  async loadDeviceSecret() {
    try {
      const stored = await chrome.storage.local.get('deviceSecret');
      if (stored.deviceSecret) {
        return new Uint8Array(Object.values(stored.deviceSecret));
      }
    } catch (error) {
      console.error('Failed to load device secret:', error);
    }
    return null;
  }

  /**
   * Saves the device secret to storage
   * @returns {Promise<void>}
   */
  async saveDeviceSecret() {
    try {
      await chrome.storage.local.set({
        deviceSecret: Array.from(this.deviceSecret)
      });
    } catch (error) {
      console.error('Failed to save device secret:', error);
    }
  }

  /**
   * Creates a new device binding with a user parameter
   * @param {string} userParameter - The user's parameter
   * @returns {Promise<string>} The binding hash
   */
  async createBinding(userParameter) {
    this.bindingHash = await createDeviceBinding(userParameter, this.deviceSecret);
    return this.bindingHash;
  }

  /**
   * Verifies a device binding
   * @param {string} userParameter - The user's parameter
   * @returns {Promise<boolean>} Whether the binding is valid
   */
  async verifyBinding(userParameter) {
    if (!this.bindingHash) {
      return false;
    }
    return verifyDeviceBinding(userParameter, this.deviceSecret, this.bindingHash);
  }

  /**
   * Gets the current device ID
   * @returns {string} The device ID
   */
  getDeviceId() {
    return this.deviceId;
  }
}

export const deviceManager = new DeviceManager(); 