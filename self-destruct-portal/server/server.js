// Import required libraries
const express = require('express');
const cors = require('cors');
const openpgp = require('openpgp');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const apiRoutes = require('./routes/api');
require('dotenv').config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(cors({
  origin: process.env.CLIENT_URL,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));
app.use(compression());
app.use(express.json({ limit: '1mb' }));

// Rate limiting to prevent abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later'
});
app.use('/api/', limiter);

// In-memory storage for temporary keys and messages
// This is cleared when the server restarts
const tempStorage = {
  keys: {},
  messages: {}
};

// Clean up expired keys and messages every minute
setInterval(() => {
  const now = Date.now();
  
  // Clean up expired keys
  Object.keys(tempStorage.keys).forEach(token => {
    if (tempStorage.keys[token].expiresAt < now) {
      delete tempStorage.keys[token];
      console.log(`Key for token ${token} expired and removed`);
    }
  });
  
  // Clean up expired messages
  Object.keys(tempStorage.messages).forEach(token => {
    if (tempStorage.messages[token].expiresAt < now) {
      delete tempStorage.messages[token];
      console.log(`Message for token ${token} expired and removed`);
    }
  });
}, 60000); // Check every minute

// Generate a temporary key pair for decryption
async function generateTemporaryKeys(token, expiration = 5 * 60 * 1000) { // Default 5 minutes
  try {
    // Generate secure random bytes for key generation
    const getRandomBytes = (n) => {
      const array = new Uint8Array(n);
      crypto.getRandomValues(array);
      return array;
    };
    
    // Generate RSA 4096-bit keys
    const keyOptions = {
      type: 'rsa',
      rsaBits: 4096,
      userIDs: [{ email: `temp-${token}@selfdestruct.local` }],
      passphrase: '', // No passphrase for temporary keys
      format: 'armored',
      config: {
        getRandomBytes
      }
    };
    
    console.log(`Generating temporary RSA-4096 key pair for token ${token}...`);
    const { privateKey, publicKey } = await openpgp.generateKey(keyOptions);
    console.log('Key generation completed');
    
    // Store keys in memory with expiration
    tempStorage.keys[token] = {
      privateKey,
      publicKey,
      expiresAt: Date.now() + expiration
    };
    
    return { privateKey, publicKey };
  } catch (error) {
    console.error('Error generating temporary keys:', error);
    throw error;
  }
}

// Decrypt a message using the temporary private key
async function decryptMessage(token, encryptedMessage) {
  try {
    // Check if we have the key for this token
    if (!tempStorage.keys[token]) {
      throw new Error('No key found for this token');
    }
    
    // Check if the key has expired
    if (tempStorage.keys[token].expiresAt < Date.now()) {
      delete tempStorage.keys[token];
      throw new Error('Key has expired');
    }
    
    const privateKey = tempStorage.keys[token].privateKey;
    
    // Parse the encrypted message
    const message = await openpgp.readMessage({
      armoredMessage: encryptedMessage
    });
    
    // Decrypt the message
    const { data: decrypted } = await openpgp.decrypt({
      message,
      decryptionKeys: await openpgp.readPrivateKey({ armoredKey: privateKey })
    });
    
    // Store the decrypted message in memory with the same expiration as the key
    tempStorage.messages[token] = {
      content: decrypted,
      expiresAt: tempStorage.keys[token].expiresAt
    };
    
    return decrypted;
  } catch (error) {
    console.error('Error decrypting message:', error);
    throw error;
  }
}

// Get a decrypted message by token
function getDecryptedMessage(token) {
  // Check if we have the message for this token
  if (!tempStorage.messages[token]) {
    throw new Error('No message found for this token');
  }
  
  // Check if the message has expired
  if (tempStorage.messages[token].expiresAt < Date.now()) {
    delete tempStorage.messages[token];
    throw new Error('Message has expired');
  }
  
  return tempStorage.messages[token].content;
}

// Delete keys and messages for a token
function deleteTokenData(token) {
  if (tempStorage.keys[token]) {
    delete tempStorage.keys[token];
  }
  
  if (tempStorage.messages[token]) {
    delete tempStorage.messages[token];
  }
  
  return true;
}

// API routes

// Generate temporary keys for a token
app.post('/api/keys', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }
    
    // Check if we already have keys for this token
    if (tempStorage.keys[token]) {
      return res.status(409).json({ error: 'Keys already exist for this token' });
    }
    
    const { publicKey } = await generateTemporaryKeys(token);
    
    res.status(201).json({ publicKey });
  } catch (error) {
    console.error('Error generating keys:', error);
    res.status(500).json({ error: error.message });
  }
});

// Decrypt a message
app.post('/api/decrypt', async (req, res) => {
  try {
    const { token, encryptedMessage } = req.body;
    
    if (!token || !encryptedMessage) {
      return res.status(400).json({ error: 'Token and encrypted message are required' });
    }
    
    const decryptedMessage = await decryptMessage(token, encryptedMessage);
    
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error decrypting message:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get a decrypted message
app.get('/api/message/:token', (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }
    
    const message = getDecryptedMessage(token);
    
    res.status(200).json({ message });
  } catch (error) {
    console.error('Error getting message:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete keys and messages for a token
app.delete('/api/token/:token', (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }
    
    deleteTokenData(token);
    
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error deleting token data:', error);
    res.status(500).json({ error: error.message });
  }
});

// API routes
app.use('/api', apiRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something broke!' });
});

// Serve static files from the client build directory
app.use(express.static('../client/build'));

// For any other routes, serve the React app
app.get('*', (req, res) => {
  res.sendFile('index.html', { root: '../client/build' });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 