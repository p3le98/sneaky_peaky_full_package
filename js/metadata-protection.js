/**
 * Metadata Protection Module
 * 
 * This module provides protection for email metadata including
 * subject lines, headers, and timing patterns.
 */

// Metadata protection configuration
const METADATA_PROTECTION_CONFIG = {
  subjectLineFormat: [
    'Meeting Notes: {id}',
    'Project Update: {id}',
    'Document Review: {id}',
    'Follow-up: {id}',
    'Quick Question: {id}',
    'Information Request: {id}',
    'Schedule Change: {id}',
    'Team Update: {id}',
    'Action Items: {id}',
    'Status Report: {id}'
  ],
  timeVarianceMinutes: {
    min: 5,
    max: 30,
    distribution: 'normal' // 'normal' or 'uniform'
  },
  headerObfuscation: {
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    ],
    messageIdDomains: [
      'mail.example.com',
      'smtp.example.org',
      'mail.example.net',
      'smtp.example.com',
      'mx.example.com',
      'mail.example.co.uk',
      'smtp.example.de',
      'mail.example.fr'
    ],
    removeHeaders: [
      'X-Mailer',
      'X-Originating-IP',
      'X-Forwarded-For',
      'X-Forwarded-Proto',
      'X-Forwarded-Host',
      'X-Forwarded-Server',
      'X-Forwarded-By',
      'X-Forwarded-For-IP',
      'X-Forwarded-For-Proto',
      'X-Forwarded-For-Host'
    ]
  },
  dummyTraffic: {
    enabled: false,
    intervalMinutes: 60,
    maxEmailsPerInterval: 3,
    coverTextSources: [
      'The quick brown fox jumps over the lazy dog.',
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      'All that glitters is not gold.',
      'A journey of a thousand miles begins with a single step.',
      'The only way to do great work is to love what you do.'
    ],
    dummyRecipients: [
      'info@example.com',
      'contact@example.org',
      'support@example.net',
      'help@example.com',
      'service@example.org'
    ]
  }
};

// Module state
let initialized = false;
let protectionEnabled = {
  subjectObfuscation: true,
  headerProtection: true,
  timingVariance: true,
  trafficShaping: true
};

// Queue for delayed operations
const operationQueue = [];
let processingQueue = false;

/**
 * Initialize the metadata protection module
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
export async function initializeMetadataProtection() {
  if (initialized) return true;
  
  try {
    // Load saved settings
    const settings = await chrome.storage.local.get('metadataProtection');
    
    if (settings.metadataProtection) {
      protectionEnabled = {
        ...protectionEnabled,
        ...settings.metadataProtection
      };
    }
    
    // Start the operation queue processor
    startQueueProcessor();
    
    initialized = true;
    console.log('Metadata protection initialized with settings:', protectionEnabled);
    return true;
  } catch (error) {
    console.error('Failed to initialize metadata protection:', error);
    return false;
  }
}

/**
 * Shut down the metadata protection module
 * @returns {Promise<boolean>} - Whether shutdown was successful
 */
export async function shutdownMetadataProtection() {
  if (!initialized) return true;
  
  try {
    // Stop the queue processor
    stopQueueProcessor();
    
    initialized = false;
    console.log('Metadata protection shut down');
    return true;
  } catch (error) {
    console.error('Failed to shut down metadata protection:', error);
    return false;
  }
}

/**
 * Enable or disable a specific protection feature
 * @param {string} feature - The feature to toggle
 * @param {boolean} enabled - Whether to enable or disable
 * @returns {Promise<Object>} - Result of the operation
 */
export async function toggleProtectionFeature(feature, enabled) {
  if (!initialized) await initializeMetadataProtection();
  
  if (!(feature in protectionEnabled)) {
    return {
      success: false,
      error: `Unknown feature: ${feature}`
    };
  }
  
  protectionEnabled[feature] = enabled;
  
  // Save settings
  await chrome.storage.local.set({
    metadataProtection: protectionEnabled
  });
  
  return {
    success: true,
    settings: protectionEnabled
  };
}

/**
 * Get current protection settings
 * @returns {Promise<Object>} - Current protection settings
 */
export async function getProtectionSettings() {
  if (!initialized) await initializeMetadataProtection();
  
  return {
    success: true,
    settings: protectionEnabled
  };
}

