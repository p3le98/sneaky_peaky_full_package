import { Crypto } from '@peculiar/webcrypto';

// Set up the global crypto object for Node.js
if (!global.crypto) {
  global.crypto = new Crypto();
} 