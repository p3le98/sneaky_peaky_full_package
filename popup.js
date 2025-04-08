/**
 * Popup Script
 * 
 * This script handles the popup UI, including Tor connection status,
 * circuit management, and email sending through Tor.
 */

document.addEventListener('DOMContentLoaded', async () => {
  // DOM elements
  const userEmailInput = document.getElementById('user-email');
  const recipientEmailInput = document.getElementById('recipient-email');
  const messageInput = document.getElementById('message');
  const expirationSelect = document.getElementById('expiration');
  const generateKeysButton = document.getElementById('generate-keys');
  const encryptSendButton = document.getElementById('encrypt-send');
  const publicKeyTextarea = document.getElementById('public-key');
  const keyInfoSection = document.getElementById('key-info');
  const statusMessage = document.getElementById('status-message');
  const loadingSpinner = document.getElementById('loading-spinner');
  const keyTypeSelect = document.getElementById('key-type');
  const keyExpirationSelect = document.getElementById('key-expiration');
  const deleteKeysButton = document.getElementById('delete-keys');
  const deleteKeysAfterSendCheckbox = document.getElementById('delete-after-send');
  const copyKeyButton = document.getElementById('copy-key');
  
  // Self-destruct message elements
  const messageTextarea = document.getElementById('message');
  const messageDurationSelect = document.getElementById('messageDuration');
  const readOnceCheckbox = document.getElementById('readOnce');
  const deadMansSwitchCheckbox = document.getElementById('deadMansSwitch');
  const deadMansSwitchOptions = document.getElementById('deadMansSwitchOptions');
  const deadMansSwitchDurationSelect = document.getElementById('deadMansSwitchDuration');
  const createSelfDestructButton = document.getElementById('create-self-destruct');
  const selfDestructInfo = document.getElementById('self-destruct-info');
  const messageIdSpan = document.getElementById('message-id');
  const messageExpiresSpan = document.getElementById('message-expires');
  const messageQrImg = document.getElementById('message-qr');
  const copyMessageLinkButton = document.getElementById('copy-message-link');
  const destroyMessageButton = document.getElementById('destroy-message');
  
  // Email elements
  const subjectInput = document.getElementById('subject');
  const emailMessageTextarea = document.getElementById('email-message');
  
  // Metadata Protection Elements
  const dummyTrafficCheckbox = document.getElementById('dummyTrafficCheckbox');
  const dummyTrafficOptions = document.getElementById('dummyTrafficOptions');
  const dummyTrafficInterval = document.getElementById('dummyTrafficInterval');
  const maxDummyEmails = document.getElementById('maxDummyEmails');
  const panicModeButton = document.getElementById('panicModeButton');
  const subjectObfuscationStatus = document.getElementById('subjectObfuscationStatus');
  const headerObfuscationStatus = document.getElementById('headerObfuscationStatus');
  const timeVarianceStatus = document.getElementById('timeVarianceStatus');
  
  // Add new DOM elements for secure key storage features
  const fingerprintStatus = document.getElementById('fingerprintStatus');
  const benchmarkData = document.getElementById('benchmarkData');
  
  // Tor-related elements
  const torStatus = document.getElementById('torStatus');
  const circuitInfo = document.getElementById('circuitInfo');
  const bridgeInfo = document.getElementById('bridgeInfo');
  const messageCount = document.getElementById('messageCount');
  const lastRotation = document.getElementById('lastRotation');
  const rotateCircuitButton = document.getElementById('rotateCircuitButton');
  const torErrors = document.getElementById('torErrors');
  const stealthModeCheckbox = document.getElementById('stealthModeCheckbox');
  const transportSelect = document.getElementById('transportSelect');
  const useBridgesCheckbox = document.getElementById('useBridgesCheckbox');
  const bridgeAddressInput = document.getElementById('bridgeAddressInput');
  const bridgePortInput = document.getElementById('bridgePortInput');
  const bridgeTypeSelect = document.getElementById('bridgeTypeSelect');
  const bridgeFingerprintInput = document.getElementById('bridgeFingerprintInput');
  
  // Check if we already have keys by calling the background script
  const response = await chrome.runtime.sendMessage({ action: 'getPublicKey' });
  if (response && response.success && response.data) {
    showKeyInfo(response.data);
  }
  
  // Generate PGP keys
  generateKeysButton.addEventListener('click', () => {
    const email = userEmailInput.value.trim();
    const keyType = keyTypeSelect ? keyTypeSelect.value : 'rsa';
    const expiration = keyExpirationSelect ? parseInt(keyExpirationSelect.value, 10) : (24 * 60 * 60 * 1000);
    
    if (!email) {
      showStatus('Please enter your email address', 'error');
      return;
    }
    
    if (!isValidEmail(email)) {
      showStatus('Please enter a valid email address', 'error');
      return;
    }
    
    showLoading(`Generating ${keyType === 'ecc' ? 'Ed25519' : 'RSA-4096'} keys...`);
    
    chrome.runtime.sendMessage(
      { 
        action: 'generateKeys', 
        email,
        keyType,
        expiration
      },
      (response) => {
        hideLoading();
        
        if (response && response.success) {
          publicKeyTextarea.value = response.publicKey;
          keyInfoSection.classList.remove('hidden');
          encryptSendButton.disabled = false;
          deleteKeysButton.disabled = false;
          showStatus('Keys generated successfully', 'success');
          
          // Copy public key to clipboard
          copyToClipboard(response.publicKey)
            .then(() => {
              showStatus('Public key copied to clipboard!', 'success');
            })
            .catch(error => {
              console.error('Failed to copy to clipboard:', error);
            });
        } else {
          showStatus(`Error generating keys: ${response.error || 'Unknown error'}`, 'error');
        }
      }
    );
  });
  
  // Copy key button
  if (copyKeyButton) {
    copyKeyButton.addEventListener('click', () => {
      const publicKey = publicKeyTextarea.value.trim();
      if (!publicKey) {
        showStatus('No public key to copy', 'error');
        return;
      }
      
      copyToClipboard(publicKey)
        .then(() => {
          showStatus('Public key copied to clipboard!', 'success');
        })
        .catch(error => {
          console.error('Failed to copy to clipboard:', error);
          showStatus('Failed to copy key to clipboard', 'error');
        });
    });
  }
  
  // Delete keys when the delete button is clicked
  if (deleteKeysButton) {
    deleteKeysButton.addEventListener('click', () => {
      chrome.runtime.sendMessage({ action: 'deleteKeys' }, (response) => {
        if (response && response.success) {
          publicKeyTextarea.value = '';
          keyInfoSection.classList.add('hidden');
          encryptSendButton.disabled = true;
          deleteKeysButton.disabled = true;
          showStatus('Keys deleted successfully', 'success');
        } else {
          showStatus(`Error deleting keys: ${response?.error || 'Unknown error'}`, 'error');
        }
      });
    });
  }
  
  // Encrypt and send message
  encryptSendButton.addEventListener('click', () => {
    const recipientEmail = recipientEmailInput.value.trim();
    const message = messageInput.value.trim();
    const ttl = parseInt(expirationSelect.value, 10);
    const deleteKeysAfterSend = deleteKeysAfterSendCheckbox && deleteKeysAfterSendCheckbox.checked;
    
    if (!recipientEmail || !isValidEmail(recipientEmail)) {
      showStatus('Please enter a valid recipient email', 'error');
      return;
    }
    
    if (!message) {
      showStatus('Please enter a message', 'error');
      return;
    }
    
    showLoading('Encrypting message...');
    
    const messageId = generateMessageId();
    
    // First encrypt the message
    chrome.runtime.sendMessage(
      { 
        action: 'encryptMessage', 
        recipientEmail,
        message,
        messageId,
        ttl
      },
      (encryptResponse) => {
        if (encryptResponse && encryptResponse.success) {
          showStatus('Message encrypted', 'success');
          
          // Then send the encrypted message
          showLoading('Sending encrypted message...');
          
          chrome.runtime.sendMessage(
            { 
              action: 'sendEmail', 
              recipientEmail,
              encryptedMessage: encryptResponse.encryptedMessage,
              messageId,
              ttl,
              deleteKeysAfterSend
            },
            (sendResponse) => {
              hideLoading();
              
              if (sendResponse && sendResponse.success) {
                showStatus('Secure message sent successfully!', 'success');
                
                // Clear form
                recipientEmailInput.value = '';
                messageInput.value = '';
                
                // If keys were set to be deleted after sending, update the UI
                if (deleteKeysAfterSend) {
                  setTimeout(() => {
                    publicKeyTextarea.value = '';
                    keyInfoSection.classList.add('hidden');
                    encryptSendButton.disabled = true;
                    if (deleteKeysButton) deleteKeysButton.disabled = true;
                    showStatus('Keys deleted after sending', 'info');
                  }, 2000);
                }
              } else {
                showStatus(`Error sending message: ${sendResponse.error || 'Unknown error'}`, 'error');
              }
            }
          );
        } else {
          hideLoading();
          showStatus(`Error encrypting message: ${encryptResponse.error || 'Unknown error'}`, 'error');
        }
      }
    );
  });
  
  // Self-destruct message
  deadMansSwitchCheckbox.addEventListener('change', toggleDeadMansSwitchOptions);
  createSelfDestructButton.addEventListener('click', createSelfDestructMessage);
  copyMessageLinkButton.addEventListener('click', copyMessageLink);
  destroyMessageButton.addEventListener('click', destroyMessage);
  
  // Metadata Protection event listeners
  dummyTrafficCheckbox.addEventListener('change', handleDummyTrafficToggle);
  dummyTrafficInterval.addEventListener('change', handleDummyTrafficIntervalChange);
  maxDummyEmails.addEventListener('change', handleMaxDummyEmailsChange);
  panicModeButton.addEventListener('click', handlePanicModeActivation);
  
  // Add event listener for fingerprint verification
  document.getElementById('verifyFingerprint').addEventListener('click', async () => {
    try {
      const fingerprint = document.getElementById('fingerprintInput').value;
      if (!fingerprint) {
        showStatus('Please enter a fingerprint to verify', 'error');
        return;
      }

      showLoading(true);
      const response = await chrome.runtime.sendMessage({
        action: 'verifyFingerprint',
        fingerprint
      });

      if (response.success) {
        fingerprintStatus.textContent = response.matches ? 'Valid' : 'Invalid';
        fingerprintStatus.className = response.matches ? 'status-valid' : 'status-invalid';
        showStatus(response.matches ? 'Fingerprint verified successfully' : 'Fingerprint verification failed', 
          response.matches ? 'success' : 'error');
      } else {
        showStatus('Error verifying fingerprint: ' + response.error, 'error');
      }
    } catch (error) {
      console.error('Error verifying fingerprint:', error);
      showStatus('Error verifying fingerprint: ' + error.message, 'error');
    } finally {
      showLoading(false);
    }
  });

  // Add event listener for benchmark data
  document.getElementById('getBenchmarkData').addEventListener('click', async () => {
    try {
      showLoading(true);
      const response = await chrome.runtime.sendMessage({
        action: 'getBenchmarkData'
      });

      if (response.success && response.data) {
        benchmarkData.innerHTML = `
          <div class="benchmark-item">
            <span class="benchmark-label">Memory Wipe Time:</span>
            <span class="benchmark-value">${response.data.wipeTime}ms</span>
          </div>
          <div class="benchmark-item">
            <span class="benchmark-label">Memory Wipe Speed:</span>
            <span class="benchmark-value">${response.data.wipeSpeed} MB/s</span>
          </div>
          <div class="benchmark-item">
            <span class="benchmark-label">Key Storage Size:</span>
            <span class="benchmark-value">${response.data.storageSize} bytes</span>
          </div>
        `;
        showStatus('Benchmark data retrieved successfully', 'success');
      } else {
        showStatus('Error retrieving benchmark data: ' + response.error, 'error');
      }
    } catch (error) {
      console.error('Error getting benchmark data:', error);
      showStatus('Error getting benchmark data: ' + error.message, 'error');
    } finally {
      showLoading(false);
    }
  });
  
  // Tor-related event listeners
  rotateCircuitButton.addEventListener('click', handleRotateCircuit);
  stealthModeCheckbox.addEventListener('change', handleStealthModeChange);
  transportSelect.addEventListener('change', handleTransportChange);
  useBridgesCheckbox.addEventListener('change', handleUseBridgesChange);
  bridgeAddressInput.addEventListener('change', handleBridgeAddressChange);
  bridgePortInput.addEventListener('change', handleBridgePortChange);
  bridgeTypeSelect.addEventListener('change', handleBridgeTypeChange);
  bridgeFingerprintInput.addEventListener('change', handleBridgeFingerprintChange);
  
  // Update Tor status
  updateTorStatus();
  
  // Update circuit info
  updateCircuitInfo();
  
  // Update bridge info
  updateBridgeInfo();
  
  // Update error list
  updateErrorList();
});

