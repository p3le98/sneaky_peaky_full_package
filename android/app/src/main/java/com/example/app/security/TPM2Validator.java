package com.example.app.security;

import android.util.Log;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.Map;

public class TPM2Validator {
    private static final String TAG = "TPM2Validator";
    private static final int TPM2_ST_NO_SESSIONS = 0x8001;
    private static final int TPM2_CC_PCR_READ = 0x0000017E;
    private static final int PCR_COUNT = 24;
    
    private final Map<Integer, byte[]> expectedPCRs;
    private long tpmContext;
    
    static {
        System.loadLibrary("tpm2_tss");
        System.loadLibrary("tpm2_validator_jni");
    }
    
    public TPM2Validator() throws TPMException {
        this.expectedPCRs = new HashMap<>();
        initializeTPM();
    }
    
    private native void initializeTPM() throws TPMException;
    private native byte[] readPCR(int index) throws TPMException;
    private native void extendPCR(int index, byte[] data) throws TPMException;
    private native void closeTPM();
    
    public void setExpectedPCR(int index, byte[] value) {
        if (index < 0 || index >= PCR_COUNT) {
            throw new IllegalArgumentException("Invalid PCR index");
        }
        expectedPCRs.put(index, value.clone());
    }
    
    public boolean validatePCRs() {
        try {
            for (Map.Entry<Integer, byte[]> entry : expectedPCRs.entrySet()) {
                int pcrIndex = entry.getKey();
                byte[] expectedValue = entry.getValue();
                byte[] actualValue = readPCR(pcrIndex);
                
                if (!MessageDigest.isEqual(expectedValue, actualValue)) {
                    Log.e(TAG, String.format("PCR %d validation failed", pcrIndex));
                    return false;
                }
            }
            return true;
        } catch (TPMException e) {
            Log.e(TAG, "Error validating PCRs", e);
            return false;
        }
    }
    
    public void updateMeasurement(int pcrIndex, byte[] measurement) throws TPMException {
        if (pcrIndex < 0 || pcrIndex >= PCR_COUNT) {
            throw new IllegalArgumentException("Invalid PCR index");
        }
        extendPCR(pcrIndex, measurement);
    }
    
    public byte[] getQuote(byte[] nonce) throws TPMException {
        return getTPMQuote(nonce);
    }
    
    private native byte[] getTPMQuote(byte[] nonce) throws TPMException;
    
    @Override
    protected void finalize() throws Throwable {
        try {
            closeTPM();
        } finally {
            super.finalize();
        }
    }
    
    public static class TPMException extends Exception {
        public TPMException(String message) {
            super(message);
        }
        
        public TPMException(String message, Throwable cause) {
            super(message, cause);
        }
    }
} 