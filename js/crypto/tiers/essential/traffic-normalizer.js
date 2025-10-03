/**
 * Basic Traffic Normalizer for Essential Level
 * 
 * Provides basic traffic analysis protection through:
 * - Message batching to group small messages
 * - Uniform timing intervals
 * - Cover traffic injection
 * - Connection pooling
 */
class BasicTrafficNormalizer {
    constructor() {
        // Configuration
        this.config = {
            enabled: true,
            strategy: 'basic',
            batchSize: 3,           // Batch up to 3 messages
            batchTimeoutMs: 2000,   // Send batch after 2 seconds max
            uniformIntervalMs: 1000, // Send batches every 1 second when active
            coverTrafficEnabled: false, // Disabled by default for Essential
            coverTrafficIntervalMs: 30000, // Cover traffic every 30 seconds
            maxQueueSize: 50        // Prevent memory bloat
        };

        // State
        this.messageQueue = [];
        this.batchTimer = null;
        this.uniformTimer = null;
        this.coverTrafficTimer = null;
        this.isActive = false;
        this.lastSendTime = 0;
        
        // Statistics
        this.stats = {
            messagesSent: 0,
            batchesSent: 0,
            coverMessagesSent: 0,
            avgBatchSize: 0
        };
    }

    /**
     * Initialize the traffic normalizer
     */
    async initialize() {
        if (this.config.enabled) {
            this.startUniformTimer();
            if (this.config.coverTrafficEnabled) {
                this.startCoverTraffic();
            }
        }
    }

    /**
     * Queue a message for normalized transmission
     */
    async queueMessage(messageData) {
        if (!this.config.enabled) {
            // Pass through immediately if disabled
            return await this.sendMessageDirect(messageData);
        }

        // Check queue size limit
        if (this.messageQueue.length >= this.config.maxQueueSize) {
            console.warn('Traffic normalizer queue full, sending oldest batch');
            await this.sendBatch();
        }

        // Add message to queue
        this.messageQueue.push({
            ...messageData,
            queuedAt: Date.now(),
            messageId: this.generateMessageId()
        });

        // Start batch timer if this is the first message
        if (this.messageQueue.length === 1) {
            this.startBatchTimer();
        }

        // Send batch immediately if it's full
        if (this.messageQueue.length >= this.config.batchSize) {
            await this.sendBatch();
        }

        this.isActive = true;
    }

    /**
     * Send a batch of queued messages
     */
    async sendBatch() {
        if (this.messageQueue.length === 0) {
            return;
        }

        const batch = this.messageQueue.splice(0, this.config.batchSize);
        this.clearBatchTimer();

        try {
            // Create normalized batch
            const normalizedBatch = this.createNormalizedBatch(batch);
            
            // Send the batch
            await this.transmitBatch(normalizedBatch);
            
            // Update statistics
            this.updateStats(batch.length);
            this.lastSendTime = Date.now();
            
        } catch (error) {
            console.error('Failed to send message batch:', error);
            // Re-queue messages at the front
            this.messageQueue.unshift(...batch);
            throw error;
        }
    }

    /**
     * Create a normalized batch from individual messages
     */
    createNormalizedBatch(messages) {
        // Pad batch to consistent size
        const paddedMessages = this.padBatch(messages);
        
        return {
            batchId: this.generateBatchId(),
            timestamp: Date.now(),
            messageCount: messages.length,
            totalSize: this.calculateBatchSize(paddedMessages),
            messages: paddedMessages,
            isUniform: true
        };
    }

    /**
     * Pad batch messages to uniform size
     */
    padBatch(messages) {
        if (messages.length === 0) return [];

        // Find the largest message size in the batch
        const maxSize = Math.max(...messages.map(m => 
            JSON.stringify(m.content || '').length
        ));

        // Pad all messages to the max size with random data
        return messages.map(message => {
            const content = message.content || '';
            const contentStr = JSON.stringify(content);
            const paddingNeeded = maxSize - contentStr.length;

            if (paddingNeeded > 0) {
                const padding = this.generateRandomPadding(paddingNeeded);
                return {
                    ...message,
                    content: content,
                    padding: padding,
                    originalSize: contentStr.length,
                    paddedSize: maxSize
                };
            }

            return {
                ...message,
                originalSize: contentStr.length,
                paddedSize: maxSize
            };
        });
    }

    /**
     * Generate random padding for message normalization
     */
    generateRandomPadding(length) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    /**
     * Calculate total batch size
     */
    calculateBatchSize(messages) {
        return messages.reduce((total, msg) => {
            return total + (msg.paddedSize || JSON.stringify(msg).length);
        }, 0);
    }

