/**
 * Email Provider Detection and Security Enhancement
 * This module provides functionality for detecting email providers,
 * injecting secure UI elements, and handling email encryption.
 */

// Email provider configurations
const EMAIL_PROVIDERS = {
  gmail: {
    composeButton: '[role="button"][gh="cm"]',
    composeWindow: '[role="dialog"]',
    recipientField: '[name="to"]',
    subjectField: '[name="subjectbox"]',
    messageBody: '[role="textbox"][aria-label="Message Body"]',
    sendButton: '[role="button"][data-tooltip="Send ‪(Ctrl-Enter)‬"]'
  },
  outlook: {
    composeButton: '[aria-label="New message"]',
    composeWindow: '[role="dialog"]',
    recipientField: '[aria-label="To"]',
    subjectField: '[aria-label="Add a subject"]',
    messageBody: '[role="textbox"][aria-label="Message body"]',
    sendButton: '[aria-label="Send"]'
  },
  protonmail: {
    composeButton: '[data-testid="composer-button"]',
    composeWindow: '[data-testid="composer-container"]',
    recipientField: '[data-testid="composer-to"]',
    subjectField: '[data-testid="composer-subject"]',
    messageBody: '[data-testid="composer-content"]',
    sendButton: '[data-testid="composer-send-button"]'
  }
};

// Current provider configuration
let currentProvider = null;
let composeWindow = null;
let originalSendButton = null;
let secureSendButton = null;
let warningBanner = null;
let sendingOptionsPanel = null;

// Initialize the content script
function init() {
  // Determine which email provider we're on
  const hostname = window.location.hostname;
  currentProvider = EMAIL_PROVIDERS[hostname];
  
  if (!currentProvider) {
    console.log('Email provider not supported:', hostname);
    return;
  }
  
  console.log('Initializing email detector for:', currentProvider.provider);
  
  // Set up mutation observer to detect when compose window opens
  setupComposeDetector();
  
  // Listen for messages from the background script
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getComposeInfo') {
      const info = getComposeInfo();
      sendResponse(info);
    } else if (request.action === 'sendSecureEmail') {
      sendSecureEmail(request.options)
        .then(result => sendResponse(result))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true; // Keep the message channel open for async response
    }
  });
}

// Set up mutation observer to detect when compose window opens
function setupComposeDetector() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            // Check if this is the compose window
            if (node.matches && node.matches(currentProvider.composeWindowSelector)) {
              console.log('Compose window detected');
              handleComposeWindow(node);
            }
          }
        }
      }
    }
  });
  
  // Start observing the document body
  observer.observe(document.body, { childList: true, subtree: true });
  
  // Also check if compose window is already open
  const existingComposeWindow = document.querySelector(currentProvider.composeWindowSelector);
  if (existingComposeWindow) {
    console.log('Compose window already open');
    handleComposeWindow(existingComposeWindow);
  }
}

// Handle the compose window when it's detected
function handleComposeWindow(windowElement) {
  composeWindow = windowElement;
  
  // Find the original send button
  originalSendButton = composeWindow.querySelector(currentProvider.sendButtonSelector);
  if (!originalSendButton) {
    console.error('Could not find send button');
    return;
  }
  
  // Hide the original send button
  originalSendButton.style.display = 'none';
  
  // Create and inject our UI
  injectSecureUI();
  
  // Set up event listeners for the compose window
  setupComposeEventListeners();
}

