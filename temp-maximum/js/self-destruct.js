/**
 * Self-Destruct Module
 * 
 * This module implements secure data wiping when triggered by specific conditions.
 * It's part of the essential security tier and cannot be disabled.
 */

let isInitialized = false;
let config = {
  enabled: true,
  triggerPatterns: [
    "WIPE_ALL_DATA",
    "EMERGENCY_PURGE"
  ],
  secureWipeIterations: 3,
  wipeDelay: 500, // milliseconds
  notifyOnWipe: true
};

/**
 * Initialize the self-destruct system
 */
export async function initializeSelfDestruct() {
  if (isInitialized) return true;
  
  console.log('Initializing self-destruct system...');
  
  try {
    // Load configuration if it exists
    const storedConfig = await loadConfiguration();
    if (storedConfig) {
      config = { ...config, ...storedConfig };
    }
    
    isInitialized = true;
    
    console.log('Self-destruct system initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize self-destruct system:', error);
    return false;
  }
}

/**
 * Load configuration from storage
 */
async function loadConfiguration() {
  try {
    const data = await chrome.storage.local.get('selfDestructConfig');
    return data.selfDestructConfig || null;
  } catch (error) {
    console.error('Error loading self-destruct configuration:', error);
    return null;
  }
}

/**
 * Save configuration to storage
 */
async function saveConfiguration() {
  try {
    await chrome.storage.local.set({ selfDestructConfig: config });
    return true;
  } catch (error) {
    console.error('Error saving self-destruct configuration:', error);
    return false;
  }
}

/**
 * Execute data wiping
 */
async function executeDataWipe() {
  console.log('Executing data wipe...');
  
  try {
    // Wipe storage data
    await wipeStorageData();
    
    // Wipe key material
    await wipeKeyMaterial();
    
    // Wipe indexedDB
    await wipeIndexedDB();
    
    // Notify if configured
    if (config.notifyOnWipe) {
      notifyWipeComplete();
    }
    
    console.log('Data wipe completed successfully');
    return true;
  } catch (error) {
    console.error('Error during data wipe:', error);
    return false;
  }
}

/**
 * Wipe all storage data
 */
async function wipeStorageData() {
  console.log('Wiping storage data...');
  
  // Securely wipe by overwriting multiple times
  for (let i = 0; i < config.secureWipeIterations; i++) {
    // Generate random data
    const randomData = {};
    const keys = await chrome.storage.local.get();
    
    // Fill all existing keys with random data
    for (const key in keys) {
      const size = JSON.stringify(keys[key]).length;
      randomData[key] = generateRandomData(size);
    }
    
    // Write random data
    await chrome.storage.local.set(randomData);
    
    // Add delay between iterations
    await new Promise(resolve => setTimeout(resolve, config.wipeDelay));
  }
  
  // Finally clear everything
  await chrome.storage.local.clear();
  
  console.log('Storage data wiped');
}

/**
 * Wipe key material
 */
async function wipeKeyMaterial() {
  console.log('Wiping key material...');
  
  try {
    // Signal background script to wipe keys
    chrome.runtime.sendMessage({ action: 'deleteKeys' });
  } catch (error) {
    console.error('Error wiping key material:', error);
  }
  
  console.log('Key material wiped');
}

/**
 * Wipe IndexedDB data
 */
async function wipeIndexedDB() {
  console.log('Wiping IndexedDB data...');
  
  // Get all databases
  const databases = await indexedDB.databases();
  
  // Delete each database
  for (const db of databases) {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(db.name);
      request.onsuccess = resolve;
      request.onerror = reject;
    });
  }
  
  console.log('IndexedDB data wiped');
}

/**
 * Generate random data of specific size
 * 
 * @param {number} size - Size of data to generate
 * @returns {string} - Random data
 */
function generateRandomData(size) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const randomValues = new Uint8Array(size);
  crypto.getRandomValues(randomValues);
  
  let result = '';
  for (let i = 0; i < size; i++) {
    result += chars.charAt(randomValues[i] % chars.length);
  }
  
  return result;
}

/**
 * Notify user of completed wipe
 */
function notifyWipeComplete() {
  chrome.runtime.sendMessage({
    action: 'createNotification',
    notification: {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Data Wiped',
      message: 'All sensitive data has been securely erased.'
    }
  });
}

/**
 * Check if a message contains a self-destruct trigger
 * 
 * @param {string} message - Message to check
 * @returns {boolean} - Whether the message contains a trigger
 */
function containsTrigger(message) {
  if (!message || typeof message !== 'string') {
    return false;
  }
  
  message = message.toUpperCase();
  
  return config.triggerPatterns.some(pattern => message.includes(pattern.toUpperCase()));
}

/**
 * Handle messages related to self-destruct
 * 
 * @param {Object} request - The message request
 * @param {Object} sender - The message sender
 * @returns {Promise<Object|null>} - The response or null if not handled
 */
export async function handleSelfDestructMessage(request, sender) {
  if (!request || !request.action) {
    return null;
  }
  
  switch (request.action) {
    case 'selfDestruct.getConfig':
      return {
        success: true,
        config: { ...config }
      };
      
    case 'selfDestruct.updateConfig':
      if (request.config) {
        // Cannot disable self-destruct
        if (request.config.hasOwnProperty('enabled')) {
          delete request.config.enabled;
        }
        
        config = { ...config, ...request.config };
        const saved = await saveConfiguration();
        return { success: saved };
      }
      return { success: false, error: 'No configuration provided' };
      
    case 'selfDestruct.trigger':
      if (request.confirm === 'YES_I_AM_SURE') {
        await executeDataWipe();
        return { success: true };
      }
      return { success: false, error: 'Confirmation not provided' };
      
    default:
      // Check if any message field contains a trigger
      if (request.message && containsTrigger(request.message)) {
        await executeDataWipe();
        return { success: true, action: 'wipe_executed' };
      }
      
      return null; // Not a self-destruct message 
  }
} 