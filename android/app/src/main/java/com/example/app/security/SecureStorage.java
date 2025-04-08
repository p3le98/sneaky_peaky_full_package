package com.example.app.security;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

public class SecureStorage {
    private static final String TAG = "SecureStorage";
    private static final String PREFS_NAME = "secure_prefs";
    private final SharedPreferences sharedPreferences;
    private final EncryptionUtils encryptionUtils;
    private final SecretKey secretKey;

    public SecureStorage(Context context) {
        this.sharedPreferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.secretKey = KeyManager.getOrCreateKey();
        this.encryptionUtils = new EncryptionUtils(secretKey);
    }

    public void putString(String key, String value) {
        try {
            String encryptedValue = encryptionUtils.encrypt(value);
            sharedPreferences.edit().putString(key, encryptedValue).apply();
        } catch (Exception e) {
            Log.e(TAG, "Error storing encrypted value", e);
        }
    }

    public String getString(String key, String defaultValue) {
        try {
            String encryptedValue = sharedPreferences.getString(key, null);
            if (encryptedValue == null) {
                return defaultValue;
            }
            return encryptionUtils.decrypt(encryptedValue);
        } catch (Exception e) {
            Log.e(TAG, "Error retrieving encrypted value", e);
            return defaultValue;
        }
    }

    public void remove(String key) {
        sharedPreferences.edit().remove(key).apply();
    }

    public void clear() {
        sharedPreferences.edit().clear().apply();
    }

    public boolean contains(String key) {
        return sharedPreferences.contains(key);
    }
} 