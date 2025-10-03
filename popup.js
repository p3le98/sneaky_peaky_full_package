/**
 * Popup Script
 * 
 * This script handles the popup UI functionality, including chat management,
 * security level selection, and feature management.
 */

import { SecurityLevel } from '../src/core/security-levels';

// Current security level and features state
let currentSecurityLevel = null;
let features = {};

// Onboarding Flow
let currentStep = 1;
const totalSteps = 3;

/**
 * Initialize the UI components
 */
function initializeUI() {
  // Show status message
  showStatus('Initializing extension...', 'info');
  
  // Set up radio buttons for security levels
  document.querySelectorAll('input[name="securityLevel"]').forEach(radio => {
    radio.addEventListener('change', async (e) => {
      const selectedLevel = e.target.value;
      await applySecurityLevel(selectedLevel);
    });
  });
  
  // Set up apply button
  const applyButton = document.getElementById('applyLevelButton');
  if (applyButton) {
    applyButton.addEventListener('click', applySelectedLevel);
  }

  // Initialize tooltips
  initializeTooltips();

  // Set up parameter strength meter
  const parameterInput = document.getElementById('onboardingParameter');
  if (parameterInput) {
    parameterInput.addEventListener('input', updateParameterStrength);
  }
}

/**
 * Initialize tooltips
 */
function initializeTooltips() {
  const tooltips = document.querySelectorAll('[data-tooltip]');
  tooltips.forEach(tooltip => {
    const content = tooltip.getAttribute('data-tooltip');
    tooltip.addEventListener('mouseenter', () => showTooltip(tooltip, content));
    tooltip.addEventListener('mouseleave', () => hideTooltip());
  });
}

/**
 * Show tooltip
 */
function showTooltip(element, content) {
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.textContent = content;
  
  const rect = element.getBoundingClientRect();
  tooltip.style.top = `${rect.bottom + 5}px`;
  tooltip.style.left = `${rect.left + (rect.width / 2)}px`;
  
  document.body.appendChild(tooltip);
  
  // Position tooltip
  const tooltipRect = tooltip.getBoundingClientRect();
  tooltip.style.transform = `translateX(-${tooltipRect.width / 2}px)`;
}

/**
 * Hide tooltip
 */
function hideTooltip() {
  const tooltip = document.querySelector('.tooltip');
  if (tooltip) {
    tooltip.remove();
  }
}

/**
 * Update parameter strength meter
 */
function updateParameterStrength() {
  const input = document.getElementById('onboardingParameter');
  const strengthBar = document.querySelector('.strength-bar');
  const strengthText = document.querySelector('.strength-text');
  
  if (!input || !strengthBar || !strengthText) return;
  
  const value = input.value;
  let strength = 0;
  
  // Check length
  if (value.length >= 12) strength += 25;
  else if (value.length >= 8) strength += 15;
  
  // Check character types
  if (/[A-Z]/.test(value)) strength += 25;
  if (/[a-z]/.test(value)) strength += 25;
  if (/[0-9]/.test(value)) strength += 15;
  if (/[_-]/.test(value)) strength += 10;
  
  // Update UI
  strengthBar.style.width = `${strength}%`;
  
  // Set color based on strength
  if (strength >= 80) {
    strengthBar.style.backgroundColor = '#4CAF50';
    strengthText.textContent = 'Strong';
  } else if (strength >= 60) {
    strengthBar.style.backgroundColor = '#FFC107';
    strengthText.textContent = 'Good';
  } else if (strength >= 40) {
    strengthBar.style.backgroundColor = '#FF9800';
    strengthText.textContent = 'Fair';
  } else {
    strengthBar.style.backgroundColor = '#F44336';
    strengthText.textContent = 'Weak';
  }
}

/**
 * Update the UI based on the security level
 */
