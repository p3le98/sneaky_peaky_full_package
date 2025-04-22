package com.example.app.security;

import android.content.Context;
import android.util.Log;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * TorCommunication provides a high-level API for sending messages via Tor
 * with battery-aware optimizations.
 */
public class TorCommunication {
    private static final String TAG = "TorCommunication";
    
    private final TorBatteryOptimizer batteryOptimizer;
    private final ExecutorService executor;
    private final MemorySecurityManager memoryManager;
    
    public TorCommunication(Context context, MemorySecurityManager memoryManager) {
        this.batteryOptimizer = new TorBatteryOptimizer(context);
        this.executor = Executors.newCachedThreadPool();
        this.memoryManager = memoryManager;
    }
    
    /**
     * Send encrypted data through Tor with battery optimization
     * 
     * @param data the data to send
     * @param isEssential whether this is essential communication
     * @return CompletableFuture that completes when the operation is done
     */
    public CompletableFuture<Boolean> sendSecureData(byte[] data, boolean isEssential) {
        return CompletableFuture.supplyAsync(() -> {
            String messageId = UUID.randomUUID().toString();
            Log.d(TAG, "Queuing secure message: " + messageId + " (essential: " + isEssential + ")");
            
            // Queue in the battery optimizer
            return batteryOptimizer.queueMessage(messageId, data, isEssential);
        }, executor);
    }
    
    /**
     * Send a text message securely through Tor
     * 
     * @param message the text message to send
     * @param isEssential whether this is essential communication
     * @return CompletableFuture that completes when the operation is done
     */
    public CompletableFuture<Boolean> sendSecureMessage(String message, boolean isEssential) {
        byte[] data = message.getBytes(StandardCharsets.UTF_8);
        return sendSecureData(data, isEssential);
    }
    
    /**
     * Send large file data with chunking and battery optimization
     * 
     * @param fileData the file data to send
     * @param isEssential whether this is essential communication
     * @return CompletableFuture that completes when the operation is done
     */
    public CompletableFuture<Boolean> sendLargeFile(byte[] fileData, boolean isEssential) {
        return CompletableFuture.supplyAsync(() -> {
            // Large file ID
            String fileId = UUID.randomUUID().toString();
            Log.d(TAG, "Preparing large file transfer: " + fileId);
            
            // Break into chunks of 64KB
            final int CHUNK_SIZE = 64 * 1024;
            int chunks = (fileData.length + CHUNK_SIZE - 1) / CHUNK_SIZE;
            
            // Split and send each chunk
            for (int i = 0; i < chunks; i++) {
                int offset = i * CHUNK_SIZE;
                int length = Math.min(CHUNK_SIZE, fileData.length - offset);
                
                // Create chunk with header
                byte[] chunk = new byte[length + 16]; // 16 bytes for header
                System.arraycopy(fileId.getBytes(StandardCharsets.UTF_8), 0, chunk, 0, 16);
                System.arraycopy(fileData, offset, chunk, 16, length);
                
                // Add chunk to queue
                String chunkId = fileId + "_" + i;
                batteryOptimizer.queueMessage(chunkId, chunk, isEssential);
                
                // Apply memory protection after copying
                if (memoryManager != null) {
                    try {
                        // Secure the memory as each chunk is copied
                        memoryManager.prepareForSleep();
                    } catch (Exception e) {
                        Log.e(TAG, "Memory protection error", e);
                    }
                }
            }
            
            Log.d(TAG, "File " + fileId + " queued in " + chunks + " chunks");
            return true;
        }, executor);
    }
    
    /**
     * Force immediate processing of queued messages
     */
    public void processQueue() {
        batteryOptimizer.processPendingMessages();
    }
    
    /**
     * Shutdown the communication system
     */
    public void shutdown() {
        batteryOptimizer.shutdown();
        executor.shutdown();
    }
} 