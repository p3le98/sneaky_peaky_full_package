/**
 * Sneaky Peaky Chat Extension - Secure Page Script
 * 
 * This content script specifically handles:
 * - Secure communication between web pages and the extension
 * - E2EE messages embedded in web pages
 * - Content obfuscation for sensitive information
 * - Secure clipboard operations
 */

(function() {
  'use strict';

  // Constants
  const SECURE_CLASS = 'sneaky-peaky-secure';
  const ENCRYPTED_CLASS = 'sneaky-peaky-encrypted';
  const MESSAGE_NAMESPACE = 'sneaky-peaky';

  // Cipher modes for obfuscation
  const CIPHER_MODES = {
    AES_GCM: 'aes-gcm',
    XOR: 'xor',
    CHACHA20: 'chacha20'
  };

  // Initialize secure page features
  function initialize() {
    // Set up message event listener for secure communication with page scripts
    window.addEventListener('message', handleWindowMessage, false);
    
    // Set up DOM mutation observer to detect and handle secure elements
    setupMutationObserver();
    
    // Find and process any existing secure elements
    processSecureElements();
    
    // Set up secure clipboard handling
    setupClipboardProtection();
    
    // Notify extension that secure page script is running
    notifyExtension({
      type: 'SECURE_PAGE_INITIALIZED',
      url: window.location.href
    });
  }

  // Process messages from page scripts
  function handleWindowMessage(event) {
    // Only accept messages from the same window
    if (event.source !== window) return;
    
    // Check if this is a message for our extension
    if (!event.data || event.data.namespace !== MESSAGE_NAMESPACE) return;
    
    const message = event.data;
    
    switch (message.action) {
      case 'encrypt':
        handleEncryptRequest(message, event.source);
        break;
      
      case 'decrypt':
        handleDecryptRequest(message, event.source);
        break;
      
      case 'secureClipboard':
        handleSecureClipboard(message, event.source);
        break;
      
      case 'verifySignature':
        handleVerifySignature(message, event.source);
        break;
    }
  }

  // Handle a request to encrypt content
  function handleEncryptRequest(message, source) {
    // Forward to extension for processing
    chrome.runtime.sendMessage({
      action: 'encrypt',
      data: message.data,
      options: message.options || {},
      requestId: message.requestId
    }, response => {
      // Send response back to the page script
      source.postMessage({
        namespace: MESSAGE_NAMESPACE,
        action: 'encrypt_response',
        requestId: message.requestId,
        data: response
      }, '*');
    });
  }

  // Handle a request to decrypt content
  function handleDecryptRequest(message, source) {
    // Forward to extension for processing
    chrome.runtime.sendMessage({
      action: 'decrypt',
      data: message.data,
      options: message.options || {},
      requestId: message.requestId
    }, response => {
      // Send response back to the page script
      source.postMessage({
        namespace: MESSAGE_NAMESPACE,
        action: 'decrypt_response',
        requestId: message.requestId,
        data: response
      }, '*');
    });
  }

  // Handle request to use secure clipboard functions
  function handleSecureClipboard(message, source) {
    // Forward to extension for processing
    chrome.runtime.sendMessage({
      action: 'secureClipboard',
      operation: message.operation,
      data: message.data,
      requestId: message.requestId
    }, response => {
      // Send response back to the page script
      source.postMessage({
        namespace: MESSAGE_NAMESPACE,
        action: 'secureClipboard_response',
        requestId: message.requestId,
        data: response
      }, '*');
    });
  }

  // Handle request to verify cryptographic signatures
  function handleVerifySignature(message, source) {
    // Forward to extension for processing
    chrome.runtime.sendMessage({
      action: 'verifySignature',
      data: message.data,
      signature: message.signature,
      publicKey: message.publicKey,
      requestId: message.requestId
    }, response => {
      // Send response back to the page script
      source.postMessage({
        namespace: MESSAGE_NAMESPACE,
        action: 'verifySignature_response',
        requestId: message.requestId,
        data: response
      }, '*');
    });
  }

  // Find and process elements marked for security handling
  function processSecureElements() {
    // Find elements with the secure class
    const secureElements = document.querySelectorAll('.' + SECURE_CLASS);
    
    secureElements.forEach(element => {
      // Process based on data attributes
      const mode = element.getAttribute('data-secure-mode') || 'obfuscate';
      
      switch (mode) {
        case 'encrypt':
          processEncryptedElement(element);
          break;
        
        case 'obfuscate':
          obfuscateElement(element);
          break;
        
        case 'redact':
          redactElement(element);
          break;
        
        case 'validate':
          validateElement(element);
          break;
      }
    });
  }

  // Process an element marked for encryption
  function processEncryptedElement(element) {
    // Check if this element contains encrypted content
    if (element.classList.contains(ENCRYPTED_CLASS)) {
      // Element contains encrypted content, attempt to decrypt
      const encryptedContent = element.getAttribute('data-encrypted-content');
      if (!encryptedContent) return;
      
      chrome.runtime.sendMessage({
        action: 'decrypt',
        data: encryptedContent
      }, response => {
        if (response && response.success) {
          // Replace content with decrypted version
          element.textContent = response.data;
          // Remove encrypted class to prevent reprocessing
          element.classList.remove(ENCRYPTED_CLASS);
        }
      });
    } else {
      // Element has content to be encrypted
      const content = element.textContent || element.value;
      
      chrome.runtime.sendMessage({
        action: 'encrypt',
        data: content
      }, response => {
        if (response && response.success) {
          // Store original content as encrypted attribute
          element.setAttribute('data-encrypted-content', response.data);
          // Add encrypted class to indicate processing
          element.classList.add(ENCRYPTED_CLASS);
          // Optionally replace with placeholder if desired
          if (element.getAttribute('data-secure-placeholder') === 'true') {
            element.textContent = '[Encrypted Content]';
          }
        }
      });
    }
  }

  // Apply obfuscation to an element's content
  function obfuscateElement(element) {
    const content = element.textContent;
    if (!content) return;
    
    // Simple obfuscation technique (not actual encryption)
    const obfuscated = simpleObfuscate(content);
    
    // Store original in data attribute
    element.setAttribute('data-original', content);
    element.textContent = obfuscated;
    
    // Add click handler to reveal on interaction
    element.addEventListener('click', function onceOnly() {
      element.textContent = content;
      this.removeEventListener('click', onceOnly);
      
      // Re-obfuscate after delay
      setTimeout(() => {
        if (document.contains(element)) {
          element.textContent = obfuscated;
          element.addEventListener('click', onceOnly);
        }
      }, 5000);
    });
  }

  // Apply redaction to sensitive content
  function redactElement(element) {
    const content = element.textContent;
    if (!content) return;
    
    // Store original in data attribute
    element.setAttribute('data-original', content);
    
    // Replace with redacted text
    element.textContent = content.replace(/\S/g, '●');
    
    // Add hover handler to temporarily reveal
    element.addEventListener('mouseenter', () => {
      element.textContent = content;
    });
    
    element.addEventListener('mouseleave', () => {
      element.textContent = content.replace(/\S/g, '●');
    });
  }

  // Validate element signature
  function validateElement(element) {
    const content = element.textContent;
    const signature = element.getAttribute('data-signature');
    const publicKeyId = element.getAttribute('data-public-key');
    
    if (!content || !signature || !publicKeyId) return;
    
    chrome.runtime.sendMessage({
      action: 'verifySignature',
      data: content,
      signature: signature,
      publicKeyId: publicKeyId
    }, response => {
      if (response && response.valid) {
        // Mark as validated
        element.classList.add('sneaky-peaky-verified');
        
        // Add verification badge
        const badge = document.createElement('span');
        badge.className = 'sneaky-peaky-verification-badge';
        badge.textContent = '✓';
        badge.title = 'Content verified';
        element.appendChild(badge);
      } else {
        // Mark as invalid
        element.classList.add('sneaky-peaky-invalid');
        
        // Add warning badge
        const badge = document.createElement('span');
        badge.className = 'sneaky-peaky-warning-badge';
        badge.textContent = '⚠';
        badge.title = 'Content verification failed';
        element.appendChild(badge);
      }
    });
  }

  // Setup clipboard protection
  function setupClipboardProtection() {
    // Monitor copy events
    document.addEventListener('copy', event => {
      // Check if copying from secure element
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;
      
      const range = selection.getRangeAt(0);
      const container = range.commonAncestorContainer.parentElement;
      
      // If copying from a secure element, handle specially
      if (container && (
        container.classList.contains(SECURE_CLASS) || 
        container.closest('.' + SECURE_CLASS)
      )) {
        const text = selection.toString();
        
        // If the element is meant to be protected, encrypt the clipboard content
        if (container.getAttribute('data-secure-clipboard') === 'true') {
          event.preventDefault();
          
          chrome.runtime.sendMessage({
            action: 'secureClipboard',
            operation: 'copy',
            data: text
          });
        }
      }
    });
  }

  // Set up mutation observer to watch for new secure elements
  function setupMutationObserver() {
    const observer = new MutationObserver(mutations => {
      let shouldProcess = false;
      
      // Check if any new secure elements were added
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              // Check direct class
              if (node.classList && node.classList.contains(SECURE_CLASS)) {
                shouldProcess = true;
              }
              
              // Check children
              if (node.querySelectorAll) {
                const secureChildren = node.querySelectorAll('.' + SECURE_CLASS);
                if (secureChildren.length > 0) {
                  shouldProcess = true;
                }
              }
            }
          });
        }
      });
      
      // Process secure elements if any were added
      if (shouldProcess) {
        processSecureElements();
      }
    });
    
    // Start observing the document
    observer.observe(document.documentElement, { 
      childList: true,
      subtree: true
    });
  }

  // Notify the extension of events
  function notifyExtension(data) {
    chrome.runtime.sendMessage(data);
  }

  // Simple string obfuscation (not secure, just for UI protection)
  function simpleObfuscate(str) {
    // Simple XOR with a fixed key - NOT cryptographically secure
    const key = 'sneakypeakyprotection';
    let result = '';
    
    for (let i = 0; i < str.length; i++) {
      const charCode = str.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      result += String.fromCharCode(((charCode & 0x7F) + 0x20) % 0x7F);
    }
    
    return result;
  }

  // Start initialization when DOM is fully loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})(); 