/**
 * Dependency Loader Utility
 * 
 * A utility that helps with loading external dependencies only when needed,
 * reducing initial bundle size and improving load times.
 */

// Registry of external dependencies
const dependencies = {
  // UI libraries
  'chart': {
    urls: ['https://cdn.jsdelivr.net/npm/chart.js@3.9.1/dist/chart.min.js'],
    check: () => window.Chart !== undefined
  },
  'datepicker': {
    urls: [
      'https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.js',
      'https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.css'
    ],
    check: () => window.flatpickr !== undefined
  },
  
  // Encryption libs
  'cryptojs-core': {
    urls: ['https://cdn.jsdelivr.net/npm/crypto-js@4.1.1/core.js'],
    check: () => window.CryptoJS !== undefined
  },
  'cryptojs-aes': {
    urls: ['https://cdn.jsdelivr.net/npm/crypto-js@4.1.1/aes.js'],
    check: () => window.CryptoJS && window.CryptoJS.AES !== undefined,
    dependencies: ['cryptojs-core']
  },
  'cryptojs-sha256': {
    urls: ['https://cdn.jsdelivr.net/npm/crypto-js@4.1.1/sha256.js'],
    check: () => window.CryptoJS && window.CryptoJS.SHA256 !== undefined,
    dependencies: ['cryptojs-core']
  },
  
  // Utilities
  'lodash-core': {
    urls: ['https://cdn.jsdelivr.net/npm/lodash-es@4.17.21/lodash.min.js'],
    check: () => window._ !== undefined
  },
  'dayjs': {
    urls: ['https://cdn.jsdelivr.net/npm/dayjs@1.11.7/dayjs.min.js'],
    check: () => window.dayjs !== undefined
  }
};

// Track loaded dependencies
const loadedDependencies = new Set();

/**
 * Check if a dependency is already loaded
 * @param {string} name - Dependency name
 * @returns {boolean} - True if dependency is loaded
 */
function isDependencyLoaded(name) {
  if (!dependencies[name]) {
    console.warn(`Unknown dependency: ${name}`);
    return false;
  }
  
  // Check if we've already loaded it
  if (loadedDependencies.has(name)) {
    return true;
  }
  
  // Check if it's available in the global scope
  if (dependencies[name].check()) {
    loadedDependencies.add(name);
    return true;
  }
  
  return false;
}

/**
 * Load a script dependency
 * @param {string} url - URL of the script to load
 * @returns {Promise} - Promise that resolves when the script is loaded
 */
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${url}`));
    
    document.head.appendChild(script);
  });
}

/**
 * Load a stylesheet dependency
 * @param {string} url - URL of the stylesheet to load
 * @returns {Promise} - Promise that resolves when the stylesheet is loaded
 */
function loadStylesheet(url) {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`Failed to load stylesheet: ${url}`));
    
    document.head.appendChild(link);
  });
}

/**
 * Load a single resource (script or stylesheet)
 * @param {string} url - URL of the resource
 * @returns {Promise} - Promise that resolves when the resource is loaded
 */
function loadResource(url) {
  if (url.endsWith('.css')) {
    return loadStylesheet(url);
  } else {
    return loadScript(url);
  }
}

/**
 * Load required dependencies for a given module
 * @param {string} name - Dependency name
 * @returns {Promise} - Promise that resolves when all dependencies are loaded
 */
async function loadDependency(name) {
  if (isDependencyLoaded(name)) {
    return Promise.resolve();
  }
  
  const dependency = dependencies[name];
  if (!dependency) {
    return Promise.reject(new Error(`Unknown dependency: ${name}`));
  }
  
  // Load prerequisites first
  if (dependency.dependencies && dependency.dependencies.length > 0) {
    for (const depName of dependency.dependencies) {
      await loadDependency(depName);
    }
  }
  
  // Load all URLs for this dependency
  const loadPromises = dependency.urls.map(url => loadResource(url));
  await Promise.all(loadPromises);
  
  // Verify dependency was loaded correctly
  if (!dependency.check()) {
    throw new Error(`Dependency ${name} failed to load properly`);
  }
  
  loadedDependencies.add(name);
}

/**
 * Load multiple dependencies in parallel
 * @param {Array<string>} names - Array of dependency names
 * @returns {Promise} - Promise that resolves when all dependencies are loaded
 */
function loadDependencies(names) {
  return Promise.all(names.map(name => loadDependency(name)));
}

/**
 * Get list of all available dependencies
 * @returns {Array<string>} - Array of dependency names
 */
function getAvailableDependencies() {
  return Object.keys(dependencies);
}

/**
 * Register a new external dependency
 * @param {string} name - Dependency name
 * @param {Object} config - Dependency configuration
 */
function registerDependency(name, config) {
  if (!config.urls || !Array.isArray(config.urls) || !config.check) {
    throw new Error('Invalid dependency configuration');
  }
  
  dependencies[name] = config;
}

export default {
  loadDependency,
  loadDependencies,
  isDependencyLoaded,
  getAvailableDependencies,
  registerDependency
}; 