/**
 * Sets up event listeners
 */
function setupEventListeners() {
  // Rotate circuit button
  rotateCircuitButton.addEventListener('click', handleRotateCircuit);
  
  // Stealth mode checkbox
  stealthModeCheckbox.addEventListener('change', handleStealthModeChange);
  
  // Transport select
  transportSelect.addEventListener('change', handleTransportChange);
  
  // Use bridges checkbox
  useBridgesCheckbox.addEventListener('change', handleUseBridgesChange);
  
  // Bridge inputs
  bridgeAddressInput.addEventListener('change', handleBridgeAddressChange);
  bridgePortInput.addEventListener('change', handleBridgePortChange);
  bridgeTypeSelect.addEventListener('change', handleBridgeTypeChange);
  bridgeFingerprintInput.addEventListener('change', handleBridgeFingerprintChange);
}

/**
 * Updates the Tor status
 */
function updateTorStatus() {
  chrome.runtime.sendMessage({ action: 'getConnectionStatus' }, (response) => {
    if (response) {
      // Update connection status
      torStatus.textContent = response.connected ? 'Connected' : 'Disconnected';
      torStatus.className = response.connected ? 'status-connected' : 'status-disconnected';
      
      // Update message count
      messageCount.textContent = response.messageCount;
      
      // Update last rotation
      if (response.lastRotation) {
        const date = new Date(response.lastRotation);
        lastRotation.textContent = date.toLocaleString();
      } else {
        lastRotation.textContent = 'Never';
      }
      
      // Update stealth mode checkbox
      stealthModeCheckbox.checked = response.stealthMode;
      
      // Update transport select
      transportSelect.value = response.transport;
      
      // Update bridge info
      if (response.bridges && response.bridges.length > 0) {
        useBridgesCheckbox.checked = true;
        bridgeAddressInput.value = response.bridges[0].address;
        bridgePortInput.value = response.bridges[0].port;
        bridgeTypeSelect.value = response.bridges[0].type;
        bridgeFingerprintInput.value = response.bridges[0].fingerprint || '';
      }
    }
  });
}

