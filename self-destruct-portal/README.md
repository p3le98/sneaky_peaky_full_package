# Secure Ephemeral Message Portal

A web-based portal for viewing temporary, self-destructing encrypted messages. This portal works in conjunction with the Secure Ephemeral Message browser extension to provide a secure way for recipients without the extension to view encrypted messages.

## Features

- Secure message encryption/decryption using industry-standard algorithms
- Automatic message destruction after expiration
- Manual message destruction option
- Real-time countdown timer
- Mobile-responsive design
- Rate limiting and security headers
- In-memory storage (no persistent storage of sensitive data)

## Tech Stack

### Frontend
- React
- React Router
- Axios
- CSS3

### Backend
- Node.js
- Express
- Node.js Crypto library
- Express Rate Limit
- Helmet (Security Headers)

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   # Install server dependencies
   cd server
   npm install

   # Install client dependencies
   cd ../client
   npm install
   ```

3. Create a `.env` file in the server directory with the following variables:
   ```
   PORT=3001
   NODE_ENV=development
   CLIENT_URL=http://localhost:3000
   SESSION_SECRET=your-secret-key
   ```

4. Start the development servers:
   ```bash
   # Start the backend server
   cd server
   npm run dev

   # Start the frontend development server
   cd ../client
   npm start
   ```

## API Endpoints

### POST /api/store
Store a new encrypted message with its keys.

Request body:
```json
{
  "encryptedMessage": "Encrypted message content",
  "publicKey": "RSA public key",
  "privateKey": "RSA private key",
  "expirationHours": 24
}
```

Response:
```json
{
  "token": "unique-token",
  "expiresAt": "timestamp",
  "viewerUrl": "full-url-to-view-message"
}
```

### POST /api/decrypt
Decrypt a stored message using its token.

Request body:
```json
{
  "encryptedMessage": "Encrypted message content",
  "token": "message-token"
}
```

Response:
```json
{
  "message": "decrypted message",
  "expiresIn": 3600
}
```

### POST /api/destroy
Manually destroy a message before its expiration.

Request body:
```json
{
  "token": "message-token"
}
```

Response:
```json
{
  "success": true
}
```

## Security Considerations

1. All messages and keys are stored in memory only
2. Automatic cleanup of expired messages
3. Rate limiting to prevent abuse
4. Security headers with Helmet
5. CORS protection
6. No persistent storage of sensitive data
7. HTTPS required in production

## Production Deployment

1. Set up environment variables for production
2. Build the client:
   ```bash
   cd client
   npm run build
   ```
3. Serve the client build directory using the Express server
4. Set up HTTPS with a valid SSL certificate
5. Configure proper CORS settings for your domain
6. Set up proper logging and monitoring

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License - see LICENSE file for details 