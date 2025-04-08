/**
 * @fileoverview Cloudflare Workers Tunnel Manager
 * 
 * Security Controls:
 * - NIST 800-53 SC-7: Boundary Protection
 * - NIST 800-53 SC-8: Transmission Confidentiality and Integrity
 */

interface TunnelConfig {
    workerUrl: string;
    encryptionKey: string;
    rotationInterval: number;
}

export class CloudflareTunnelManager {
    private workerUrl: string;
    private encryptionKey: CryptoKey;
    private rotationInterval: number;
    private lastRotation: number;

    constructor(config: TunnelConfig) {
        this.workerUrl = config.workerUrl;
        this.rotationInterval = config.rotationInterval;
        this.lastRotation = Date.now();
        this.initializeEncryptionKey(config.encryptionKey);
    }

    /**
     * Initialize encryption key
     */
    private async initializeEncryptionKey(key: string): Promise<void> {
        const keyBuffer = new TextEncoder().encode(key);
        this.encryptionKey = await crypto.subtle.importKey(
            'raw',
            keyBuffer,
            { name: 'AES-GCM' },
            false,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Create encrypted tunnel
     */
    async createTunnel(data: ArrayBuffer): Promise<ArrayBuffer> {
        // Generate random IV
        const iv = crypto.getRandomValues(new Uint8Array(12));

        // Encrypt data
        const encryptedData = await crypto.subtle.encrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            this.encryptionKey,
            data
        );

        // Combine IV and encrypted data
        const tunnelData = new Uint8Array(iv.length + encryptedData.byteLength);
        tunnelData.set(iv);
        tunnelData.set(new Uint8Array(encryptedData), iv.length);

        return tunnelData;
    }

    /**
     * Send data through tunnel
     */
    async sendThroughTunnel(data: ArrayBuffer): Promise<Response> {
        const encryptedData = await this.createTunnel(data);

        // Create request with encrypted data
        const request = new Request(this.workerUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/octet-stream',
                'X-Tunnel-Version': '1.0',
                'X-Tunnel-Timestamp': Date.now().toString()
            },
            body: encryptedData
        });

        // Send request
        return fetch(request);
    }

    /**
     * Receive data from tunnel
     */
    async receiveFromTunnel(response: Response): Promise<ArrayBuffer> {
        const encryptedData = await response.arrayBuffer();
        
        // Extract IV and encrypted data
        const iv = new Uint8Array(encryptedData.slice(0, 12));
        const data = encryptedData.slice(12);

        // Decrypt data
        return crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: iv
            },
            this.encryptionKey,
            data
        );
    }

    /**
     * Rotate encryption key if needed
     */
    private async rotateKeyIfNeeded(): Promise<void> {
        const now = Date.now();
        if (now - this.lastRotation >= this.rotationInterval) {
            const newKey = crypto.getRandomValues(new Uint8Array(32));
            await this.initializeEncryptionKey(btoa(String.fromCharCode(...newKey)));
            this.lastRotation = now;
        }
    }
} 