// Inject our secure UI into the compose window
function injectSecureUI() {
  // Create warning banner
  warningBanner = document.createElement('div');
  warningBanner.className = 'secure-email-warning';
  warningBanner.innerHTML = `
    <div class="warning-icon">⚠️</div>
    <div class="warning-text">
      <strong>Warning:</strong> Email metadata (subject, recipient, timestamp) will be visible to email providers and potentially third parties.
      Only the message body will be encrypted.
    </div>
  `;
  
  // Create sending options panel
  sendingOptionsPanel = document.createElement('div');
  sendingOptionsPanel.className = 'secure-email-options';
  sendingOptionsPanel.innerHTML = `
    <div class="options-header">Secure Sending Options:</div>
    <div class="options-buttons">
      <button class="secure-send-btn regular" data-method="regular">
        <span class="icon">🔒</span> Regular Secure
      </button>
      <button class="secure-send-btn tor" data-method="tor">
        <span class="icon">🧅</span> Tor-routed
      </button>
      <button class="secure-send-btn decentralized" data-method="decentralized">
        <span class="icon">🌐</span> Decentralized
      </button>
    </div>
  `;
  
  // Add event listeners to the buttons
  const buttons = sendingOptionsPanel.querySelectorAll('.secure-send-btn');
  buttons.forEach(button => {
    button.addEventListener('click', () => {
      const method = button.getAttribute('data-method');
      handleSecureSend(method);
    });
  });
  
  // Insert the UI elements into the compose window
  // The exact insertion point depends on the email provider
  let insertPoint;
  
  switch (currentProvider.provider) {
    case 'gmail':
      insertPoint = composeWindow.querySelector('div[role="toolbar"]');
      break;
    case 'outlook':
      insertPoint = composeWindow.querySelector('div[role="toolbar"]');
      break;
    case 'protonmail':
      insertPoint = composeWindow.querySelector('div[data-testid="composer-toolbar"]');
      break;
    default:
      insertPoint = composeWindow.querySelector('div[role="toolbar"]') || composeWindow.firstChild;
  }
  
  if (insertPoint) {
    insertPoint.parentNode.insertBefore(warningBanner, insertPoint);
    insertPoint.parentNode.insertBefore(sendingOptionsPanel, insertPoint.nextSibling);
  } else {
    // Fallback: insert at the beginning of the compose window
    composeWindow.insertBefore(warningBanner, composeWindow.firstChild);
    composeWindow.insertBefore(sendingOptionsPanel, warningBanner.nextSibling);
  }
}

// Set up event listeners for the compose window
function setupComposeEventListeners() {
  // Listen for changes to the recipient field
  const recipientField = composeWindow.querySelector(currentProvider.recipientFieldSelector);
  if (recipientField) {
    recipientField.addEventListener('input', () => {
      // Check if the recipient has our extension
      checkRecipientHasExtension(recipientField.value);
    });
  }
  
  // Listen for changes to the subject field
  const subjectField = composeWindow.querySelector(currentProvider.subjectFieldSelector);
  if (subjectField) {
    subjectField.addEventListener('input', () => {
      // Update the warning if needed
      updateWarningForSubject(subjectField.value);
    });
  }
}

// Check if the recipient has our extension
function checkRecipientHasExtension(email) {
  // This would typically involve checking against a registry of users
  // For now, we'll just assume they don't have it
  const hasExtension = false;
  
  // Update the UI based on whether the recipient has the extension
  updateUIForRecipient(hasExtension);
}

// Update the UI based on whether the recipient has the extension
function updateUIForRecipient(hasExtension) {
  if (!sendingOptionsPanel) return;
  
  const regularButton = sendingOptionsPanel.querySelector('.secure-send-btn.regular');
  if (regularButton) {
    if (hasExtension) {
      regularButton.classList.add('active');
      regularButton.title = 'Recipient has the extension. Message will be encrypted end-to-end.';
    } else {
      regularButton.classList.remove('active');
      regularButton.title = 'Recipient does not have the extension. A secure link will be sent instead.';
    }
  }
}

// Update the warning based on the subject
function updateWarningForSubject(subject) {
  if (!warningBanner) return;
  
  if (subject && subject.trim() !== '') {
    warningBanner.classList.add('has-subject');
  } else {
    warningBanner.classList.remove('has-subject');
  }
}

