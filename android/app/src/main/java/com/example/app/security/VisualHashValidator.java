package com.example.app.security;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;

public class VisualHashValidator {
    private static final String TAG = "VisualHashValidator";
    private static final int HASH_SIZE = 8;
    private static final int BLOCK_SIZE = 32;
    
    private final MessageDigest sha256Digest;
    private final File evidenceDir;
    
    public VisualHashValidator(File evidenceDir) throws NoSuchAlgorithmException {
        this.sha256Digest = MessageDigest.getInstance("SHA-256");
        this.evidenceDir = evidenceDir;
        if (!evidenceDir.exists()) {
            evidenceDir.mkdirs();
        }
    }
    
    public Bitmap generateVisualHash(byte[] data) {
        byte[] hash = sha256Digest.digest(data);
        Bitmap bitmap = Bitmap.createBitmap(HASH_SIZE, HASH_SIZE, Bitmap.Config.ARGB_8888);
        
        for (int i = 0; i < HASH_SIZE; i++) {
            for (int j = 0; j < HASH_SIZE; j++) {
                int index = (i * HASH_SIZE + j) % hash.length;
                int value = hash[index] & 0xFF;
                int color = Color.rgb(value, value, value);
                bitmap.setPixel(i, j, color);
            }
        }
        
        return bitmap;
    }
    
    public void saveEvidence(Bitmap visualHash, String description) {
        try {
            File evidenceFile = new File(evidenceDir, 
                String.format("evidence_%d.png", System.currentTimeMillis()));
            
            try (FileOutputStream fos = new FileOutputStream(evidenceFile)) {
                visualHash.compress(Bitmap.CompressFormat.PNG, 100, fos);
            }
            
            // Save metadata
            File metadataFile = new File(evidenceDir, 
                String.format("metadata_%d.txt", System.currentTimeMillis()));
            
            try (FileOutputStream fos = new FileOutputStream(metadataFile)) {
                String metadata = String.format(
                    "Description: %s\nTimestamp: %d\n",
                    description, System.currentTimeMillis());
                fos.write(metadata.getBytes());
            }
        } catch (IOException e) {
            Log.e(TAG, "Error saving evidence", e);
        }
    }
    
    public boolean compareVisualHashes(Bitmap hash1, Bitmap hash2) {
        if (hash1.getWidth() != hash2.getWidth() || 
            hash1.getHeight() != hash2.getHeight()) {
            return false;
        }
        
        int width = hash1.getWidth();
        int height = hash1.getHeight();
        
        for (int i = 0; i < width; i++) {
            for (int j = 0; j < height; j++) {
                int pixel1 = hash1.getPixel(i, j);
                int pixel2 = hash2.getPixel(i, j);
                
                int diff = Math.abs(Color.red(pixel1) - Color.red(pixel2));
                if (diff > 10) { // Allow small differences due to compression
                    return false;
                }
            }
        }
        
        return true;
    }
    
    public void documentTamperEvidence(String description) {
        try {
            File logFile = new File(evidenceDir, "tamper_evidence.log");
            String logEntry = String.format(
                "[%d] %s\n", 
                System.currentTimeMillis(), 
                description);
            
            try (FileOutputStream fos = new FileOutputStream(logFile, true)) {
                fos.write(logEntry.getBytes());
            }
        } catch (IOException e) {
            Log.e(TAG, "Error documenting tamper evidence", e);
        }
    }
} 