function updateUIForSecurityLevel(level) {
  // Update metrics visualization
  updateSecurityLevelMetrics(level);
  
  // Show/hide appropriate feature sections
  const advancedFeatures = document.querySelector('.advanced-features');
  
  if (advancedFeatures) {
    if (level === SecurityLevel.ESSENTIAL) {
      advancedFeatures.style.display = 'none';
    } else {
      advancedFeatures.style.display = 'block';
      
      // Show/hide specific feature details
      const selfDestructFeature = document.getElementById('selfDestructFeature');
      const metadataFeature = document.getElementById('metadataFeature');
      const torFeature = document.getElementById('torFeature');
      
      if (selfDestructFeature) {
        selfDestructFeature.style.display = 'block';
        selfDestructFeature.setAttribute('open', '');
      }
      
      if (metadataFeature) {
        if (level === SecurityLevel.ENHANCED || level === SecurityLevel.MAXIMUM) {
          metadataFeature.style.display = 'block';
          metadataFeature.setAttribute('open', '');
        } else {
          metadataFeature.style.display = 'none';
        }
      }
      
      if (torFeature) {
        if (level === SecurityLevel.MAXIMUM) {
          torFeature.style.display = 'block';
          torFeature.setAttribute('open', '');
        } else {
          torFeature.style.display = 'none';
        }
      }
    }
  }

  // Update level info display
  updateLevelInfo(level);
}

/**
 * Update level information display
 */
function updateLevelInfo(level) {
  const levelInfo = document.getElementById('onboardingLevelInfo');
  if (!levelInfo) return;

  const levelData = {
    [SecurityLevel.ESSENTIAL]: {
      name: 'Essential',
      description: 'Basic encryption with self-destructing messages',
      features: [
        'End-to-end encryption',
        'Self-destructing messages',
        'Basic key management',
        'Autocrypt integration'
      ],
      size: '~50MB',
      performance: 'Fast'
    },
    [SecurityLevel.ENHANCED]: {
      name: 'Enhanced',
      description: 'Strong encryption with metadata protection',
      features: [
        'All Essential features',
        'ChaCha20 encryption',
        'X25519 key exchange',
        'Metadata protection',
        'Dummy traffic generation'
      ],
      size: '~200MB',
      performance: 'Moderate'
    },
    [SecurityLevel.MAXIMUM]: {
      name: 'Maximum',
      description: 'Highest security with Tor integration',
      features: [
        'All Enhanced features',
        'Tor network integration',
        'Circuit management',
        'Advanced cryptography',
        'Traffic analysis protection'
      ],
      size: '~500MB',
      performance: 'Intensive'
    }
  };

  const data = levelData[level];
  levelInfo.innerHTML = `
    <div class="level-info-content">
      <h3>${data.name}</h3>
      <p>${data.description}</p>
      <div class="level-details">
        <div class="detail-item">
          <span class="detail-label">Storage Size:</span>
          <span class="detail-value">${data.size}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">Performance Impact:</span>
          <span class="detail-value">${data.performance}</span>
        </div>
      </div>
      <div class="feature-list">
        ${data.features.map(feature => `
          <div class="feature-item">
            <span class="feature-icon">✓</span>
            <span class="feature-text">${feature}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * Enhanced onboarding flow with feedback
 */
async function nextStep() {
  if (currentStep === 1) {
    const parameter = document.getElementById('onboardingParameter').value;
    if (!validateParameter(parameter)) {
      showError('Please enter a valid parameter (8-32 characters)');
      return;
    }
  } else if (currentStep === 2) {
    const selectedLevel = document.querySelector('input[name="onboardingLevel"]:checked').value;
    try {
      showStatus('Setting security level...', 'info');
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityLevel',
        level: selectedLevel
      });
      
      if (!response.success) {
        showError(response.error);
        return;
      }
    } catch (error) {
      console.error('Error setting security level:', error);
      showError('Failed to set security level');
      return;
    }
  }

  if (currentStep < totalSteps) {
    showStep(currentStep + 1);
  }
}

/**
 * Show error message
 */
function showError(message) {
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-message';
  errorDiv.textContent = typeof message === 'string' ? message : message.message;
  
  const currentStep = document.querySelector('.onboarding-step.active');
  currentStep.insertBefore(errorDiv, currentStep.firstChild);
  
  setTimeout(() => errorDiv.remove(), 5000);
}

/**
 * Show status message
 */