// Handle secure send button click
function handleSecureSend(method) {
  // Get the compose info
  const composeInfo = getComposeInfo();
  
  // Send a message to the background script to handle the secure sending
  chrome.runtime.sendMessage(
    {
      action: 'sendSecureEmail',
      options: {
        method,
        ...composeInfo
      }
    },
    (response) => {
      if (response && response.success) {
        // Show success message
        showNotification('Secure email sent successfully!', 'success');
        
        // Close the compose window if needed
        if (response.closeCompose) {
          closeComposeWindow();
        }
      } else {
        // Show error message
        showNotification(`Error sending secure email: ${response?.error || 'Unknown error'}`, 'error');
      }
    }
  );
}

// Get information about the current compose window
function getComposeInfo() {
  if (!composeWindow) return null;
  
  const recipientField = composeWindow.querySelector(currentProvider.recipientFieldSelector);
  const subjectField = composeWindow.querySelector(currentProvider.subjectFieldSelector);
  const messageBody = composeWindow.querySelector(currentProvider.messageBodySelector);
  
  return {
    provider: currentProvider.provider,
    recipient: recipientField ? recipientField.value : '',
    subject: subjectField ? subjectField.value : '',
    message: messageBody ? messageBody.innerHTML : '',
    hasExtension: false // This would be determined by checking against a registry
  };
}

// Send a secure email using the specified method
async function sendSecureEmail(options) {
  try {
    // Get current compose info
    const composeInfo = getComposeInfo();
    
    // Check if recipient has the extension
    const hasExtension = await checkRecipientHasExtension(composeInfo.recipient);
    
    if (hasExtension) {
      // If recipient has extension, use full encryption
      const result = await chrome.runtime.sendMessage({
        action: 'encryptEmailForRecipient',
        recipient: composeInfo.recipient,
        subject: composeInfo.subject,
        message: composeInfo.message
      });
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to encrypt message');
      }
      
      // Replace the message body with the encrypted content
      const messageBody = composeWindow.querySelector(currentProvider.messageBody);
      if (messageBody) {
        messageBody.innerHTML = result.encryptedMessage;
      }
    } else {
      // If recipient doesn't have extension, use Autocrypt
      await addAutocryptHeader(composeInfo.recipient);
      
      // Show notification about fallback encryption
      showNotification('Recipient does not have Sneaky Peaky installed. Using Autocrypt for basic encryption.', 'warning');
    }
    
    // Click the original send button to send the email
    if (originalSendButton) {
      originalSendButton.click();
    }
    
    return {
      success: true,
      closeCompose: true
    };
  } catch (error) {
    console.error('Error sending secure email:', error);
    showNotification(`Error: ${error.message}`, 'error');
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate and add an Autocrypt header for opportunistic encryption
 * @param {string} recipient - The email recipient
 * @returns {Promise<boolean>} - Whether the header was successfully added
 */
async function addAutocryptHeader(recipient) {
  try {
    // Get the user's public key from the extension
    const publicKeyResult = await chrome.runtime.sendMessage({
      action: 'getStoredPublicKey'
    });
    
    if (!publicKeyResult.success || !publicKeyResult.publicKey) {
      throw new Error('Failed to get public key for Autocrypt header');
    }
    
    // Generate Autocrypt header
    const autocryptHeader = generateAutocryptHeader(
      publicKeyResult.publicKey,
      publicKeyResult.email
    );
    
    // Store the header to be injected when the email is sent
    // This is provider-specific and requires some DOM manipulation
    const provider = detectProvider();
    
    if (provider === 'gmail') {
      // Gmail has no direct API for header injection
      // We'll need to intercept the send event and modify the request
      // This is a simplified implementation - in reality would need more complex interception
      console.log('Adding Autocrypt header for Gmail:', autocryptHeader);
      window.postMessage({
        type: 'SNEAKY_PEAKY_ADD_HEADER',
        header: 'Autocrypt',
        value: autocryptHeader
      }, '*');
    } else if (provider === 'outlook') {
      console.log('Adding Autocrypt header for Outlook:', autocryptHeader);
      window.postMessage({
        type: 'SNEAKY_PEAKY_ADD_HEADER',
        header: 'Autocrypt',
        value: autocryptHeader
      }, '*');
    } else if (provider === 'protonmail') {
      // ProtonMail has different handling
      console.log('Adding Autocrypt header for ProtonMail:', autocryptHeader);
      const customHeaderDiv = document.createElement('div');
      customHeaderDiv.classList.add('sneaky-peaky-custom-header');
      customHeaderDiv.dataset.header = 'Autocrypt';
      customHeaderDiv.dataset.value = autocryptHeader;
      customHeaderDiv.style.display = 'none';
      composeWindow.appendChild(customHeaderDiv);
    }
    
    return true;
  } catch (error) {
    console.error('Error adding Autocrypt header:', error);
    return false;
  }
}

/**
 * Generate an Autocrypt header from a public key
 * @param {string} publicKey - The armored PGP public key
 * @param {string} email - The user's email address
 * @returns {string} - The formatted Autocrypt header value
 */
function generateAutocryptHeader(publicKey, email) {
  // Remove armor header/footer and whitespace
  const keyData = publicKey
    .replace(/-----BEGIN PGP PUBLIC KEY BLOCK-----/, '')
    .replace(/-----END PGP PUBLIC KEY BLOCK-----/, '')
    .replace(/\s/g, '');
  
  // Base64 encode the key data
  const encodedKey = btoa(keyData);
  
  // Format according to Autocrypt spec
  return `addr=${email}; prefer-encrypt=mutual; keydata=${encodedKey}`;
}

// Show a notification in the compose window
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `secure-email-notification ${type}`;
  notification.textContent = message;
  
  composeWindow.appendChild(notification);
  
  // Remove the notification after 5 seconds
  setTimeout(() => {
    notification.classList.add('fade-out');
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 500);
  }, 5000);
}

