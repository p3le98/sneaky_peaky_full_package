export class TorService {
  // ... existing methods ...

  async sendEmail(smtpConfig, email) {
    try {
      // Ensure Tor connection is active
      if (!this.isConnected || !this.currentCircuit) {
        throw new Error('Tor connection not active');
      }

      // Use the Tor proxy for SMTP
      const proxyConfig = {
        host: this.currentCircuit.bridgeAddress || '127.0.0.1',
        port: this.currentCircuit.bridgePort || 9050,
        type: 'socks5'
      };

      // Create SMTP client with Tor proxy
      const transporter = nodemailer.createTransport({
        host: smtpConfig.host,
        port: smtpConfig.port,
        secure: smtpConfig.secure,
        auth: smtpConfig.auth,
        proxy: proxyConfig
      });

      // Send email
      const info = await transporter.sendMail(email);
      return info;
    } catch (error) {
      console.error('Error sending email through Tor:', error);
      throw error;
    }
  }

  // ... existing code ...
} 