/**
 * Apply timing jitter to an operation
 * This adds randomness to the timing of operations to prevent timing analysis
 * @param {Function} operation - The operation to execute with jitter
 * @returns {Promise<any>} - Result of the operation
 */
export async function applyTimingJitter(operation) {
  if (!initialized || !protectionEnabled.timingVariance) {
    return operation();
  }
  
  // Generate random jitter between -120ms and 120ms
  const jitter = (Math.random() * 240) - 120;
  
  return new Promise(resolve => {
    setTimeout(async () => {
      try {
        const result = await operation();
        resolve(result);
      } catch (error) {
        console.error('Error in jittered operation:', error);
        resolve({ success: false, error: error.message });
      }
    }, Math.max(0, jitter));
  });
}

/**
 * Queue an operation for delayed execution
 * @param {Function} operation - The operation to queue
 * @param {number} priority - Priority (higher = more important)
 * @returns {Promise<any>} - Result of the operation
 */
export function queueOperation(operation, priority = 1) {
  return new Promise((resolve, reject) => {
    operationQueue.push({
      operation,
      priority,
      resolve,
      reject,
      timestamp: Date.now()
    });
    
    // Sort the queue by priority (higher priority first)
    operationQueue.sort((a, b) => b.priority - a.priority);
    
    // Ensure the queue processor is running
    if (!processingQueue) {
      processNextOperation();
    }
  });
}

/**
 * Process the next operation in the queue
 */
async function processNextOperation() {
  if (operationQueue.length === 0) {
    processingQueue = false;
    return;
  }
  
  processingQueue = true;
  
  // Get the next operation
  const { operation, resolve, reject } = operationQueue.shift();
  
  try {
    // Apply timing jitter
    const result = await applyTimingJitter(operation);
    resolve(result);
  } catch (error) {
    reject(error);
  }
  
  // Generate dummy traffic if enabled and queue is empty
  if (protectionEnabled.trafficShaping && operationQueue.length === 0) {
    await generateDummyTraffic();
  }
  
  // Continue processing the queue
  setTimeout(processNextOperation, Math.random() * 50);
}

/**
 * Start the queue processor
 */
function startQueueProcessor() {
  if (!processingQueue && operationQueue.length > 0) {
    processNextOperation();
  }
}

/**
 * Stop the queue processor
 */
function stopQueueProcessor() {
  processingQueue = false;
}

/**
 * Generate dummy traffic to mask real operations
 * This makes traffic analysis more difficult
 * @returns {Promise<void>}
 */
async function generateDummyTraffic() {
  if (!protectionEnabled.trafficShaping) return;
  
  // Determine if we should generate dummy traffic (random chance)
  if (Math.random() < 0.3) { // 30% chance
    console.log('Generating dummy traffic...');
    
    // Create a random number of dummy operations (1-3)
    const numOperations = Math.floor(Math.random() * 3) + 1;
    
    for (let i = 0; i < numOperations; i++) {
      // Queue dummy operations with low priority
      queueOperation(async () => {
        // Generate random traffic pattern that looks like real operations
        await generateTrafficPattern();
        return { dummy: true };
      }, 0);
    }
  }
}

/**
 * Generate a traffic pattern that resembles real email operations
 * @returns {Promise<void>}
 */
async function generateTrafficPattern() {
  // Generate a random traffic pattern
  const pattern = Math.floor(Math.random() * 3);
  
  switch (pattern) {
    case 0: // Simulate key lookup
      await fakeDNSLookup();
      break;
    case 1: // Simulate encryption
      await fakeEncryption();
      break;
    case 2: // Simulate message sending
      await fakeMessageSend();
      break;
  }
}

/**
 * Fake DNS lookup operation for dummy traffic
 * @returns {Promise<void>}
 */
async function fakeDNSLookup() {
  // Generate a realistic but random domain
  const domains = [
    'example.com',
    'gmail.com',
    'outlook.com',
    'protonmail.com',
    'yahoo.com'
  ];
  
  const domain = domains[Math.floor(Math.random() * domains.length)];
  
  // Generate a realistic but random local part
  const localPart = generateRandomString(8);
  
  // Create a fake email
  const email = `${localPart}@${domain}`;
  
  // Simulate DNS lookup timing
  const lookupTime = 50 + Math.random() * 200;
  
  await new Promise(resolve => setTimeout(resolve, lookupTime));
  
  // Make a dummy HTTP request to a non-existent endpoint to generate some network traffic
  try {
    await fetch(`https://localhost:9999/dummy?q=${encodeURIComponent(email)}`, {
      method: 'HEAD',
      mode: 'no-cors'
    }).catch(() => {
      // Ignore errors - this request is meant to fail
    });
  } catch (e) {
    // Ignore errors
  }
}