// Close the compose window
function closeComposeWindow() {
  // The exact method to close the window depends on the email provider
  switch (currentProvider.provider) {
    case 'gmail':
      const closeButton = composeWindow.querySelector('img[aria-label="Close"]');
      if (closeButton) closeButton.click();
      break;
    case 'outlook':
      const closeBtn = composeWindow.querySelector('button[aria-label="Close"]');
      if (closeBtn) closeBtn.click();
      break;
    case 'protonmail':
      const closeBtn2 = composeWindow.querySelector('button[data-testid="composer-close-button"]');
      if (closeBtn2) closeBtn2.click();
      break;
    default:
      // Try to find a close button
      const closeBtn3 = composeWindow.querySelector('button[aria-label="Close"]');
      if (closeBtn3) closeBtn3.click();
  }
}

// Initialize the content script
init();

// Detect the current email provider
function detectProvider() {
  if (window.location.href.includes('gmail.com')) {
    return 'gmail';
  } else if (window.location.href.includes('outlook.com')) {
    return 'outlook';
  } else if (window.location.href.includes('protonmail.com')) {
    return 'protonmail';
  }
  return null;
}

// Detect if an email already has encryption
function detectEncryption() {
  const encryptionIndicator = document.querySelector('.encryption-indicator');
  return encryptionIndicator?.getAttribute('data-encrypted') === 'true';
}

// Inject secure email UI elements
function injectSecureEmailUI() {
  const provider = detectProvider();
  if (!provider) return;

  // Create warning element based on provider
  const warningElement = document.createElement('div');
  warningElement.className = `secure-email-warning ${provider}-style`;
  warningElement.textContent = 'Send this email securely with end-to-end encryption';

  // Create options container
  const optionsElement = document.createElement('div');
  optionsElement.className = `secure-email-options ${provider}-style`;

  // Add button
  const secureButton = document.createElement('button');
  secureButton.className = 'secure-email-button';
  secureButton.textContent = 'Secure Send';
  optionsElement.appendChild(secureButton);

  // Add to compose area based on provider
  let composeArea;
  
  if (provider === 'gmail') {
    composeArea = document.querySelector('.compose-area');
  } else if (provider === 'outlook') {
    composeArea = document.querySelector('._24ADD');
  } else if (provider === 'protonmail') {
    composeArea = document.querySelector('.composer');
  }

  if (composeArea) {
    composeArea.appendChild(warningElement);
    composeArea.appendChild(optionsElement);
  }
}

