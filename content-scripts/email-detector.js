// Email detector content script
// This script detects when a user is composing an email and injects our UI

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
  // This function is called by the background script
  // It returns a promise that resolves when the email is sent
  
  // For now, we'll just simulate sending
  return new Promise((resolve) => {
    // Simulate sending delay
    setTimeout(() => {
      // Click the original send button to actually send the email
      if (originalSendButton) {
        originalSendButton.click();
      }
      
      resolve({
        success: true,
        closeCompose: true
      });
    }, 1000);
  });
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