/**
 * Updates the circuit info
 */
function updateCircuitInfo() {
  chrome.runtime.sendMessage({ action: 'getConnectionStatus' }, (response) => {
    if (response && response.currentCircuit) {
      const circuit = response.currentCircuit;
      
      // Create circuit info HTML
      circuitInfo.innerHTML = `
        <div class="info-item">
          <span class="info-label">Circuit ID:</span>
          <span class="info-value">${circuit.id}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Status:</span>
          <span class="info-value">${circuit.status}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Created:</span>
          <span class="info-value">${new Date(circuit.createdAt).toLocaleString()}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Messages:</span>
          <span class="info-value">${circuit.messageCount}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Transport:</span>
          <span class="info-value">${circuit.transport}</span>
        </div>
      `;
    } else {
      circuitInfo.innerHTML = '<div class="info-item">No active circuit</div>';
    }
  });
}

/**
 * Updates the bridge info
 */
function updateBridgeInfo() {
  chrome.runtime.sendMessage({ action: 'getConnectionStatus' }, (response) => {
    if (response && response.bridges && response.bridges.length > 0) {
      const bridge = response.bridges[0];
      
      // Create bridge info HTML
      bridgeInfo.innerHTML = `
        <div class="info-item">
          <span class="info-label">Address:</span>
          <span class="info-value">${bridge.address}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Port:</span>
          <span class="info-value">${bridge.port}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Type:</span>
          <span class="info-value">${bridge.type}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Fingerprint:</span>
          <span class="info-value">${bridge.fingerprint || 'None'}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Success Count:</span>
          <span class="info-value">${bridge.successCount}</span>
        </div>
        <div class="info-item">
          <span class="info-label">Failure Count:</span>
          <span class="info-value">${bridge.failureCount}</span>
        </div>
      `;
    } else {
      bridgeInfo.innerHTML = '<div class="info-item">No bridge information</div>';
    }
  });
}

