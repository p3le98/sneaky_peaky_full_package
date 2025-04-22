package com.example.app.services;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import android.util.Log;

import com.anon.TorForegroundService;
import com.example.app.security.MemorySecurityManager;
import com.example.app.security.TorBatteryOptimizer;
import com.example.app.security.TorCommunication;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * MessagingService demonstrates how to use battery-optimized Tor communication
 * in a typical messaging application.
 */
public class MessagingService extends Service {
    private static final String TAG = "MessagingService";
    
    private MemorySecurityManager memoryManager;
    private TorCommunication torCommunication;
    private ExecutorService executorService;
    private boolean isRunning = false;
    
    @Override
    public void onCreate() {
        super.onCreate();
        
        // Initialize security services
        memoryManager = new MemorySecurityManager(this);
        torCommunication = new TorCommunication(this, memoryManager);
        executorService = Executors.newCachedThreadPool();
        
        // Start Tor service if not already running
        startService(new Intent(this, TorForegroundService.class));
        
        // Enable memory protection with battery awareness
        memoryManager.enableMemoryProtection();
        
        isRunning = true;
        Log.d(TAG, "Messaging service created with battery-optimized Tor");
    }
    
    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            
            if ("SEND_MESSAGE".equals(action)) {
                String message = intent.getStringExtra("message");
                String recipient = intent.getStringExtra("recipient");
                boolean isEssential = intent.getBooleanExtra("essential", false);
                
                if (message != null && recipient != null) {
                    sendMessage(recipient, message, isEssential);
                }
            } else if ("SEND_FILE".equals(action)) {
                byte[] fileData = intent.getByteArrayExtra("file_data");
                String recipient = intent.getStringExtra("recipient");
                boolean isEssential = intent.getBooleanExtra("essential", false);
                
                if (fileData != null && recipient != null) {
                    sendFile(recipient, fileData, isEssential);
                }
            }
        }
        
        return START_STICKY;
    }
    
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
    
    /**
     * Send a message to a recipient with battery optimization
     * 
     * @param recipient the recipient's identifier
     * @param message the message content
     * @param isEssential whether this message is essential
     */
    private void sendMessage(String recipient, String message, boolean isEssential) {
        executorService.submit(() -> {
            try {
                // Check battery level first
                if (memoryManager.isBatteryCritical() && !isEssential) {
                    Log.d(TAG, "Deferring non-essential message due to critical battery");
                    // Store for later sending
                    saveMessageForLater(recipient, message);
                    return;
                }
                
                // Format message with recipient
                String formattedMessage = String.format("{\"to\":\"%s\",\"body\":\"%s\",\"time\":%d}",
                        recipient, message, System.currentTimeMillis());
                
                // Send through Tor with battery optimization
                torCommunication.sendSecureMessage(formattedMessage, isEssential)
                        .thenAccept(success -> {
                            if (success) {
                                Log.d(TAG, "Message to " + recipient + " queued successfully");
                            } else {
                                Log.e(TAG, "Failed to queue message to " + recipient);
                            }
                        });
            } catch (Exception e) {
                Log.e(TAG, "Error sending message", e);
            }
        });
    }
    
    /**
     * Send a file to a recipient with battery optimization
     * 
     * @param recipient the recipient's identifier
     * @param fileData the file data
     * @param isEssential whether this file is essential
     */
    private void sendFile(String recipient, byte[] fileData, boolean isEssential) {
        executorService.submit(() -> {
            try {
                // Check battery level first
                if (memoryManager.isBatteryCritical() && !isEssential) {
                    Log.d(TAG, "Deferring non-essential file due to critical battery");
                    // Store for later sending
                    saveFileForLater(recipient, fileData);
                    return;
                }
                
                // Create metadata header
                String header = String.format("{\"to\":\"%s\",\"type\":\"file\",\"size\":%d,\"time\":%d}",
                        recipient, fileData.length, System.currentTimeMillis());
                
                // Prepend header to file data
                byte[] headerBytes = header.getBytes(StandardCharsets.UTF_8);
                byte[] data = new byte[headerBytes.length + fileData.length];
                System.arraycopy(headerBytes, 0, data, 0, headerBytes.length);
                System.arraycopy(fileData, 0, data, headerBytes.length, fileData.length);
                
                // Send file through Tor with battery optimization and chunking
                torCommunication.sendLargeFile(data, isEssential)
                        .thenAccept(success -> {
                            if (success) {
                                Log.d(TAG, "File to " + recipient + " queued successfully");
                            } else {
                                Log.e(TAG, "Failed to queue file to " + recipient);
                            }
                        });
            } catch (Exception e) {
                Log.e(TAG, "Error sending file", e);
            }
        });
    }
    
    /**
     * Save a message for later sending when battery improves
     */
    private void saveMessageForLater(String recipient, String message) {
        // In a real app, this would save to a local database
        Log.d(TAG, "Message to " + recipient + " saved for later sending");
    }
    
    /**
     * Save a file for later sending when battery improves
     */
    private void saveFileForLater(String recipient, byte[] fileData) {
        // In a real app, this would save to a local database or file storage
        Log.d(TAG, "File to " + recipient + " saved for later sending");
    }
    
    @Override
    public void onDestroy() {
        isRunning = false;
        
        // Shutdown communication services
        if (torCommunication != null) {
            torCommunication.shutdown();
        }
        
        // Shutdown executor
        if (executorService != null) {
            try {
                executorService.shutdown();
                executorService.awaitTermination(5, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Log.e(TAG, "Error shutting down executor", e);
            }
        }
        
        super.onDestroy();
    }
    
    /**
     * Utility method to start the messaging service
     */
    public static void start(Context context) {
        context.startService(new Intent(context, MessagingService.class));
    }
    
    /**
     * Utility method to send a message via the service
     */
    public static void sendMessage(Context context, String recipient, String message, boolean isEssential) {
        Intent intent = new Intent(context, MessagingService.class);
        intent.setAction("SEND_MESSAGE");
        intent.putExtra("recipient", recipient);
        intent.putExtra("message", message);
        intent.putExtra("essential", isEssential);
        context.startService(intent);
    }
    
    /**
     * Utility method to send a file via the service
     */
    public static void sendFile(Context context, String recipient, byte[] fileData, boolean isEssential) {
        Intent intent = new Intent(context, MessagingService.class);
        intent.setAction("SEND_FILE");
        intent.putExtra("recipient", recipient);
        intent.putExtra("file_data", fileData);
        intent.putExtra("essential", isEssential);
        context.startService(intent);
    }
} 