const express = require('express');
const router = express.Router();
const openpgp = require('openpgp');
const crypto = require('crypto');

// In-memory storage for temporary messages and keys
const messageStore = new Map();

// Generate a random token
const generateToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Clean up expired messages periodically
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of messageStore.entries()) {
    if (data.expiresAt <= now) {
      messageStore.delete(token);
    }
  }
}, 60000); // Check every minute

// Decrypt message endpoint
router.post('/decrypt', async (req, res) => {
  try {
    const { encryptedMessage, token } = req.body;
    
    if (!encryptedMessage || !token) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const messageData = messageStore.get(token);
    if (!messageData) {
      return res.status(404).json({ error: 'Message not found or expired' });
    }
    
    if (messageData.expiresAt <= Date.now()) {
      messageStore.delete(token);
      return res.status(410).json({ error: 'Message has expired' });
    }
    
    // Decrypt the message using the stored private key
    const privateKey = await openpgp.readPrivateKey({ armoredKey: messageData.privateKey });
    const encrypted = await openpgp.readMessage({ armoredMessage: encryptedMessage });
    
    const { data: decrypted } = await openpgp.decrypt({
      message: encrypted,
      decryptionKeys: privateKey
    });
    
    // Calculate time remaining in seconds
    const timeLeft = Math.max(0, Math.floor((messageData.expiresAt - Date.now()) / 1000));
    
    res.json({
      message: decrypted,
      expiresIn: timeLeft
    });
  } catch (error) {
    console.error('Decryption error:', error);
    res.status(500).json({ error: 'Failed to decrypt message' });
  }
});

// Destroy message endpoint
router.post('/destroy', (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ error: 'Missing token' });
    }
    
    if (messageStore.delete(token)) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Message not found' });
    }
  } catch (error) {
    console.error('Destroy error:', error);
    res.status(500).json({ error: 'Failed to destroy message' });
  }
});

// Store message endpoint (used by the extension)
router.post('/store', async (req, res) => {
  try {
    const { encryptedMessage, publicKey, privateKey, expirationHours = 24 } = req.body;
    
    if (!encryptedMessage || !publicKey || !privateKey) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const token = generateToken();
    const expiresAt = Date.now() + (expirationHours * 60 * 60 * 1000);
    
    messageStore.set(token, {
      encryptedMessage,
      publicKey,
      privateKey,
      expiresAt
    });
    
    res.json({
      token,
      expiresAt,
      viewerUrl: `${process.env.CLIENT_URL}/view?message=${encodeURIComponent(encryptedMessage)}&token=${token}`
    });
  } catch (error) {
    console.error('Store error:', error);
    res.status(500).json({ error: 'Failed to store message' });
  }
});

module.exports = router; 