/**
 * Updates the error list
 */
function updateErrorList() {
  chrome.runtime.sendMessage({ action: 'getErrors' }, (response) => {
    if (response && response.length > 0) {
      // Create error list HTML
      torErrors.innerHTML = response.map(error => `
        <div class="error-item">
          <div class="error-header">
            <span class="error-type">${error.type}</span>
            <span class="error-time">${new Date(error.timestamp).toLocaleString()}</span>
          </div>
          <div class="error-message">${error.message}</div>
          ${error.circuitId ? `<div class="error-detail">Circuit: ${error.circuitId}</div>` : ''}
          ${error.bridgeAddress ? `<div class="error-detail">Bridge: ${error.bridgeAddress}</div>` : ''}
          ${error.transport ? `<div class="error-detail">Transport: ${error.transport}</div>` : ''}
        </div>
      `).join('');
    } else {
      torErrors.innerHTML = '<div class="error-item">No errors</div>';
    }
  });
}

/**
 * Handles circuit rotation
 */
function handleRotateCircuit() {
  // Disable button
  rotateCircuitButton.disabled = true;
  
  // Send rotate circuit request
  chrome.runtime.sendMessage({ action: 'rotateCircuit' }, (response) => {
    if (response.success) {
      // Update circuit info
      updateCircuitInfo();
      
      // Update last rotation
      lastRotation.textContent = new Date().toLocaleString();
    } else {
      console.error('Error rotating circuit:', response.error);
    }
    
    // Enable button
    rotateCircuitButton.disabled = false;
  });
}

