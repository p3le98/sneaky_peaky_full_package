/**
 * Popup Script
 * 
 * This script handles the popup UI functionality, including chat management,
 * security tier selection, and feature management.
 */

// Current security tier and features state
let currentTier = 'essential';
let loadedFeatures = [];
let availableFeatures = [];
let performanceMetrics = {
  memory: 10,
  battery: 10,
  loading: 10
};

// Onboarding Flow
let currentStep = 1;
const totalSteps = 3;

/**
 * Initialize the UI components
 */
function initializeUI() {
  // Show status message
  showStatus('Initializing extension...', 'info');
  
  // Set up radio buttons for security tiers
  const tierRadios = document.querySelectorAll('input[name="securityTier"]');
  tierRadios.forEach(radio => {
    radio.addEventListener('change', function() {
      updateMetricsForTier(this.value);
    });
  });
  
  // Set up apply button
  const applyButton = document.getElementById('applyTierButton');
  if (applyButton) {
    applyButton.addEventListener('click', applySelectedTier);
  }
}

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
 * Load the current security tier from storage
 */
async function loadCurrentSecurityTier() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getSecurityTier' });
        
        if (response && response.success) {
      currentTier = response.tier;
      
      // Update radio button selection
      const radioButton = document.querySelector(`input[name="securityTier"][value="${currentTier}"]`);
      if (radioButton) {
        radioButton.checked = true;
      }
      
      // Update UI based on current tier
      updateUIForTier(currentTier);
      
      // Load feature information
      await loadFeatureInformation();
      
      showStatus(`Security tier: ${currentTier}`, 'info');
        } else {
      showStatus('Failed to get security tier', 'error');
    }
  } catch (error) {
    console.error('Error loading security tier:', error);
    showStatus('Error loading security tier', 'error');
  }
}

/**
 * Apply the selected security tier
 */