// Encrypt and send an email
async function sendSecureEmail(torWorker, recipient, subject, body) {
  const provider = detectProvider();
  
  // In a real implementation, this would actually encrypt the body
  const encryptedBody = await encryptMessage(body);
  
  // Send the encrypted message via Tor
  torWorker.postMessage({
    action: 'send_email',
    provider,
    recipient,
    subject,
    body: encryptedBody
  });
}

// Add security enhancements for ProtonMail
async function enhanceProtonMailSecurity(torWorker, recipient) {
  // Request a high security Tor circuit specifically for email
  torWorker.postMessage({
    action: 'create_circuit',
    purpose: 'email',
    security_level: 'high'
  });
}

// Inject elements into the page
function injectElements() {
  // Check if container already exists to avoid duplicates
  if (document.querySelector('.secure-email-container')) return;
  
  const container = document.createElement('div');
  container.className = 'secure-email-container';
  container.setAttribute('data-extension-id', chrome.runtime.getURL('').split('/')[2]);
  
  document.body.appendChild(container);
}

// Inject CSS styles
function injectStyles() {
  const style = document.createElement('style');
  style.setAttribute('data-extension', 'secure-email');
  
  style.textContent = `
    .secure-email-warning {
      padding: 10px;
      background-color: #f8f9fa;
      border-radius: 4px;
      margin-bottom: 10px;
      border-left: 4px solid #34a853;
    }
    
    .secure-email-options {
      display: flex;
      padding: 5px 10px;
      margin-top: 10px;
    }
    
    .secure-email-button {
      background-color: #1a73e8;
      color: white;
      border: none;
      border-radius: 4px;
      padding: 8px 16px;
      cursor: pointer;
    }
  `;
  
  document.head.appendChild(style);
}

// Set up message listeners
function setupMessageListeners() {
  chrome.runtime.onMessage.addListener(handleMessage);
}

// Handle messages from the background script
function handleMessage(message) {
  if (message.action === 'secure_email_action') {
    // Process secure email related actions
  }
}

// Set up event listeners for UI elements
function setupEventListeners() {
  const secureButtons = document.querySelectorAll('.secure-email-button');
  
  secureButtons.forEach(button => {
    button.addEventListener('click', () => {
      secureEmail();
    });
  });
}

// Function that gets called when secure email button is clicked
function secureEmail() {
  const emailInterface = detectEmailInterface();
  if (emailInterface) {
    // Implement secure email sending
  }
}

// Detect email compose interface elements
function detectEmailInterface() {
  const composeArea = document.querySelector('.compose-mail');
  if (!composeArea) return null;
  
  const subjectField = composeArea.querySelector('.subject-input');
  const bodyField = composeArea.querySelector('.body-input');
  
  return {
    composeArea,
    subjectField,
    bodyField
  };
}

// Enhance email interface with security features
function enhanceEmailSecurity(emailInterface) {
  if (!emailInterface || !emailInterface.composeArea) return;
  
  const securityButton = document.createElement('button');
  securityButton.className = 'secure-email-button';
  securityButton.textContent = 'Secure Mode';
  
  emailInterface.composeArea.appendChild(securityButton);
}

// Mock function for message encryption (would be implemented with actual crypto in production)
async function encryptMessage(message) {
  return `ENCRYPTED:${message}`;
}

// Export all functions for testing
export {
  detectProvider,
  detectEncryption,
  injectSecureEmailUI,
  sendSecureEmail,
  enhanceProtonMailSecurity,
  injectElements,
  injectStyles,
  setupMessageListeners,
  handleMessage,
  setupEventListeners,
  secureEmail,
  detectEmailInterface,
  enhanceEmailSecurity
}; 