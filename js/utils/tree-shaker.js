/**
 * Tree-Shaker Utility
 * 
 * A utility that helps with dynamic imports to facilitate better tree-shaking
 * by only importing components that are actually needed. This utility works alongside
 * the dependency-loader to optimize bundle size.
 */

// Registry of module paths for lazy loading
const moduleRegistry = {
  // Core functionality
  'core': {
    'messages': () => import('../core/messages.js'),
    'auth': () => import('../core/auth.js'),
    'users': () => import('../core/users.js'),
    'settings': () => import('../core/settings.js')
  },
  
  // UI Components
  'components': {
    'modal': () => import('../components/modal.js'),
    'toast': () => import('../components/toast.js'),
    'drawer': () => import('../components/drawer.js'),
    'dialogs': () => import('../components/dialogs.js')
  },
  
  // Features
  'features': {
    'selfDestruct': () => import('../self-destruct.js'),
    'encryption': () => import('../encryption.js'),
    'sharing': () => import('../sharing.js'),
    'notifications': () => import('../notifications.js')
  }
};

// Cache of loaded modules to prevent duplicate loading
const loadedModules = new Map();

/**
 * Dynamically load a module by its registered path
 * @param {string} category - The module category (core, components, features)
 * @param {string} name - The module name
 * @returns {Promise<any>} - A promise resolving to the loaded module
 */
async function loadModule(category, name) {
  if (!moduleRegistry[category] || !moduleRegistry[category][name]) {
    throw new Error(`Module ${category}/${name} not found in registry`);
  }
  
  const cacheKey = `${category}/${name}`;
  
  // Return from cache if already loaded
  if (loadedModules.has(cacheKey)) {
    return loadedModules.get(cacheKey);
  }
  
  try {
    // Dynamic import the module
    const loadedModule = await moduleRegistry[category][name]();
    
    // Cache the loaded module
    loadedModules.set(cacheKey, loadedModule.default || loadedModule);
    
    return loadedModules.get(cacheKey);
  } catch (error) {
    console.error(`Failed to load module ${category}/${name}:`, error);
    throw error;
  }
}

/**
 * Check if a module is already loaded
 * @param {string} category - The module category
 * @param {string} name - The module name
 * @returns {boolean} - True if the module is loaded
 */
function isModuleLoaded(category, name) {
  return loadedModules.has(`${category}/${name}`);
}

/**
 * Get a list of all available modules
 * @returns {Array<{category: string, name: string}>} - Array of available modules
 */
function getAvailableModules() {
  const modules = [];
  
  for (const category in moduleRegistry) {
    for (const name in moduleRegistry[category]) {
      modules.push({ category, name });
    }
  }
  
  return modules;
}

/**
 * Preload a set of modules to prepare them for use
 * @param {Array<{category: string, name: string}>} moduleList - List of modules to preload
 * @returns {Promise<any>} - Promise resolving when all modules are loaded
 */
async function preloadModules(moduleList) {
  if (!Array.isArray(moduleList)) {
    throw new Error('Module list must be an array');
  }
  
  const loadPromises = moduleList.map(({ category, name }) => 
    loadModule(category, name)
  );
  
  return Promise.all(loadPromises);
}

/**
 * Clear the module cache (useful for testing or reloading)
 */
function clearModuleCache() {
  loadedModules.clear();
}

/**
 * Register a new dynamic module
 * @param {string} category - The module category
 * @param {string} name - The module name
 * @param {Function} importFn - The import function
 */
function registerModule(category, name, importFn) {
  if (!moduleRegistry[category]) {
    moduleRegistry[category] = {};
  }
  
  moduleRegistry[category][name] = importFn;
}

export default {
  loadModule,
  isModuleLoaded,
  getAvailableModules,
  preloadModules,
  clearModuleCache,
  registerModule
}; 