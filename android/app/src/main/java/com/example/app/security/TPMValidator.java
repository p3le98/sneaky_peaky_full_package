package com.example.app.security;

import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public class TPMValidator {
    private static final String TAG = "TPMValidator";
    private static final String TPM_DEVICE_PATH = "/dev/tpm0";
    private static final int PCR_COUNT = 24;
    private static final int PCR_SIZE = 20; // SHA-1 hash size
    
    private final Map<Integer, byte[]> expectedPCRs;
    private final MessageDigest sha1Digest;
    
    public TPMValidator() throws NoSuchAlgorithmException {
        this.expectedPCRs = new HashMap<>();
        this.sha1Digest = MessageDigest.getInstance("SHA-1");
    }
    
    public void setExpectedPCR(int index, byte[] value) {
        if (index < 0 || index >= PCR_COUNT) {
            throw new IllegalArgumentException("Invalid PCR index");
        }
        if (value.length != PCR_SIZE) {
            throw new IllegalArgumentException("Invalid PCR value size");
        }
        expectedPCRs.put(index, value.clone());
    }
    
    public boolean validatePCRs() {
        try {
            File tpmDevice = new File(TPM_DEVICE_PATH);
            if (!tpmDevice.exists()) {
                Log.e(TAG, "TPM device not found");
                return false;
            }
            
            for (Map.Entry<Integer, byte[]> entry : expectedPCRs.entrySet()) {
                int pcrIndex = entry.getKey();
                byte[] expectedValue = entry.getValue();
                byte[] actualValue = readPCR(pcrIndex);
                
                if (!Arrays.equals(expectedValue, actualValue)) {
                    Log.e(TAG, String.format("PCR %d validation failed", pcrIndex));
                    return false;
                }
            }
            
            return true;
        } catch (Exception e) {
            Log.e(TAG, "Error validating PCRs", e);
            return false;
        }
    }
    
    private byte[] readPCR(int index) throws IOException {
        try (FileInputStream fis = new FileInputStream(TPM_DEVICE_PATH)) {
            byte[] command = buildReadPCRCommand(index);
            fis.getChannel().write(java.nio.ByteBuffer.wrap(command));
            
            byte[] response = new byte[1024];
            int bytesRead = fis.read(response);
            if (bytesRead < 0) {
                throw new IOException("Failed to read TPM response");
            }
            
            return extractPCRValue(response, bytesRead);
        }
    }
    
    private byte[] buildReadPCRCommand(int index) {
        byte[] command = new byte[14];
        // TPM2_CC_PCR_Read command code
        command[0] = 0x80;
        command[1] = 0x01;
        // PCR index
        command[10] = (byte) index;
        return command;
    }
    
    private byte[] extractPCRValue(byte[] response, int length) {
        // PCR value starts at offset 10 in the response
        byte[] pcrValue = new byte[PCR_SIZE];
        System.arraycopy(response, 10, pcrValue, 0, PCR_SIZE);
        return pcrValue;
    }
    
    public byte[] calculateFileHash(File file) throws IOException {
        try (FileInputStream fis = new FileInputStream(file)) {
            byte[] buffer = new byte[8192];
            int bytesRead;
            while ((bytesRead = fis.read(buffer)) != -1) {
                sha1Digest.update(buffer, 0, bytesRead);
            }
            return sha1Digest.digest();
        }
    }
} 