/**
 * Handles stealth mode change
 */
function handleStealthModeChange() {
  // Send stealth mode change request
  chrome.runtime.sendMessage({
    action: 'updateStealthMode',
    data: {
      enabled: stealthModeCheckbox.checked
    }
  });
}

/**
 * Handles transport change
 */
function handleTransportChange() {
  // Send transport change request
  chrome.runtime.sendMessage({
    action: 'updateTransport',
    data: {
      transport: transportSelect.value
    }
  });
}

/**
 * Handles use bridges change
 */
function handleUseBridgesChange() {
  // Update bridge inputs
  bridgeAddressInput.disabled = !useBridgesCheckbox.checked;
  bridgePortInput.disabled = !useBridgesCheckbox.checked;
  bridgeTypeSelect.disabled = !useBridgesCheckbox.checked;
  bridgeFingerprintInput.disabled = !useBridgesCheckbox.checked;
  
  // Send use bridges change request
  chrome.runtime.sendMessage({
    action: 'updateUseBridges',
    data: {
      useBridges: useBridgesCheckbox.checked
    }
  });
}

/**
 * Handles bridge address change
 */
function handleBridgeAddressChange() {
  // Send bridge address change request
  chrome.runtime.sendMessage({
    action: 'updateBridgeAddress',
    data: {
      address: bridgeAddressInput.value
    }
  });
}

/**
 * Handles bridge port change
 */
function handleBridgePortChange() {
  // Send bridge port change request
  chrome.runtime.sendMessage({
    action: 'updateBridgePort',
    data: {
      port: parseInt(bridgePortInput.value)
    }
  });
}

/**
 * Handles bridge type change
 */
function handleBridgeTypeChange() {
  // Send bridge type change request
  chrome.runtime.sendMessage({
    action: 'updateBridgeType',
    data: {
      type: bridgeTypeSelect.value
    }
  });
}

/**
 * Handles bridge fingerprint change
 */
function handleBridgeFingerprintChange() {
  // Send bridge fingerprint change request
  chrome.runtime.sendMessage({
    action: 'updateBridgeFingerprint',
    data: {
      fingerprint: bridgeFingerprintInput.value
    }
  });
}

// Set up periodic updates
setInterval(() => {
  updateTorStatus();
  updateCircuitInfo();
  updateBridgeInfo();
  updateErrorList();
}, 5000);