/**
 * Fake encryption operation for dummy traffic
 * @returns {Promise<void>}
 */
async function fakeEncryption() {
  // Generate a random message size
  const messageSize = 1024 + Math.floor(Math.random() * 4096);
  
  // Generate random data
  const dummyData = generateRandomString(messageSize);
  
  // Simulate encryption timing
  const encryptionTime = 100 + Math.random() * 500;
  
  // Perform some actual crypto operations to generate similar CPU patterns
  await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dummyData));
  
  await new Promise(resolve => setTimeout(resolve, encryptionTime));
}

/**
 * Fake message send operation for dummy traffic
 * @returns {Promise<void>}
 */
async function fakeMessageSend() {
  // Simulate message sending timing
  const sendTime = 200 + Math.random() * 1000;
  
  // Generate a small payload
  const payload = {
    id: generateRandomString(16),
    timestamp: Date.now(),
    size: 1024 + Math.floor(Math.random() * 8192)
  };
  
  // Make a dummy HTTP request
  try {
    await fetch('https://localhost:9999/dummy-send', {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload)
    }).catch(() => {
      // Ignore errors - this request is meant to fail
    });
  } catch (e) {
    // Ignore errors
  }
  
  await new Promise(resolve => setTimeout(resolve, sendTime));
}

/**
 * Generate a random string of specified length
 * @param {number} length - Desired length
 * @returns {string} - Random string
 */
function generateRandomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}

/**
 * Obfuscate an email subject to protect metadata
 * @param {string} subject - Original subject
 * @returns {Promise<string>} - Obfuscated subject
 */
export async function obfuscateSubject(subject) {
  if (!initialized || !protectionEnabled.subjectObfuscation) {
    return subject;
  }
  
  try {
    // Encrypt the subject
    const encoder = new TextEncoder();
    const data = encoder.encode(subject);
    
    // Generate a random key
    const key = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );
    
    // Generate a random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv
      },
      key,
      data
    );
    
    // Export the key
    const exportedKey = await crypto.subtle.exportKey('raw', key);
    
    // Combine IV, key, and encrypted data
    const combined = new Uint8Array(iv.length + exportedKey.byteLength + encrypted.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(exportedKey), iv.length);
    combined.set(new Uint8Array(encrypted), iv.length + exportedKey.byteLength);
    
    // Encode as base64
    const base64 = btoa(String.fromCharCode(...combined));
    
    // Format as a standard-looking subject that doesn't draw attention
    return `Re: Document - ${base64.substring(0, 10)}...`;
  } catch (error) {
    console.error('Failed to obfuscate subject:', error);
    return 'Re: Document';
  }
}

/**
 * Add header protection to an email
 * @param {Object} headers - Email headers
 * @returns {Promise<Object>} - Protected headers
 */
export async function protectHeaders(headers) {
  if (!initialized || !protectionEnabled.headerProtection) {
    return headers;
  }
  
  try {
    // Clone headers
    const protectedHeaders = { ...headers };
    
    // Add dummy headers to mask patterns
    protectedHeaders['X-Mailer'] = 'Thunderbird';
    protectedHeaders['X-Generated'] = Date.now().toString();
    protectedHeaders['X-Instance'] = generateRandomString(16);
    
    // Randomize order of additional headers
    const additionalHeaders = [
      { 'X-Priority': '3' },
      { 'X-MSMail-Priority': 'Normal' },
      { 'X-Provenance': 'Submitted' },
      { 'X-Flags': 'None' }
    ];
    
    // Shuffle and add some of the additional headers
    shuffleArray(additionalHeaders)
      .slice(0, Math.floor(Math.random() * 3) + 1)
      .forEach(header => {
        const key = Object.keys(header)[0];
        protectedHeaders[key] = header[key];
      });
    
    return protectedHeaders;
  } catch (error) {
    console.error('Failed to protect headers:', error);
    return headers;
  }
}

/**
 * Shuffle an array in place
 * @param {Array} array - Array to shuffle
 * @returns {Array} - Shuffled array
 */
function shuffleArray(array) {
  const shuffled = [...array];
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled;
} 