async function applySelectedTier() {
  const selectedTier = document.querySelector('input[name="securityTier"]:checked').value;
  
  if (selectedTier === currentTier) {
    showStatus(`Already using ${selectedTier} tier`, 'info');
      return;
    }
    
  showStatus(`Applying ${selectedTier} security tier...`, 'info');
  
  try {
    const result = await chrome.runtime.sendMessage({ 
      action: 'setSecurityTier', 
      tier: selectedTier 
    });
    
    if (result && result.success) {
      currentTier = selectedTier;
      
      // Update UI for the new tier
      updateUIForTier(currentTier);
      
      // Reload feature information
      await loadFeatureInformation();
      
      showStatus(`Security tier switched to ${selectedTier}`, 'success');
    } else {
      showStatus(`Failed to switch security tier: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error('Error switching security tier:', error);
    showStatus(`Error switching security tier: ${error.message}`, 'error');
  }
}

/**
 * Update the UI based on the security tier
 */
function updateUIForTier(tier) {
  // Update metrics visualization
  updateMetricsForTier(tier);
  
  // Show/hide appropriate feature sections
  const advancedFeatures = document.querySelector('.advanced-features');
  
  if (advancedFeatures) {
    if (tier === 'essential') {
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
        if (tier === 'enhanced' || tier === 'maximum') {
          metadataFeature.style.display = 'block';
          metadataFeature.setAttribute('open', '');
              } else {
          metadataFeature.style.display = 'none';
        }
      }
      
      if (torFeature) {
        if (tier === 'maximum') {
          torFeature.style.display = 'block';
          torFeature.setAttribute('open', '');
        } else {
          torFeature.style.display = 'none';
        }
      }
    }
  }
}

/**
 * Update the performance metrics visualization for a security tier
 */
function updateMetricsForTier(tier) {
  // Set performance metrics for different tiers
  switch(tier) {
    case 'essential':
      performanceMetrics = {
        memory: 10,
        battery: 10,
        loading: 10
      };
      break;
    case 'enhanced':
      performanceMetrics = {
        memory: 40,
        battery: 30,
        loading: 35
      };
      break;
    case 'maximum':
      performanceMetrics = {
        memory: 70,
        battery: 65,
        loading: 80
      };
      break;
  }
  
  // Update UI
  updatePerformanceMetricsUI();
}

/**
 * Update the performance metrics UI elements
 */
function updatePerformanceMetricsUI() {
  // Update memory gauge
  const memoryGauge = document.getElementById('memoryGauge');
  const memoryValue = document.getElementById('memoryValue');
  
  if (memoryGauge && memoryValue) {
    memoryGauge.querySelector('.gauge-fill').style.width = `${performanceMetrics.memory}%`;
    
    if (performanceMetrics.memory < 30) {
      memoryValue.textContent = 'Low';
    } else if (performanceMetrics.memory < 60) {
      memoryValue.textContent = 'Medium';
      } else {
      memoryValue.textContent = 'High';
    }
  }
  
  // Update battery gauge
  const batteryGauge = document.getElementById('batteryGauge');
  const batteryValue = document.getElementById('batteryValue');
  
  if (batteryGauge && batteryValue) {
    batteryGauge.querySelector('.gauge-fill').style.width = `${performanceMetrics.battery}%`;
    
    if (performanceMetrics.battery < 30) {
      batteryValue.textContent = 'Minimal';
    } else if (performanceMetrics.battery < 60) {
      batteryValue.textContent = 'Moderate';
      } else {
      batteryValue.textContent = 'Significant';
    }
  }
  
  // Update loading gauge
  const loadingGauge = document.getElementById('loadingGauge');
  const loadingValue = document.getElementById('loadingValue');
  
  if (loadingGauge && loadingValue) {
    loadingGauge.querySelector('.gauge-fill').style.width = `${performanceMetrics.loading}%`;
    
    if (performanceMetrics.loading < 30) {
      loadingValue.textContent = 'Fast';
    } else if (performanceMetrics.loading < 60) {
      loadingValue.textContent = 'Medium';
    } else {
      loadingValue.textContent = 'Slow';
    }
  }
}

/**
 * Load information about available and loaded features
 */
async function loadFeatureInformation() {
  try {
    // Get loaded features
    const loadedResult = await chrome.runtime.sendMessage({
      action: 'getLoadedFeatures'
    });
    
    if (loadedResult && loadedResult.success) {
      loadedFeatures = loadedResult.features;
    }
    
    // Get available features for current tier
    const availableResult = await chrome.runtime.sendMessage({
      action: 'getAvailableFeaturesForTier',
      tier: currentTier
    });
    
    if (availableResult && availableResult.success) {
      availableFeatures = availableResult.features;
    }
    
    // Update feature status indicators
    updateFeatureStatusIndicators();
  } catch (error) {
    console.error('Error loading feature information:', error);
  }
}

/**
 * Update the feature status indicators in the UI
 */
function updateFeatureStatusIndicators() {
  // Get all feature cards
  const featureCards = document.querySelectorAll('.feature-card');
  
  featureCards.forEach(card => {
    const featureId = card.dataset.feature;
    const indicator = card.querySelector('.status-indicator');
    
    if (indicator) {
      // Check if feature is loaded
      const isLoaded = loadedFeatures.includes(featureId);
      const isAvailable = availableFeatures.includes(featureId);
      
      // Update indicator
      if (isLoaded) {
        indicator.classList.add('active');
        } else {
        indicator.classList.remove('active');
      }
      
      // Update card style
      if (isAvailable) {
        card.style.opacity = '1';
      } else {
        card.style.opacity = '0.5';
      }
    }
  });
}

/**
 * Set up feature toggles
 */
function setupFeatureToggles() {
  // Set up handlers for toggling individual features
  document.querySelectorAll('.feature-card').forEach(card => {
    card.addEventListener('click', async function() {
      const featureId = this.dataset.feature;
      
      // Skip if feature is not available in current tier
      if (!availableFeatures.includes(featureId)) {
        showStatus(`Feature ${featureId} not available in ${currentTier} tier`, 'warning');
        return;
      }
      
      const isLoaded = loadedFeatures.includes(featureId);
      
      try {
        let result;
        if (isLoaded) {
          // Unload the feature
          result = await chrome.runtime.sendMessage({
            action: 'unloadFeature',
            featureId
          });
        } else {
          // Load the feature
          result = await chrome.runtime.sendMessage({
            action: 'loadFeature',
            featureId
          });
        }
        
        if (result && result.success) {
          // Reload feature information
          await loadFeatureInformation();
          
          showStatus(`Feature ${isLoaded ? 'unloaded' : 'loaded'}: ${featureId}`, 'success');
        } else {
          showStatus(`Failed to ${isLoaded ? 'unload' : 'load'} feature: ${featureId}`, 'error');
        }
      } catch (error) {
        console.error(`Error toggling feature ${featureId}:`, error);
        showStatus(`Error toggling feature: ${error.message}`, 'error');
      }
    });
  });
}

/**
 * Set up Tor controls
 */
function setupTorControls() {
  // Connect button
  const connectButton = document.getElementById('connectTorButton');
  if (connectButton) {
    connectButton.addEventListener('click', async function() {
      try {
        showStatus('Connecting to Tor...', 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'connectTor'
        });
        
        if (result && result.success) {
          showStatus('Connected to Tor', 'success');
          updateTorStatus('connected');
      } else {
          showStatus(`Failed to connect to Tor: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error connecting to Tor:', error);
        showStatus(`Error connecting to Tor: ${error.message}`, 'error');
      }
    });
  }
  
  // Disconnect button
  const disconnectButton = document.getElementById('disconnectTorButton');
  if (disconnectButton) {
    disconnectButton.addEventListener('click', async function() {
      try {
        showStatus('Disconnecting from Tor...', 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'disconnectTor'
        });
        
        if (result && result.success) {
          showStatus('Disconnected from Tor', 'success');
          updateTorStatus('disconnected');
        } else {
          showStatus(`Failed to disconnect from Tor: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error disconnecting from Tor:', error);
        showStatus(`Error disconnecting from Tor: ${error.message}`, 'error');
    }
  });
}

  // Rotate circuit button
  const rotateButton = document.getElementById('rotateCircuitButton');
  if (rotateButton) {
    rotateButton.addEventListener('click', async function() {
      try {
        showStatus('Rotating Tor circuit...', 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'rotateCircuit'
        });
        
        if (result && result.success) {
          showStatus('Tor circuit rotated', 'success');
          updateCircuitInfo(result.circuit);
    } else {
          showStatus(`Failed to rotate Tor circuit: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error rotating Tor circuit:', error);
        showStatus(`Error rotating Tor circuit: ${error.message}`, 'error');
    }
  });
}

  // Transport type selector
  const transportSelect = document.getElementById('transportType');
  if (transportSelect) {
    transportSelect.addEventListener('change', async function() {
      try {
        const transportType = this.value;
        
        showStatus(`Setting transport type to ${transportType}...`, 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'setTransportType',
          transportType
        });
        
        if (result && result.success) {
          showStatus(`Transport type set to ${transportType}`, 'success');
    } else {
          showStatus(`Failed to set transport type: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error setting transport type:', error);
        showStatus(`Error setting transport type: ${error.message}`, 'error');
    }
  });
}

  // Stealth mode toggle
  const stealthToggle = document.getElementById('stealthMode');
  if (stealthToggle) {
    stealthToggle.addEventListener('change', async function() {
      try {
        const enabled = this.checked;
        
        showStatus(`${enabled ? 'Enabling' : 'Disabling'} stealth mode...`, 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'setStealthMode',
          enabled
        });
        
        if (result && result.success) {
          showStatus(`Stealth mode ${enabled ? 'enabled' : 'disabled'}`, 'success');
    } else {
          showStatus(`Failed to set stealth mode: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error setting stealth mode:', error);
        showStatus(`Error setting stealth mode: ${error.message}`, 'error');
      }
    });
  }
  
  // Add bridge button
  const addBridgeButton = document.getElementById('addBridgeButton');
  if (addBridgeButton) {
    addBridgeButton.addEventListener('click', async function() {
      try {
        const bridgeInput = document.getElementById('bridgeInput');
        const bridgeAddress = bridgeInput.value.trim();
        
        if (!bridgeAddress) {
          showStatus('Please enter a bridge address', 'warning');
          return;
        }
        
        showStatus('Adding bridge...', 'info');
        
        const result = await chrome.runtime.sendMessage({
          action: 'addBridge',
          bridge: { address: bridgeAddress }
        });
        
        if (result && result.success) {
          showStatus('Bridge added', 'success');
          bridgeInput.value = '';
          updateBridgeList();
        } else {
          showStatus(`Failed to add bridge: ${result?.error || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error adding bridge:', error);
        showStatus(`Error adding bridge: ${error.message}`, 'error');
    }
  });
}

  // Fetch and display Tor status on load
  if (currentTier === 'maximum') {
    fetchTorStatus();
  }
}

/**
 * Update the Tor status display
 */
function updateTorStatus(status) {
  const torStatus = document.getElementById('torStatus');
  if (torStatus) {
    torStatus.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    torStatus.className = 'tor-status ' + status;
  }
}

/**
 * Update the circuit information display
 */
function updateCircuitInfo(circuit) {
  const circuitInfo = document.getElementById('circuitInfo');
  if (circuitInfo && circuit) {
    const createdAt = new Date(circuit.createdAt).toLocaleTimeString();
    
    let html = `
      <div>Circuit ID: ${circuit.id}</div>
      <div>Created: ${createdAt}</div>
      <div>Messages: ${circuit.messageCount}</div>
    `;
    
    if (circuit.nodes && circuit.nodes.length > 0) {
      html += '<div>Nodes: ';
      circuit.nodes.forEach((node, index) => {
        html += `${index > 0 ? ' → ' : ''}${node.role}`;
      });
      html += '</div>';
    }
    
    circuitInfo.innerHTML = html;
  } else if (circuitInfo) {
    circuitInfo.innerHTML = 'No active circuit';
  }
}

/**
 * Update the bridge list display
 */
async function updateBridgeList() {
  try {
    const result = await chrome.runtime.sendMessage({
      action: 'getConnectionStatus'
    });
    
    if (result && result.bridges) {
      const bridgeList = document.getElementById('bridgeList');
      if (bridgeList) {
        bridgeList.innerHTML = '';
        
        if (result.bridges.length === 0) {
          bridgeList.innerHTML = '<div>No bridges configured</div>';
  } else {
          result.bridges.forEach(bridge => {
            const bridgeItem = document.createElement('div');
            bridgeItem.className = 'bridge-item';
            
            const bridgeAddress = document.createElement('span');
            bridgeAddress.textContent = bridge.address;
            
            const removeButton = document.createElement('button');
            removeButton.className = 'secondary-button';
            removeButton.textContent = 'Remove';
            removeButton.addEventListener('click', () => removeBridge(bridge.address));
            
            bridgeItem.appendChild(bridgeAddress);
            bridgeItem.appendChild(removeButton);
            bridgeList.appendChild(bridgeItem);
          });
        }
      }
    }
  } catch (error) {
    console.error('Error updating bridge list:', error);
  }
}

/**
 * Remove a bridge
 */
async function removeBridge(bridgeAddress) {
  try {
    showStatus('Removing bridge...', 'info');
    
    const result = await chrome.runtime.sendMessage({
      action: 'removeBridge',
      bridgeAddress
    });
    
    if (result && result.success) {
      showStatus('Bridge removed', 'success');
      updateBridgeList();
    } else {
      showStatus(`Failed to remove bridge: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error('Error removing bridge:', error);
    showStatus(`Error removing bridge: ${error.message}`, 'error');
  }
}

/**
 * Fetch and display the current Tor status
 */
async function fetchTorStatus() {
  try {
    const result = await chrome.runtime.sendMessage({
      action: 'getConnectionStatus'
    });
    
    if (result) {
      // Update status
      updateTorStatus(result.connected ? 'connected' : 'disconnected');
      
      // Update circuit info
      if (result.currentCircuit) {
        updateCircuitInfo(result.currentCircuit);
      }
      
      // Update bridges list
      updateBridgeList();
      
      // Update transport type
      const transportSelect = document.getElementById('transportType');
      if (transportSelect && result.transportType) {
        transportSelect.value = result.transportType;
      }
      
      // Update stealth mode
      const stealthToggle = document.getElementById('stealthMode');
      if (stealthToggle) {
        stealthToggle.checked = result.stealthMode;
      }
    }
  } catch (error) {
    console.error('Error fetching Tor status:', error);
  }
}

/**
 * Set up self-destruct message controls
 */
function setupSelfDestructControls() {
  const createButton = document.getElementById('createSelfDestructButton');
  if (createButton) {
    createButton.addEventListener('click', async function() {
      try {
        const messageInput = document.getElementById('selfDestructMessage');
        const durationSelect = document.getElementById('selfDestructDuration');
        
        const message = messageInput.value.trim();
        const duration = durationSelect.value;
        
    if (!message) {
          showStatus('Please enter a message', 'warning');
      return;
    }
    
        showStatus('Creating self-destruct message...', 'info');
    
        const result = await chrome.runtime.sendMessage({
          action: 'createSelfDestruct',
      data: {
        message,
            duration,
            readOnce: true
          }
        });
        
        if (result && result.success) {
          showStatus('Self-destruct message created', 'success');
          messageInput.value = '';
          
          // Add link to the list
          addSelfDestructLink(result.data);
    } else {
          showStatus(`Failed to create self-destruct message: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error('Error creating self-destruct message:', error);
        showStatus(`Error creating self-destruct message: ${error.message}`, 'error');
      }
    });
  }
}

/**
 * Add a self-destruct message link to the UI
 */
function addSelfDestructLink(messageData) {
  const linksList = document.getElementById('selfDestructLinks');
  if (linksList) {
    const linkItem = document.createElement('div');
    linkItem.className = 'self-destruct-link';
    
    const expiryTime = new Date(messageData.expiresAt).toLocaleString();
    
    const linkInfo = document.createElement('span');
    linkInfo.textContent = `Message expires: ${expiryTime}`;
    
    const copyButton = document.createElement('button');
    copyButton.className = 'secondary-button';
    copyButton.textContent = 'Copy Link';
    copyButton.addEventListener('click', () => {
      const messageUrl = `${window.location.origin}/view-message.html?id=${messageData.messageId}`;
      navigator.clipboard.writeText(messageUrl);
    showStatus('Link copied to clipboard', 'success');
    });
    
    linkItem.appendChild(linkInfo);
    linkItem.appendChild(copyButton);
    linksList.appendChild(linkItem);
  }
}

/**
 * Set up metadata protection controls
 */
function setupMetadataProtectionControls() {
  // Header scrubbing toggle
  const headerToggle = document.getElementById('headerScrubbing');
  if (headerToggle) {
    headerToggle.addEventListener('change', async function() {
      await toggleProtectionFeature('headerScrubbing', this.checked);
    });
  }
  
  // Dummy traffic toggle
  const dummyToggle = document.getElementById('dummyTraffic');
  if (dummyToggle) {
    dummyToggle.addEventListener('change', async function() {
      await toggleProtectionFeature('dummyTraffic', this.checked);
    });
  }
  
  // Get current protection status
  if (currentTier === 'enhanced' || currentTier === 'maximum') {
    fetchProtectionStatus();
  }
}

/**
 * Toggle a protection feature
 */
async function toggleProtectionFeature(feature, enabled) {
  try {
    showStatus(`${enabled ? 'Enabling' : 'Disabling'} ${feature}...`, 'info');
    
    const result = await chrome.runtime.sendMessage({
      action: 'toggleProtectionFeature',
      feature,
      enabled
    });
    
    if (result && result.success) {
      showStatus(`${feature} ${enabled ? 'enabled' : 'disabled'}`, 'success');
      fetchProtectionStatus();
    } else {
      showStatus(`Failed to toggle ${feature}: ${result?.error || 'Unknown error'}`, 'error');
    }
  } catch (error) {
    console.error(`Error toggling ${feature}:`, error);
    showStatus(`Error toggling ${feature}: ${error.message}`, 'error');
  }
}

/**
 * Fetch and display the current protection status
 */
async function fetchProtectionStatus() {
  try {
    const result = await chrome.runtime.sendMessage({
      action: 'getProtectionStatus'
    });
    
    if (result && result.success) {
      const status = result.data;
      
      // Update toggles
      const headerToggle = document.getElementById('headerScrubbing');
      const dummyToggle = document.getElementById('dummyTraffic');
      
      if (headerToggle) {
        headerToggle.checked = status.headerScrubbing;
      }
      
      if (dummyToggle) {
        dummyToggle.checked = status.dummyTraffic;
      }
      
      // Update status display
      const statusContainer = document.getElementById('protectionStatus');
      if (statusContainer) {
        const activeFeatures = [];
        
        if (status.headerScrubbing) activeFeatures.push('Header scrubbing');
        if (status.dummyTraffic) activeFeatures.push('Dummy traffic');
        
        if (activeFeatures.length > 0) {
          statusContainer.innerHTML = `
            <strong>Active protections:</strong>
            <ul>
              ${activeFeatures.map(feature => `<li>${feature}</li>`).join('')}
            </ul>
          `;
    } else {
          statusContainer.innerHTML = 'No active protections';
        }
      }
    }
  } catch (error) {
    console.error('Error fetching protection status:', error);
  }
}

/**
 * Show a status message to the user
 */
function showStatus(message, type = 'info') {
  const statusElement = document.getElementById('statusMessage');
  if (statusElement) {
    statusElement.textContent = message;
    statusElement.className = 'status-message ' + type;
    statusElement.style.display = 'block';
    
    // Hide after 5 seconds if not an error
    if (type !== 'error') {
      setTimeout(() => {
        statusElement.style.display = 'none';
      }, 5000);
    }
  }
}

// Parameter validation and strength calculation
function calculateParameterStrength(parameter) {
  let strength = 0;
  
  // Length check
  if (parameter.length >= 12) strength += 2;
  else if (parameter.length >= 8) strength += 1;
  
  // Character variety
  if (/[A-Z]/.test(parameter)) strength += 1;
  if (/[a-z]/.test(parameter)) strength += 1;
  if (/[0-9]/.test(parameter)) strength += 1;
  if (/[_-]/.test(parameter)) strength += 1;
  
  return Math.min(strength, 5); // Max strength of 5
}

function updateParameterStrength(parameter) {
  const strength = calculateParameterStrength(parameter);
  const strengthBar = document.querySelector('.strength-bar');
  const strengthText = document.querySelector('.strength-text');
  
  // Update strength bar
  strengthBar.style.width = `${(strength / 5) * 100}%`;
  
  // Update strength text
  const strengthLabels = ['Very Weak', 'Weak', 'Medium', 'Strong', 'Very Strong'];
  strengthText.textContent = strengthLabels[strength - 1];
  
  // Update colors
  const colors = ['#ff4444', '#ffbb33', '#ffeb3b', '#00C851', '#007E33'];
  strengthBar.style.backgroundColor = colors[strength - 1];
}

// Event listeners for parameter input
document.getElementById('userParameter').addEventListener('input', (e) => {
  updateParameterStrength(e.target.value);
});

// Key verification
document.getElementById('verifyKeysButton').addEventListener('click', async () => {
  const userParameter = document.getElementById('userParameter').value;
  
  if (!userParameter) {
    showError('Please enter your parameter');
    return;
  }
  
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'verifyKeys',
      userParameter
    });
    
    if (response.success) {
      updateKeyInfo(response.keys);
      showSuccess('Keys verified successfully');
    } else {
      showError(response.error || 'Invalid parameter or no keys found');
    }
  } catch (error) {
    showError('Failed to verify keys: ' + error.message);
  }
});

// Key recovery functionality
document.getElementById('recoverKeysButton').addEventListener('click', async () => {
  const recoveryToken = document.getElementById('recoveryToken').value;
  
  if (!recoveryToken) {
    showError('Please enter a recovery token');
    return;
  }
  
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'recoverKeys',
      recoveryToken
    });
    
    if (response.success) {
      // Update key info
      updateKeyInfo(response);
      
      // Show new recovery token
      document.getElementById('newRecoveryToken').textContent = response.newRecoveryToken;
      
      // Clear input
      document.getElementById('recoveryToken').value = '';
      
      showSuccess('Keys recovered successfully');
    } else {
      showError(response.error || 'Failed to recover keys');
    }
  } catch (error) {
    showError('Failed to recover keys: ' + error.message);
  }
});

// Update key information display
function updateKeyInfo(keys) {
  document.getElementById('deviceId').textContent = keys.deviceId || 'Not available';
  document.getElementById('keyStatus').textContent = 'Active';
  
  // Update last accessed time
  if (keys.metadata) {
    const lastAccessed = new Date(keys.metadata.lastAccessed).toLocaleString();
    document.getElementById('lastAccessed').textContent = lastAccessed;
  }
  
  // Update UI to show keys are present
  document.getElementById('keyManagement').classList.add('has-keys');
}

// Show success message
function showSuccess(message) {
  const status = document.getElementById('keyStatus');
  status.textContent = message;
  status.classList.add('success');
  setTimeout(() => {
    status.classList.remove('success');
    status.textContent = 'Active';
  }, 3000);
}

// Show error message
function showError(error) {
  const statusMessage = document.getElementById('statusMessage');
  if (!statusMessage) return;

  // Clear any existing messages
  statusMessage.className = 'status-message error';
  statusMessage.style.display = 'block';

  // Format error message
  let errorMessage = error.message || 'An unexpected error occurred.';
  if (error.details) {
    errorMessage += `\nDetails: ${error.details}`;
  }

  statusMessage.textContent = errorMessage;

  // Auto-hide after 5 seconds
  setTimeout(() => {
    statusMessage.style.display = 'none';
  }, 5000);
}

// Initialize the popup
document.addEventListener('DOMContentLoaded', async () => {
  // Check if keys exist
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'checkKeys'
    });
    
    if (response.hasKeys) {
      updateKeyInfo(response.keys);
    }
  } catch (error) {
    console.error('Failed to check keys:', error);
  }
});

// Initialize the popup when it loads
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Popup loaded, initializing...');
  
  try {
    // Initialize UI components
    initializeUI();
    
    // Set up event listeners
    setupEventListeners();
    
    // Load current security tier
    await loadCurrentSecurityTier();
    
    // Security options toggle button
    const securityOptionsToggle = document.getElementById('securityOptionsToggle');
    const securityOptions = document.getElementById('securityOptions');

    if (securityOptionsToggle && securityOptions) {
      securityOptionsToggle.addEventListener('click', function() {
        securityOptions.open = !securityOptions.open;
      });
    }

    // Remove subject line protection toggle
    if (securityOptions) {
      const featuresList = securityOptions.querySelector('.features-list');
      if (featuresList) {
        // Remove subject line protection from active features
        const activeFeatures = Array.from(featuresList.children)
          .filter(feature => feature.textContent !== 'Subject line protection');
        featuresList.innerHTML = '';
        activeFeatures.forEach(feature => featuresList.appendChild(feature));
      }
    }

    console.log('Popup initialization completed');
  } catch (error) {
    console.error('Error initializing popup:', error);
    showStatus('Error initializing extension', 'error');
  }
});

// Add debug logging to message passing
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Received message in popup:', message);
  return true;
});

// Security tier management
async function initializeSecurityTier() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getSecurityTier'
    });
    
    if (response.success) {
      updateSecurityTierUI(response.tier);
    } else {
      showError('Failed to load security tier');
    }
  } catch (error) {
    console.error('Error initializing security tier:', error);
    showError('Error loading security tier');
  }
}

function updateSecurityTierUI(tier) {
  // Update radio button selection
  const radioButton = document.querySelector(`input[name="securityTier"][value="${tier.name.toLowerCase()}"]`);
  if (radioButton) {
    radioButton.checked = true;
  }
  
  // Update tier info display
  const tierInfo = document.getElementById('tierInfo');
  if (tierInfo) {
    tierInfo.innerHTML = `
      <h3>${tier.name}</h3>
      <p>${tier.description}</p>
      <div class="tier-details">
        <div class="detail-item">
          <span class="detail-label">Storage Size:</span>
          <span class="detail-value">${tier.storageSize}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">Key Size:</span>
          <span class="detail-value">${tier.keySize} bits</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">Key Rotation:</span>
          <span class="detail-value">${Math.floor(tier.keyRotationInterval / (24 * 60 * 60 * 1000))} days</span>
        </div>
      </div>
    `;
  }
}

// Set up security tier radio buttons
document.querySelectorAll('input[name="securityTier"]').forEach(radio => {
  radio.addEventListener('change', async function() {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityTier',
        tier: this.value
      });
      
      if (response.success) {
        updateSecurityTierUI(response.tier);
        showSuccess(`Security tier updated to ${response.tier.name}`);
      } else {
        showError(response.error || 'Failed to update security tier');
      }
    } catch (error) {
      console.error('Error setting security tier:', error);
      showError('Failed to update security tier');
    }
  });
});

// Initialize security tier when popup loads
document.addEventListener('DOMContentLoaded', async () => {
  await initializeSecurityTier();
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
    const selectedTier = document.querySelector('input[name="onboardingTier"]:checked').value;
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityTier',
        tier: selectedTier
      });
      if (!response.success) {
        showError('Failed to set security tier');
        return;
      }
    } catch (error) {
      console.error('Error setting security tier:', error);
      showError('Failed to set security tier');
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
      document.getElementById('onboardingTierName').textContent = 
        document.querySelector('input[name="onboardingTier"]:checked').value.toUpperCase();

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

// Enhanced security tier management with feedback
async function setSecurityTier(tier) {
  try {
    showStatus(`Switching to ${tier} security tier...`, 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'setSecurityTier',
      tier
    });
    
    if (response.success) {
      updateSecurityTierUI(response.tier);
      showSuccess(`Security tier updated to ${tier}`);
    } else {
      showError(response.error);
    }
  } catch (error) {
    showError({
      message: 'Failed to update security tier',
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
    const selectedTier = document.querySelector('input[name="onboardingTier"]:checked').value;
    try {
      showStatus('Setting security tier...', 'info');
      const response = await chrome.runtime.sendMessage({
        action: 'setSecurityTier',
        tier: selectedTier
      });
      
      if (!response.success) {
        showError(response.error);
        return;
      }
    } catch (error) {
      showError({
        message: 'Failed to set security tier',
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
      document.getElementById('onboardingTierName').textContent = 
        document.querySelector('input[name="onboardingTier"]:checked').value.toUpperCase();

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