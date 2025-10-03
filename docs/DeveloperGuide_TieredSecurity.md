# Developer Guide: Implementing Features in Security Level Architecture

## Overview

This guide explains how to implement new features that respect the security level architecture of Sneaky Peaky. Following these principles ensures that users can benefit from the dynamic loading system and optimized package sizes.

## Key Principles

When implementing new features within Sneaky Peaky's security level architecture, follow these key principles:

1. **Level Separation**: Each feature should be clearly assigned to one security level (ESSENTIAL, ENHANCED, MAXIMUM)
2. **Dynamic Loading**: Higher-level features should be dynamically loaded only when needed
3. **Dependency Management**: Be explicit about dependencies, especially cross-level dependencies
4. **Resource Efficiency**: Features in lower levels should use fewer resources
5. **Code Splitting**: Use webpack code splitting to ensure features in higher levels don't bloat the essential package

### Step 1: Determine the Appropriate Level

Consider these factors when assigning a feature to a level:

- **Security Requirements**: How critical is the feature to security?
- **Resource Usage**: How much memory/CPU does it require?
- **Dependencies**: What other features does it depend on?
- **User Impact**: How essential is it to the core user experience?

### Step 2: Register Your Feature

Register your feature with the feature loader to associate it with the appropriate level:

```javascript
registerFeature(
  'your-feature-name',
  async () => {
    // Load function
    return true;
  },
  async () => {
    // Unload function
    return true;
  },
  [], // Dependencies
  SecurityLevel.ENHANCED // 'ESSENTIAL', 'ENHANCED', or 'MAXIMUM'
);
```

### Step 3: Implement Dynamic Loading

For features with large dependencies (especially in ENHANCED and MAXIMUM levels):

```javascript
async function loadFeature() {
  const module = await import(/* webpackChunkName: "your-feature" */ './your-feature');
  return module.initialize();
}
```

### Examples

#### Example 1: Adding DNS-based Key Discovery (ESSENTIAL Level)
```javascript
registerFeature(
  'dns-key-discovery',
  async () => {
    const module = await import('./dns-key-discovery');
    return module.initialize();
  },
  async () => {
    return true;
  },
  [],
  SecurityLevel.ESSENTIAL
);
```

#### Example 2: Adding Shamir's Secret Sharing (ENHANCED Level)
```javascript
registerFeature(
  'shamir-secret-sharing',
  async () => {
    const module = await import('./shamir-secret-sharing');
    return module.initialize();
  },
  async () => {
    return true;
  },
  [],
  SecurityLevel.ENHANCED
);
```

#### Example 3: Adding WebAuthn Support (MAXIMUM Level)
```javascript
registerFeature(
  'webauthn-support',
  async () => {
    const module = await import('./webauthn-support');
    return module.initialize();
  },
  async () => {
    return true;
  },
  [],
  SecurityLevel.MAXIMUM
);
```

## Testing Guidelines

- **Test in All Levels**: Test your feature in isolation and when loaded as part of its level
- **Feature Unavailability**: UI should gracefully handle features that aren't available in the current level

## Size Budgets

Each level has a target size budget. If your feature would cause its level to exceed this budget, consider:
1. Optimizing the feature's size
2. Moving the feature to a higher level

Size budgets:
- ESSENTIAL Level: 50MB maximum
- ENHANCED Level: 150MB additional (200MB total)
- MAXIMUM Level: 300MB additional (500MB total)

## Verification Checklist

1. **Verify Dynamic Loading**: Test that your feature loads correctly when its level is selected
2. **Test Unloading**: Ensure your feature properly cleans up when a lower level is selected

## Example: Adding a Feature to the ENHANCED Level

Here's a complete example of adding a new "document-scanner" feature to the enhanced level:

1. Create the feature module
2. Add the feature to the enhanced level in levelFeatureMap
3. Register the feature with the feature loader

| Level | Target Size | Size Budget per Feature |
|-------|-------------|-------------------------|
| ESSENTIAL | 50MB | 5MB |
| ENHANCED | 150MB | 15MB |
| MAXIMUM | 300MB | 30MB |

Features exceeding these budgets should implement further optimizations or be split into smaller modules. 