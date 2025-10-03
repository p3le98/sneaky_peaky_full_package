/**
 * Register Messaging Features
 * 
 * This module registers messaging features with the feature loader.
 */

import { registerFeature } from '../../js/feature-loader.js';
import { loadFeature as loadMessagePadding, unloadFeature as unloadMessagePadding } from './message-padding.js';

/**
 * Initialize and register all messaging features
 * @returns {Promise<void>}
 */
export async function registerMessagingFeatures() {
  // Register message padding feature (Essential tier)
  registerFeature(
    'message-padding',
    loadMessagePadding,
    unloadMessagePadding,
    [], // No dependencies
    'essential' // Security tier
  );
  
  console.log('Messaging features registered successfully');
} 