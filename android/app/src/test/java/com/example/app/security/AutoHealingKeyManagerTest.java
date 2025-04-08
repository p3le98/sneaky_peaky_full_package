package com.example.app.security;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;

import java.security.KeyStore;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import javax.crypto.SecretKey;

import static org.junit.Assert.*;
import static org.mockito.Mockito.*;

@RunWith(MockitoJUnitRunner.class)
public class AutoHealingKeyManagerTest {

    private static final String TEST_KEY_ALIAS = "test_key";
    private static final int TIMEOUT_SECONDS = 5;

    @Mock
    private KeyStore keyStore;
    
    @Mock
    private SecretKey mockKey;

    private AutoHealingKeyManager keyManager;

    @Before
    public void setUp() throws Exception {
        keyManager = new AutoHealingKeyManager(keyStore);
    }

    @Test
    public void testGetOrCreateKey_Success() throws Exception {
        when(keyStore.containsAlias(TEST_KEY_ALIAS)).thenReturn(true);
        when(keyStore.getKey(TEST_KEY_ALIAS, null)).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(true);

        CompletableFuture<SecretKey> future = keyManager.getOrCreateKey(TEST_KEY_ALIAS);
        SecretKey result = future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

        assertNotNull(result);
        assertEquals(mockKey, result);
        verify(keyStore).containsAlias(TEST_KEY_ALIAS);
        verify(keyStore).getKey(TEST_KEY_ALIAS, null);
    }

    @Test
    public void testGetOrCreateKey_KeyNotFound_CreatesNew() throws Exception {
        when(keyStore.containsAlias(TEST_KEY_ALIAS)).thenReturn(false);
        when(keyManager.regenerateKey(TEST_KEY_ALIAS)).thenReturn(mockKey);

        CompletableFuture<SecretKey> future = keyManager.getOrCreateKey(TEST_KEY_ALIAS);
        SecretKey result = future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

        assertNotNull(result);
        assertEquals(mockKey, result);
        verify(keyStore).containsAlias(TEST_KEY_ALIAS);
        verify(keyManager).regenerateKey(TEST_KEY_ALIAS);
    }

    @Test
    public void testVerifyKey_Success() throws Exception {
        when(mockKey.getEncoded()).thenReturn(new byte[32]);
        
        boolean result = keyManager.verifyKey(mockKey);
        
        assertTrue(result);
    }

    @Test
    public void testVerifyKey_Failure() throws Exception {
        when(mockKey.getEncoded()).thenReturn(null);
        
        boolean result = keyManager.verifyKey(mockKey);
        
        assertFalse(result);
    }

    @Test
    public void testPerformHealthCheck_Success() throws Exception {
        when(keyStore.containsAlias(anyString())).thenReturn(true);
        when(keyStore.getKey(anyString(), isNull())).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(true);

        boolean result = keyManager.performHealthCheck();

        assertTrue(result);
        verify(keyManager).verifyKey(mockKey);
    }

    @Test
    public void testPerformHealthCheck_Failure_AutoHeals() throws Exception {
        when(keyStore.containsAlias(anyString())).thenReturn(true);
        when(keyStore.getKey(anyString(), isNull())).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(false, true);
        when(keyManager.regenerateKey(anyString())).thenReturn(mockKey);

        boolean result = keyManager.performHealthCheck();

        assertTrue(result);
        verify(keyManager, times(2)).verifyKey(mockKey);
        verify(keyManager).regenerateKey(anyString());
    }

    @Test
    public void testSimulateStressTest() throws Exception {
        when(keyStore.containsAlias(anyString())).thenReturn(true);
        when(keyStore.getKey(anyString(), isNull())).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(true);

        CompletableFuture<Boolean> future = keyManager.simulateStressTest();
        Boolean result = future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

        assertTrue(result);
        verify(keyManager, atLeastOnce()).verifyKey(mockKey);
    }

    @Test
    public void testCrisisMode_MaxRetriesExceeded() throws Exception {
        when(keyStore.containsAlias(anyString())).thenReturn(true);
        when(keyStore.getKey(anyString(), isNull())).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(false);
        when(keyManager.regenerateKey(anyString())).thenReturn(mockKey);

        // Simulate multiple failures to trigger crisis mode
        for (int i = 0; i < AutoHealingKeyManager.MAX_RETRIES + 1; i++) {
            keyManager.performHealthCheck();
        }

        assertTrue(keyManager.isInCrisisMode());
        verify(keyManager, atLeast(AutoHealingKeyManager.MAX_RETRIES)).verifyKey(mockKey);
    }

    @Test
    public void testConcurrentAccess() throws Exception {
        when(keyStore.containsAlias(anyString())).thenReturn(true);
        when(keyStore.getKey(anyString(), isNull())).thenReturn(mockKey);
        when(keyManager.verifyKey(mockKey)).thenReturn(true);

        CompletableFuture<SecretKey>[] futures = new CompletableFuture[10];
        for (int i = 0; i < 10; i++) {
            futures[i] = keyManager.getOrCreateKey(TEST_KEY_ALIAS + i);
        }

        CompletableFuture.allOf(futures).get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

        for (CompletableFuture<SecretKey> future : futures) {
            assertNotNull(future.get());
        }
    }

    @Test(expected = TimeoutException.class)
    public void testGetOrCreateKey_Timeout() throws Exception {
        when(keyStore.containsAlias(TEST_KEY_ALIAS)).thenAnswer(invocation -> {
            Thread.sleep(TIMEOUT_SECONDS * 2000);
            return true;
        });

        CompletableFuture<SecretKey> future = keyManager.getOrCreateKey(TEST_KEY_ALIAS);
        future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
    }

    @Test
    public void testCleanup() throws Exception {
        keyManager.cleanup();
        verify(keyStore).deleteEntry(anyString());
    }
} 