// Helper function to copy text to clipboard
async function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  } else {
    // Fallback for browsers that don't support the Clipboard API
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    
    try {
      const success = document.execCommand('copy');
      if (!success) throw new Error('Unable to copy');
    } catch (err) {
      console.error('Failed to copy text: ', err);
      throw err;
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

// Helper functions
function showStatus(message, type = 'info') {
  statusMessage.textContent = message;
  statusMessage.className = `status ${type}`;
  
  // Auto-hide success and info messages after 5 seconds
  if (type === 'success' || type === 'info') {
    setTimeout(() => {
      statusMessage.textContent = '';
      statusMessage.className = 'status';
    }, 5000);
  }
}

function showLoading(message) {
  loadingSpinner.classList.remove('hidden');
  if (message) {
    showStatus(message, 'info');
  }
}

function hideLoading() {
  loadingSpinner.classList.add('hidden');
}

function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function generateMessageId() {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

// Toggle dead man's switch options
function toggleDeadMansSwitchOptions() {
  deadMansSwitchOptions.classList.toggle('hidden', !deadMansSwitchCheckbox.checked);
}

// Create a self-destruct message
async function createSelfDestructMessage() {
  try {
    // Validate input
    const message = messageTextarea.value.trim();
    if (!message) {
      showStatus('Please enter a message', 'error');
      return;
    }
    
    // Show loading
    showLoading(true);
    
    // Create the message
    const response = await chrome.runtime.sendMessage({
      action: 'createSelfDestructMessage',
      data: {
        message,
        duration: messageDurationSelect.value,
        readOnce: readOnceCheckbox.checked,
        deadMansSwitch: deadMansSwitchCheckbox.checked,
        deadMansSwitchDuration: deadMansSwitchCheckbox.checked ? 
          deadMansSwitchDurationSelect.value : null
      }
    });
    
    if (response.success) {
      // Show the message info
      showSelfDestructInfo(response.data);
      showStatus('Message created successfully', 'success');
    } else {
      showStatus(response.error, 'error');
    }
  } catch (error) {
    console.error('Error creating self-destruct message:', error);
    showStatus('Error creating message', 'error');
  } finally {
    showLoading(false);
  }
}

// Show self-destruct message info
function showSelfDestructInfo(data) {
  // Update the UI
  messageIdSpan.textContent = data.messageId;
  messageExpiresSpan.textContent = formatExpirationTime(data.expiresAt);
  messageQrImg.src = data.qrCode;
  
  // Show the info section
  selfDestructInfo.classList.remove('hidden');
}

// Copy message link
async function copyMessageLink() {
  try {
    const messageId = messageIdSpan.textContent;
    const link = `https://self-destruct.example.com/view?messageId=${messageId}`;
    
    await copyToClipboard(link);
    showStatus('Link copied to clipboard', 'success');
  } catch (error) {
    console.error('Error copying message link:', error);
    showStatus('Error copying link', 'error');
  }
}

// Destroy message
async function destroyMessage() {
  try {
    const messageId = messageIdSpan.textContent;
    
    // Show loading
    showLoading(true);
    
    // Destroy the message
    const response = await chrome.runtime.sendMessage({
      action: 'destroySelfDestructMessage',
      messageId
    });
    
    if (response.success) {
      // Hide the info section
      selfDestructInfo.classList.add('hidden');
      showStatus('Message destroyed successfully', 'success');
    } else {
      showStatus(response.error, 'error');
    }
  } catch (error) {
    console.error('Error destroying message:', error);
    showStatus('Error destroying message', 'error');
  } finally {
    showLoading(false);
  }
}

// Format expiration time
function formatExpirationTime(expiresAt) {
  const now = Date.now();
  const timeLeft = expiresAt - now;
  
  if (timeLeft <= 0) {
    return 'Expired';
  }
  
  const hours = Math.floor(timeLeft / (60 * 60 * 1000));
  const minutes = Math.floor((timeLeft % (60 * 60 * 1000)) / (60 * 1000));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
}

// Handle dummy traffic toggle
async function handleDummyTrafficToggle() {
  try {
    showLoading(true);
    
    const enabled = dummyTrafficCheckbox.checked;
    dummyTrafficOptions.classList.toggle('hidden', !enabled);
    
    const response = await chrome.runtime.sendMessage({
      action: 'toggleDummyTraffic',
      enabled: enabled
    });
    
    if (response.success) {
      showStatus(`Dummy traffic mode ${enabled ? 'enabled' : 'disabled'}`, 'success');
    } else {
      showStatus(`Failed to ${enabled ? 'enable' : 'disable'} dummy traffic mode: ${response.error}`, 'error');
      dummyTrafficCheckbox.checked = !enabled;
      dummyTrafficOptions.classList.toggle('hidden', enabled);
    }
  } catch (error) {
    console.error('Error toggling dummy traffic:', error);
    showStatus('An error occurred while toggling dummy traffic mode', 'error');
    dummyTrafficCheckbox.checked = !dummyTrafficCheckbox.checked;
    dummyTrafficOptions.classList.toggle('hidden', dummyTrafficCheckbox.checked);
  } finally {
    showLoading(false);
  }
}

// Handle dummy traffic interval change
async function handleDummyTrafficIntervalChange() {
  try {
    showLoading(true);
    
    const intervalMinutes = parseInt(dummyTrafficInterval.value);
    
    const response = await chrome.runtime.sendMessage({
      action: 'updateDummyTrafficConfig',
      intervalMinutes: intervalMinutes
    });
    
    if (response.success) {
      showStatus(`Dummy traffic interval updated to ${intervalMinutes} minutes`, 'success');
    } else {
      showStatus(`Failed to update dummy traffic interval: ${response.error}`, 'error');
    }
  } catch (error) {
    console.error('Error updating dummy traffic interval:', error);
    showStatus('An error occurred while updating dummy traffic interval', 'error');
  } finally {
    showLoading(false);
  }
}

// Handle max dummy emails change
async function handleMaxDummyEmailsChange() {
  try {
    showLoading(true);
    
    const maxEmails = parseInt(maxDummyEmails.value);
    
    const response = await chrome.runtime.sendMessage({
      action: 'updateDummyTrafficConfig',
      maxEmailsPerInterval: maxEmails
    });
    
    if (response.success) {
      showStatus(`Maximum dummy emails updated to ${maxEmails}`, 'success');
    } else {
      showStatus(`Failed to update maximum dummy emails: ${response.error}`, 'error');
    }
  } catch (error) {
    console.error('Error updating maximum dummy emails:', error);
    showStatus('An error occurred while updating maximum dummy emails', 'error');
  } finally {
    showLoading(false);
  }
}

// Handle panic mode activation
async function handlePanicModeActivation() {
  try {
    // Confirm with the user
    if (!confirm('Are you sure you want to activate panic mode? This will permanently delete all extension data and cannot be undone.')) {
      return;
    }
    
    showLoading(true);
    
    const response = await chrome.runtime.sendMessage({
      action: 'activatePanicMode'
    });
    
    if (response.success) {
      showStatus(response.data.message, 'warning');
      
      // Disable all UI elements
      disableAllUIElements();
      
      // Show countdown
      let secondsRemaining = 5;
      const countdownInterval = setInterval(() => {
        secondsRemaining--;
        showStatus(`Data will be wiped in ${secondsRemaining} seconds...`, 'warning');
        
        if (secondsRemaining <= 0) {
          clearInterval(countdownInterval);
          showStatus('All data has been wiped. The extension will now close.', 'warning');
          
          // Close the popup after a short delay
          setTimeout(() => {
            window.close();
          }, 2000);
        }
      }, 1000);
    } else {
      showStatus(`Failed to activate panic mode: ${response.error}`, 'error');
    }
  } catch (error) {
    console.error('Error activating panic mode:', error);
    showStatus('An error occurred while activating panic mode', 'error');
  } finally {
    showLoading(false);
  }
}

// Disable all UI elements
function disableAllUIElements() {
  const elements = document.querySelectorAll('input, select, button, textarea');
  elements.forEach(element => {
    element.disabled = true;
  });
}

// Update protection status
async function updateProtectionStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getProtectionStatus'
    });
    
    if (response.success) {
      const status = response.data;
      
      // Update dummy traffic status
      dummyTrafficCheckbox.checked = status.dummyTraffic.active;
      dummyTrafficOptions.classList.toggle('hidden', !status.dummyTraffic.active);
      dummyTrafficInterval.value = status.dummyTraffic.intervalMinutes;
      maxDummyEmails.value = status.dummyTraffic.maxEmailsPerInterval;
      
      // Update metadata protection status
      subjectObfuscationStatus.textContent = status.metadataProtection.subjectLineObfuscation ? 'Active' : 'Inactive';
      headerObfuscationStatus.textContent = status.metadataProtection.headerObfuscation ? 'Active' : 'Inactive';
      timeVarianceStatus.textContent = `±${status.metadataProtection.timeVarianceMinutes} minutes`;
      
      // Update panic mode status
      panicModeButton.disabled = status.panicMode.active;
      if (status.panicMode.active) {
        panicModeButton.textContent = 'Panic Mode Active';
        showStatus('Panic mode is active. Data will be wiped soon.', 'warning');
      }
    } else {
      console.error('Failed to get protection status:', response.error);
    }
  } catch (error) {
    console.error('Error getting protection status:', error);
  }
} 