function showStatus(message, type = 'info') {
  const statusDiv = document.createElement('div');
  statusDiv.className = `status-message ${type}`;
  statusDiv.textContent = message;
  
  const currentStep = document.querySelector('.onboarding-step.active');
  currentStep.insertBefore(statusDiv, currentStep.firstChild);
  
  setTimeout(() => statusDiv.remove(), 3000);
}

/**
 * Validate parameter
 */
function validateParameter(parameter) {
  return parameter.length >= 8 && 
         parameter.length <= 32 && 
         /^[a-zA-Z0-9_-]+$/.test(parameter);
}

// Initialize UI when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeUI);

/**
 * Set up event listeners for UI components
 */
function setupEventListeners() {
  // Set up feature toggles
  setupFeatureToggles();
  
  // Set up Tor controls
  setupTorControls();
  
  // Set up self-destruct messages
  setupSelfDestructControls();
  
  // Set up metadata protection
  setupMetadataProtectionControls();

  // Set up key generation
  const generateKeysButton = document.getElementById('generateKeysButton');
  if (generateKeysButton) {
    generateKeysButton.addEventListener('click', async () => {
      const userParameter = document.getElementById('userParameter').value;
      
      if (!userParameter) {
        showError('Please enter a parameter');
        return;
      }
      
      try {
        const response = await chrome.runtime.sendMessage({
          action: 'generateKeys',
          userParameter
        });
        
        if (response.success) {
          updateKeyInfo(response.keys);
          showSuccess('Keys generated successfully');
        } else {
          showError(response.error || 'Failed to generate keys');
        }
      } catch (error) {
        showError('Failed to generate keys: ' + error.message);
      }
    });
  } else {
    console.error('Generate keys button not found in the DOM');
  }
}

/**
 * Load the current security level from storage
 */
async function loadCurrentSecurityLevel() {
  try {
    const result = await chrome.storage.local.get('securityLevel');
    const currentLevel = result.securityLevel || SecurityLevel.ESSENTIAL;
    showStatus(`Security level: ${currentLevel}`, 'info');
    return currentLevel;
  } catch (error) {
    console.error('Error loading security level:', error);
    showStatus('Error loading security level', 'error');
    return null;
  }
}

/**
 * Apply the selected security level
 */
