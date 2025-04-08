package com.example.app.security;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;
import androidx.annotation.NonNull;
import java.security.KeyStore;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

public class AutoHealingKeyManager {
    private static final String TAG = "AutoHealingKeyManager";
    private static final String KEY_STORE_TYPE = "AndroidKeyStore";
    private static final int MAX_RETRY_ATTEMPTS = 3;
    private static final long HEALTH_CHECK_INTERVAL = 15; // minutes
    
    private final Context context;
    private final KeyStore keyStore;
    private final ScheduledExecutorService scheduler;
    private final AtomicInteger failureCount;
    private ScheduledFuture<?> healthCheckTask;
    
    public AutoHealingKeyManager(@NonNull Context context, @NonNull ScheduledExecutorService scheduler) {
        this.context = context;
        this.scheduler = scheduler;
        this.failureCount = new AtomicInteger(0);
        
        try {
            keyStore = KeyStore.getInstance(KEY_STORE_TYPE);
            keyStore.load(null);
            startHealthCheck();
        } catch (Exception e) {
            throw new SecurityException("Failed to initialize key store", e);
        }
    }
    
    public CompletableFuture<SecretKey> getOrCreateKey(String alias) {
        return CompletableFuture.supplyAsync(() -> {
            try {
                SecretKey key = getExistingKey(alias);
                if (key != null) {
                    if (verifyKey(key)) {
                        failureCount.set(0);
                        return key;
                    }
                    Log.w(TAG, "Key verification failed for " + alias);
                }
                
                return regenerateKey(alias);
            } catch (Exception e) {
                handleKeyFailure(alias, e);
                throw new SecurityException("Failed to get/create key: " + alias, e);
            }
        });
    }
    
    private SecretKey getExistingKey(String alias) {
        try {
            if (keyStore.containsAlias(alias)) {
                KeyStore.SecretKeyEntry entry = (KeyStore.SecretKeyEntry) keyStore.getEntry(
                    alias, null);
                return entry.getSecretKey();
            }
        } catch (Exception e) {
            Log.e(TAG, "Error retrieving key: " + alias, e);
        }
        return null;
    }
    
    private boolean verifyKey(SecretKey key) {
        try {
            // Perform key verification test
            byte[] testData = "test".getBytes();
            javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance(
                KeyProperties.KEY_ALGORITHM_AES + "/" +
                KeyProperties.BLOCK_MODE_GCM + "/" +
                KeyProperties.ENCRYPTION_PADDING_NONE);
            
            cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, key);
            byte[] encrypted = cipher.doFinal(testData);
            
            cipher.init(javax.crypto.Cipher.DECRYPT_MODE, key, cipher.getParameters());
            byte[] decrypted = cipher.doFinal(encrypted);
            
            return java.util.Arrays.equals(testData, decrypted);
        } catch (Exception e) {
            Log.e(TAG, "Key verification failed", e);
            return false;
        }
    }
    
    private SecretKey regenerateKey(String alias) throws Exception {
        Log.i(TAG, "Regenerating key: " + alias);
        
        // Generate new key with strong parameters
        KeyGenerator keyGen = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            KEY_STORE_TYPE);
            
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            alias,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setUserAuthenticationValidityDurationSeconds(30)
            .build();
            
        keyGen.init(spec);
        SecretKey newKey = keyGen.generateKey();
        
        // Verify the new key
        if (!verifyKey(newKey)) {
            throw new SecurityException("Newly generated key failed verification");
        }
        
        return newKey;
    }
    
    private void handleKeyFailure(String alias, Exception e) {
        int failures = failureCount.incrementAndGet();
        Log.e(TAG, String.format("Key failure #%d for %s", failures, alias), e);
        
        if (failures >= MAX_RETRY_ATTEMPTS) {
            // Trigger crisis mode
            notifyCrisisMode("Key management system failure");
        }
    }
    
    private void startHealthCheck() {
        healthCheckTask = scheduler.scheduleAtFixedRate(
            this::performHealthCheck,
            HEALTH_CHECK_INTERVAL,
            HEALTH_CHECK_INTERVAL,
            TimeUnit.MINUTES
        );
    }
    
    private void performHealthCheck() {
        try {
            // Test key generation
            String testAlias = "health_check_" + System.currentTimeMillis();
            SecretKey testKey = regenerateKey(testAlias);
            
            if (!verifyKey(testKey)) {
                throw new SecurityException("Health check key verification failed");
            }
            
            // Clean up test key
            keyStore.deleteEntry(testAlias);
            
            // Reset failure count on successful health check
            failureCount.set(0);
            Log.i(TAG, "Health check completed successfully");
            
        } catch (Exception e) {
            handleKeyFailure("health_check", e);
        }
    }
    
    private void notifyCrisisMode(String reason) {
        Log.e(TAG, "Entering crisis mode: " + reason);
        // Notify security dialog manager
        SecurityDialogManager dialogManager = new SecurityDialogManager(context);
        dialogManager.enterCrisisMode();
    }
    
    public void shutdown() {
        if (healthCheckTask != null) {
            healthCheckTask.cancel(true);
        }
    }
    
    // Stress test simulation
    public void simulateStressTest() {
        CompletableFuture.runAsync(() -> {
            try {
                // Test rapid key generation
                for (int i = 0; i < 10; i++) {
                    String alias = "stress_test_" + i;
                    SecretKey key = regenerateKey(alias);
                    if (!verifyKey(key)) {
                        throw new SecurityException("Stress test key verification failed");
                    }
                    keyStore.deleteEntry(alias);
                }
                
                // Test concurrent access
                CompletableFuture<?>[] futures = new CompletableFuture[5];
                for (int i = 0; i < 5; i++) {
                    futures[i] = getOrCreateKey("concurrent_test_" + i);
                }
                CompletableFuture.allOf(futures).join();
                
                // Test recovery from failures
                keyStore.deleteEntry("recovery_test");
                getOrCreateKey("recovery_test").join();
                
                Log.i(TAG, "Stress test completed successfully");
                
            } catch (Exception e) {
                Log.e(TAG, "Stress test failed", e);
                notifyCrisisMode("Stress test failure");
            }
        });
    }
} 