const https = require('https');
const fs = require('fs');
const path = require('path');
const express = require('express');

const app = express();

// SSL certificate configuration
const options = {
  key: fs.readFileSync('localhost-key.pem'),
  cert: fs.readFileSync('localhost.pem')
};

// Serve static files from the root directory
app.use(express.static(__dirname));

// Serve index.html for the root path
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Handle 404s
app.use((req, res) => {
  res.status(404).send('Not Found');
});

// Create HTTPS server
const server = https.createServer(options, app);

// Start server
const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Development server running at https://localhost:${PORT}`);
  console.log('Note: You may need to accept the self-signed certificate in your browser');
}); 