async function applySecurityLevel(selectedLevel) {
  if (!selectedLevel) {
    showStatus('Please select a security level', 'error');
    return;
  }

  try {
    showStatus(`Applying ${selectedLevel} security level...`, 'info');
    const result = await chrome.runtime.sendMessage({
      action: 'setSecurityLevel',
      level: selectedLevel
    });

    if (result.success) {
      showStatus(`Security level switched to ${selectedLevel}`, 'success');
      await loadCurrentSecurityLevel();
    } else {
      showStatus(`Failed to switch security level: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error('Error switching security level:', error);
    showStatus(`Error switching security level: ${error.message}`, 'error');
  }
}

/**
 * Update the performance metrics visualization for a security level
 */
function updateSecurityLevelMetrics(level) {
  const metrics = {
    [SecurityLevel.ESSENTIAL]: {
      latency: 'Low',
      bandwidth: 'High',
      features: ['Basic encryption', 'Standard routing']
    },
    [SecurityLevel.ENHANCED]: {
      latency: 'Medium',
      bandwidth: 'Medium',
      features: ['Enhanced encryption', 'Advanced routing', 'Traffic obfuscation']
    },
    [SecurityLevel.MAXIMUM]: {
      latency: 'High',
      bandwidth: 'Low',
      features: ['Maximum encryption', 'Multi-hop routing', 'Full traffic protection']
    }
  };

  const levelMetrics = metrics[level] || metrics[SecurityLevel.ESSENTIAL];
  // Update UI with metrics
  document.getElementById('latencyMetric').textContent = levelMetrics.latency;
  document.getElementById('bandwidthMetric').textContent = levelMetrics.bandwidth;
  document.getElementById('featuresMetric').textContent = levelMetrics.features.join(', ');
}

// Initialize security level
async function initializeSecurityLevel() {
  try {
    const currentLevel = await loadCurrentSecurityLevel();
    if (currentLevel) {
      updateUIForSecurityLevel(currentLevel);
      updateSecurityLevelMetrics(currentLevel);
    } else {
      showError('Failed to load security level');
    }
  } catch (error) {
    console.error('Error initializing security level:', error);
    showError('Error loading security level');
  }
}

// Initialize security level when popup loads
document.addEventListener('DOMContentLoaded', initializeSecurityLevel);

// Check if onboarding is needed
async function checkOnboardingStatus() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'checkOnboardingStatus' });
    if (!response.isOnboarded) {
      document.getElementById('onboardingFlow').style.display = 'block';
      document.getElementById('mainInterface').style.display = 'none';
    } else {
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
    }
  } catch (error) {
    console.error('Error checking onboarding status:', error);
  }
}

function showStep(step) {
  document.querySelectorAll('.onboarding-step').forEach(s => {
    s.classList.remove('active');
  });
  document.querySelector(`.onboarding-step[data-step="${step}"]`).classList.add('active');
  currentStep = step;
}

async function nextStep() {
  if (currentStep === 1) {
    const parameter = document.getElementById('onboardingParameter').value;
    if (!parameter || !validateParameter(parameter)) {
      showError('Please enter a valid parameter');
      return;
    }
  } else if (currentStep === 2) {
    const selectedLevel = document.querySelector('input[name="onboardingLevel"]:checked').value;
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityLevel',
        level: selectedLevel
      });
      if (!response.success) {
        showError('Failed to set security level');
        return;
      }
    } catch (error) {
      console.error('Error setting security level:', error);
      showError('Failed to set security level');
      return;
    }
  }

  if (currentStep < totalSteps) {
    showStep(currentStep + 1);
  }
}

function prevStep() {
  if (currentStep > 1) {
    showStep(currentStep - 1);
  }
}

async function completeOnboarding() {
  const parameter = document.getElementById('onboardingParameter').value;
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });

    if (response.success) {
      // Update completion screen with device info
      document.getElementById('onboardingDeviceId').textContent = response.keys.deviceId;
      document.getElementById('onboardingLevelName').textContent = 
        document.querySelector('input[name="onboardingLevel"]:checked').value.toUpperCase();

      // Mark as onboarded
      await chrome.runtime.sendMessage({ action: 'completeOnboarding' });

      // Show main interface
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
    } else {
      showError('Failed to generate keys');
    }
  } catch (error) {
    console.error('Error completing onboarding:', error);
    showError('Failed to complete setup');
  }
}

// Initialize onboarding when popup loads
document.addEventListener('DOMContentLoaded', async () => {
  await checkOnboardingStatus();
  
  // Set up parameter strength indicator
  const parameterInput = document.getElementById('onboardingParameter');
  if (parameterInput) {
    parameterInput.addEventListener('input', (e) => {
      updateParameterStrength(e.target.value);
    });
  }
});

// Enhanced parameter validation
function validateParameter(parameter) {
  if (!parameter) return false;
  
  // Check length
  if (parameter.length < 8 || parameter.length > 32) {
    showWarning('Parameter must be between 8 and 32 characters long');
    return false;
  }
  
  // Check character types
  const hasUpperCase = /[A-Z]/.test(parameter);
  const hasLowerCase = /[a-z]/.test(parameter);
  const hasNumbers = /[0-9]/.test(parameter);
  const hasSpecialChars = /[_-]/.test(parameter);
  
  if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChars) {
    showWarning('Parameter must include uppercase, lowercase, numbers, and special characters (_, -)');
    return false;
  }
  
  return true;
}

// Enhanced key generation with feedback
async function generateKeys() {
  const parameter = document.getElementById('userParameter').value;
  
  if (!validateParameter(parameter)) {
    return;
  }
  
  try {
    showStatus('Generating keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      showSuccess('Keys generated successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to generate keys',
      details: error.message
    });
  }
}

// Enhanced key verification with feedback
async function verifyKeys() {
  const parameter = document.getElementById('userParameter').value;
  
  if (!validateParameter(parameter)) {
    return;
  }
  
  try {
    showStatus('Verifying keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'verifyKeys',
      userParameter: parameter
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      showSuccess('Keys verified successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to verify keys',
      details: error.message
    });
  }
}

// Enhanced key recovery with feedback
async function recoverKeys() {
  const recoveryToken = document.getElementById('recoveryToken').value;
  
  if (!recoveryToken) {
    showWarning('Please enter a recovery token');
    return;
  }
  
  try {
    showStatus('Recovering keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'recoverKeys',
      recoveryToken
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      document.getElementById('newRecoveryToken').textContent = response.keys.newRecoveryToken;
      showSuccess('Keys recovered successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to recover keys',
      details: error.message
    });
  }
}

// Enhanced security level management with feedback
async function setSecurityLevel(level) {
  try {
    showStatus(`Switching to ${level} security level...`, 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'setSecurityLevel',
      level
    });
    
    if (response.success) {
      updateSecurityLevelUI(level);
      showSuccess(`Security level updated to ${level}`);
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to update security level',
      details: error.message
    });
  }
}

// Enhanced onboarding flow with feedback
async function nextStep() {
  if (currentStep === 1) {
    const parameter = document.getElementById('onboardingParameter').value;
    if (!validateParameter(parameter)) {
      return;
    }
  } else if (currentStep === 2) {
    const selectedLevel = document.querySelector('input[name="onboardingLevel"]:checked').value;
    try {
      showStatus('Setting security level...', 'info');
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityLevel',
        level: selectedLevel
      });
      
      if (!response.success) {
        showError(response.error);
        return;
      }
    } catch (error) {
      showError({
        message: 'Failed to set security level',
        details: error.message
      });
      return;
    }
  }

  if (currentStep < totalSteps) {
    showStep(currentStep + 1);
  }
}

// Enhanced onboarding completion with feedback
async function completeOnboarding() {
  const parameter = document.getElementById('onboardingParameter').value;
  try {
    showStatus('Completing setup...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });

    if (response.success) {
      document.getElementById('onboardingDeviceId').textContent = response.keys.deviceId;
      document.getElementById('onboardingLevelName').textContent = 
        document.querySelector('input[name="onboardingLevel"]:checked').value.toUpperCase();

      await chrome.runtime.sendMessage({ action: 'completeOnboarding' });
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
      showSuccess('Setup completed successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to complete setup',
      details: error.message
    });
  }
}

function updateSecurityLevelUI(level) {
  const radioButton = document.querySelector(`input[name="securityLevel"][value="${level}"]`);
  if (radioButton) {
    radioButton.checked = true;
  }
  updateSecurityLevelMetrics(level);
}

// Initialize security level when popup loads
document.addEventListener('DOMContentLoaded', initializeSecurityLevel);

// Add debug logging to message passing
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Received message in popup:', message);
  return true;
});

// Check if onboarding is needed
async function checkOnboardingStatus() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'checkOnboardingStatus' });
    if (!response.isOnboarded) {
      document.getElementById('onboardingFlow').style.display = 'block';
      document.getElementById('mainInterface').style.display = 'none';
    } else {
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
    }
  } catch (error) {
    console.error('Error checking onboarding status:', error);
  }
}

function showStep(step) {
  document.querySelectorAll('.onboarding-step').forEach(s => {
    s.classList.remove('active');
  });
  document.querySelector(`.onboarding-step[data-step="${step}"]`).classList.add('active');
  currentStep = step;
}

async function nextStep() {
  if (currentStep === 1) {
    const parameter = document.getElementById('onboardingParameter').value;
    if (!parameter || !validateParameter(parameter)) {
      showError('Please enter a valid parameter');
      return;
    }
  } else if (currentStep === 2) {
    const selectedLevel = document.querySelector('input[name="onboardingLevel"]:checked').value;
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityLevel',
        level: selectedLevel
      });
      if (!response.success) {
        showError('Failed to set security level');
        return;
      }
    } catch (error) {
      console.error('Error setting security level:', error);
      showError('Failed to set security level');
      return;
    }
  }

  if (currentStep < totalSteps) {
    showStep(currentStep + 1);
  }
}

function prevStep() {
  if (currentStep > 1) {
    showStep(currentStep - 1);
  }
}

async function completeOnboarding() {
  const parameter = document.getElementById('onboardingParameter').value;
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });

    if (response.success) {
      // Update completion screen with device info
      document.getElementById('onboardingDeviceId').textContent = response.keys.deviceId;
      document.getElementById('onboardingLevelName').textContent = 
        document.querySelector('input[name="onboardingLevel"]:checked').value.toUpperCase();

      // Mark as onboarded
      await chrome.runtime.sendMessage({ action: 'completeOnboarding' });

      // Show main interface
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
    } else {
      showError('Failed to generate keys');
    }
  } catch (error) {
    console.error('Error completing onboarding:', error);
    showError('Failed to complete setup');
  }
}

// Initialize onboarding when popup loads
document.addEventListener('DOMContentLoaded', async () => {
  await checkOnboardingStatus();
  
  // Set up parameter strength indicator
  const parameterInput = document.getElementById('onboardingParameter');
  if (parameterInput) {
    parameterInput.addEventListener('input', (e) => {
      updateParameterStrength(e.target.value);
    });
  }
});

// Enhanced parameter validation
function validateParameter(parameter) {
  if (!parameter) return false;
  
  // Check length
  if (parameter.length < 8 || parameter.length > 32) {
    showWarning('Parameter must be between 8 and 32 characters long');
    return false;
  }
  
  // Check character types
  const hasUpperCase = /[A-Z]/.test(parameter);
  const hasLowerCase = /[a-z]/.test(parameter);
  const hasNumbers = /[0-9]/.test(parameter);
  const hasSpecialChars = /[_-]/.test(parameter);
  
  if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChars) {
    showWarning('Parameter must include uppercase, lowercase, numbers, and special characters (_, -)');
    return false;
  }
  
  return true;
}

// Enhanced key generation with feedback
async function generateKeys() {
  const parameter = document.getElementById('userParameter').value;
  
  if (!validateParameter(parameter)) {
    return;
  }
  
  try {
    showStatus('Generating keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      showSuccess('Keys generated successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to generate keys',
      details: error.message
    });
  }
}

// Enhanced key verification with feedback
async function verifyKeys() {
  const parameter = document.getElementById('userParameter').value;
  
  if (!validateParameter(parameter)) {
    return;
  }
  
  try {
    showStatus('Verifying keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'verifyKeys',
      userParameter: parameter
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      showSuccess('Keys verified successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to verify keys',
      details: error.message
    });
  }
}

// Enhanced key recovery with feedback
async function recoverKeys() {
  const recoveryToken = document.getElementById('recoveryToken').value;
  
  if (!recoveryToken) {
    showWarning('Please enter a recovery token');
    return;
  }
  
  try {
    showStatus('Recovering keys...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'recoverKeys',
      recoveryToken
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      document.getElementById('newRecoveryToken').textContent = response.keys.newRecoveryToken;
      showSuccess('Keys recovered successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to recover keys',
      details: error.message
    });
  }
}

// Enhanced security level management with feedback
async function setSecurityLevel(level) {
  try {
    showStatus(`Switching to ${level} security level...`, 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'setSecurityLevel',
      level
    });
    
    if (response.success) {
      updateSecurityLevelUI(level);
      showSuccess(`Security level updated to ${level}`);
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to update security level',
      details: error.message
    });
  }
}

// Enhanced onboarding flow with feedback
async function nextStep() {
  if (currentStep === 1) {
    const parameter = document.getElementById('onboardingParameter').value;
    if (!validateParameter(parameter)) {
      return;
    }
  } else if (currentStep === 2) {
    const selectedLevel = document.querySelector('input[name="onboardingLevel"]:checked').value;
    try {
      showStatus('Setting security level...', 'info');
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityLevel',
        level: selectedLevel
      });
      
      if (!response.success) {
        showError(response.error);
        return;
      }
    } catch (error) {
      showError({
        message: 'Failed to set security level',
        details: error.message
      });
      return;
    }
  }

  if (currentStep < totalSteps) {
    showStep(currentStep + 1);
  }
}

// Enhanced onboarding completion with feedback
async function completeOnboarding() {
  const parameter = document.getElementById('onboardingParameter').value;
  try {
    showStatus('Completing setup...', 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'generateKeys',
      userParameter: parameter
    });

    if (response.success) {
      document.getElementById('onboardingDeviceId').textContent = response.keys.deviceId;
      document.getElementById('onboardingLevelName').textContent = 
        document.querySelector('input[name="onboardingLevel"]:checked').value.toUpperCase();

      await chrome.runtime.sendMessage({ action: 'completeOnboarding' });
      document.getElementById('onboardingFlow').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
      showSuccess('Setup completed successfully');
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to complete setup',
      details: error.message
    });
  }
}

// Set up radio buttons for security levels
document.querySelectorAll('input[name="securityLevel"]').forEach(radio => {
  radio.addEventListener('change', async (e) => {
    const selectedLevel = e.target.value;
    await applySecurityLevel(selectedLevel);
  });
});

/**
 * Load the current security level from storage
 */
async function loadCurrentSecurityLevel() {
  try {
    const result = await chrome.storage.local.get('securityLevel');
    const currentLevel = result.securityLevel || SecurityLevel.ESSENTIAL;
    showStatus(`Security level: ${currentLevel}`, 'info');
    return currentLevel;
  } catch (error) {
    console.error('Error loading security level:', error);
    showStatus('Error loading security level', 'error');
    return null;
  }
}

/**
 * Apply the selected security level
 */
async function applySecurityLevel(selectedLevel) {
  if (!selectedLevel) {
    showStatus('Please select a security level', 'error');
    return;
  }

  try {
    showStatus(`Applying ${selectedLevel} security level...`, 'info');
    const result = await chrome.runtime.sendMessage({
      action: 'setSecurityLevel',
      level: selectedLevel
    });

    if (result.success) {
      showStatus(`Security level switched to ${selectedLevel}`, 'success');
      await loadCurrentSecurityLevel();
    } else {
      showStatus(`Failed to switch security level: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error('Error switching security level:', error);
    showStatus(`Error switching security level: ${error.message}`, 'error');
  }
}

/**
 * Update the performance metrics visualization for a security level
 */
function updateSecurityLevelMetrics(level) {
  const metrics = {
    [SecurityLevel.ESSENTIAL]: {
      latency: 'Low',
      bandwidth: 'High',
      features: ['Basic encryption', 'Standard routing']
    },
    [SecurityLevel.ENHANCED]: {
      latency: 'Medium',
      bandwidth: 'Medium',
      features: ['Enhanced encryption', 'Advanced routing', 'Traffic obfuscation']
    },
    [SecurityLevel.MAXIMUM]: {
      latency: 'High',
      bandwidth: 'Low',
      features: ['Maximum encryption', 'Multi-hop routing', 'Full traffic protection']
    }
  };

  const levelMetrics = metrics[level] || metrics[SecurityLevel.ESSENTIAL];
  // Update UI with metrics
  document.getElementById('latencyMetric').textContent = levelMetrics.latency;
  document.getElementById('bandwidthMetric').textContent = levelMetrics.bandwidth;
  document.getElementById('featuresMetric').textContent = levelMetrics.features.join(', ');
}

// Initialize security level
async function initializeSecurityLevel() {
  try {
    const currentLevel = await loadCurrentSecurityLevel();
    if (currentLevel) {
      updateUIForSecurityLevel(currentLevel);
      updateSecurityLevelMetrics(currentLevel);
    } else {
      showError('Failed to load security level');
    }
  } catch (error) {
    console.error('Error initializing security level:', error);
    showError('Error loading security level');
  }
}

function updateSecurityLevelUI(level) {
  const radioButton = document.querySelector(`input[name="securityLevel"][value="${level}"]`);
  if (radioButton) {
    radioButton.checked = true;
  }
  updateSecurityLevelMetrics(level);
}

// Initialize security level when popup loads
document.addEventListener('DOMContentLoaded', initializeSecurityLevel); 