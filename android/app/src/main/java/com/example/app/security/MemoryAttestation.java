package com.example.app.security;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Log;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public class MemoryAttestation {
    private static final String TAG = "MemoryAttestation";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String ATTESTATION_KEY_ALIAS = "memory_attestation_key";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH = 128;

    private final Context context;
    private final KeyStore keyStore;
    private final SecureRandom secureRandom;

    public MemoryAttestation(Context context) throws Exception {
        this.context = context;
        this.keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        this.keyStore.load(null);
        this.secureRandom = new SecureRandom();
        initializeAttestationKey();
    }

    private void initializeAttestationKey() throws Exception {
        if (!keyStore.containsAlias(ATTESTATION_KEY_ALIAS)) {
            KeyGenerator keyGenerator = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);

            KeyGenParameterSpec keyGenParameterSpec = new KeyGenParameterSpec.Builder(
                ATTESTATION_KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true)
                .setUserAuthenticationValidityDurationSeconds(-1)
                .setIsStrongBoxBacked(true)
                .build();

            keyGenerator.init(keyGenParameterSpec);
            keyGenerator.generateKey();
        }
    }

    public byte[] attestMemoryRegion(byte[] memoryRegion) throws Exception {
        // Generate IV
        byte[] iv = new byte[GCM_IV_LENGTH];
        secureRandom.nextBytes(iv);

        // Get attestation key
        SecretKey key = (SecretKey) keyStore.getKey(ATTESTATION_KEY_ALIAS, null);

        // Encrypt memory region
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
        cipher.init(Cipher.ENCRYPT_MODE, key, spec);

        byte[] encrypted = cipher.doFinal(memoryRegion);

        // Create attestation
        byte[] attestation = new byte[iv.length + encrypted.length];
        System.arraycopy(iv, 0, attestation, 0, iv.length);
        System.arraycopy(encrypted, 0, attestation, iv.length, encrypted.length);

        return attestation;
    }

    public boolean verifyMemoryRegion(byte[] memoryRegion, byte[] attestation) throws Exception {
        // Extract IV and encrypted data
        byte[] iv = Arrays.copyOfRange(attestation, 0, GCM_IV_LENGTH);
        byte[] encrypted = Arrays.copyOfRange(attestation, GCM_IV_LENGTH, attestation.length);

        // Get attestation key
        SecretKey key = (SecretKey) keyStore.getKey(ATTESTATION_KEY_ALIAS, null);

        // Decrypt and verify
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
        cipher.init(Cipher.DECRYPT_MODE, key, spec);

        byte[] decrypted = cipher.doFinal(encrypted);

        // Compare with original memory region
        return MessageDigest.isEqual(memoryRegion, decrypted);
    }

    public void clearAttestationKey() throws Exception {
        if (keyStore.containsAlias(ATTESTATION_KEY_ALIAS)) {
            keyStore.deleteEntry(ATTESTATION_KEY_ALIAS);
        }
    }
} 