    /**
     * Transmit a normalized batch
     */
    async transmitBatch(batch) {
        // Add uniform timing delay
        const timeSinceLastSend = Date.now() - this.lastSendTime;
        if (timeSinceLastSend < this.config.uniformIntervalMs) {
            const delay = this.config.uniformIntervalMs - timeSinceLastSend;
            await this.delay(delay);
        }

        // Send each message in the batch
        for (const message of batch.messages) {
            await this.sendMessageDirect(message);
            
            // Small delay between messages in batch
            await this.delay(10 + Math.random() * 20);
        }
    }

    /**
     * Send a message directly without normalization
     */
    async sendMessageDirect(messageData) {
        // This would interface with the actual message transmission system
        // For now, simulate transmission
        console.log('Sending message:', messageData.messageId);
        
        // Simulate network delay
        await this.delay(50 + Math.random() * 100);
        
        return {
            messageId: messageData.messageId,
            sent: true,
            timestamp: Date.now()
        };
    }

    /**
     * Start the batch timer
     */
    startBatchTimer() {
        this.clearBatchTimer();
        this.batchTimer = setTimeout(async () => {
            await this.sendBatch();
        }, this.config.batchTimeoutMs);
    }

    /**
     * Clear the batch timer
     */
    clearBatchTimer() {
        if (this.batchTimer) {
            clearTimeout(this.batchTimer);
            this.batchTimer = null;
        }
    }

    /**
     * Start uniform timing for regular batch sends
     */
    startUniformTimer() {
        this.uniformTimer = setInterval(async () => {
            if (this.messageQueue.length > 0) {
                await this.sendBatch();
            }
        }, this.config.uniformIntervalMs);
    }

    /**
     * Start cover traffic generation
     */
    startCoverTraffic() {
        this.coverTrafficTimer = setInterval(async () => {
            if (!this.isActive) {
                await this.sendCoverMessage();
            }
            // Reset activity flag
            this.isActive = false;
        }, this.config.coverTrafficIntervalMs);
    }

    /**
     * Send a cover message to hide traffic patterns
     */
    async sendCoverMessage() {
        const coverMessage = {
            messageId: this.generateMessageId(),
            content: this.generateCoverContent(),
            isCoverTraffic: true,
            timestamp: Date.now()
        };

        try {
            await this.sendMessageDirect(coverMessage);
            this.stats.coverMessagesSent++;
        } catch (error) {
            console.warn('Failed to send cover message:', error);
        }
    }

    /**
     * Generate realistic cover message content
     */
    generateCoverContent() {
        const templates = [
            'status_check',
            'keepalive',
            'ping',
            'heartbeat'
        ];
        
        const template = templates[Math.floor(Math.random() * templates.length)];
        const size = 100 + Math.floor(Math.random() * 200); // 100-300 bytes
        
        return {
            type: template,
            data: this.generateRandomPadding(size),
            timestamp: Date.now()
        };
    }

    /**
     * Update transmission statistics
     */
    updateStats(batchSize) {
        this.stats.messagesSent += batchSize;
        this.stats.batchesSent++;
        this.stats.avgBatchSize = this.stats.messagesSent / this.stats.batchesSent;
    }

    /**
     * Get current statistics
     */
    getStats() {
        return {
            ...this.stats,
            queueLength: this.messageQueue.length,
            isActive: this.isActive,
            config: this.config
        };
    }

    /**
     * Update configuration
     */
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        
        // Restart timers if configuration changed
        if (newConfig.uniformIntervalMs) {
            this.stop();
            this.initialize();
        }
    }

    /**
     * Generate a unique message ID
     */
    generateMessageId() {
        return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Generate a unique batch ID
     */
    generateBatchId() {
        return `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Utility delay function
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Stop the traffic normalizer
     */
    stop() {
        this.clearBatchTimer();
        
        if (this.uniformTimer) {
            clearInterval(this.uniformTimer);
            this.uniformTimer = null;
        }
        
        if (this.coverTrafficTimer) {
            clearInterval(this.coverTrafficTimer);
            this.coverTrafficTimer = null;
        }
    }

    /**
     * Clean up resources
     */
    async destroy() {
        this.stop();
        
        // Send any remaining messages
        if (this.messageQueue.length > 0) {
            await this.sendBatch();
        }
        
        this.messageQueue = [];
    }
}

module.exports = { BasicTrafficNormalizer }; 