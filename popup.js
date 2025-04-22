/**
 * Popup Script
 * 
 * This script handles the popup UI, including Tor connection status,
 * circuit management, and email sending through Tor.
 */

document.addEventListener('DOMContentLoaded', function() {
  // Initialize the UI
  initializeUI();
  
  // Set up event listeners
  setupEventListeners();
  
  // Load current security tier
  loadCurrentSecurityTier();
  
  // Initialize feature status indicators
  updateFeatureStatusIndicators();
});

// Current security tier and features state
let currentTier = 'essential';
let loadedFeatures = [];
let availableFeatures = [];
let performanceMetrics = {
  memory: 10,
  battery: 10,
  loading: 10
};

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
  // Subject line protection toggle
  const subjectToggle = document.getElementById('subjectProtection');
  if (subjectToggle) {
    subjectToggle.addEventListener('change', async function() {
      await toggleProtectionFeature('subjectProtection', this.checked);
    });
  }
  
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
      const subjectToggle = document.getElementById('subjectProtection');
      const headerToggle = document.getElementById('headerScrubbing');
      const dummyToggle = document.getElementById('dummyTraffic');
      
      if (subjectToggle) {
        subjectToggle.checked = status.subjectProtection;
      }
      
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
        
        if (status.subjectProtection) activeFeatures.push('Subject line protection');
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

// Keep the existing code below this point

// ... existing code ... 
} 