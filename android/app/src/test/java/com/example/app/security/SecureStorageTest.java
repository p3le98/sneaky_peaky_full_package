package com.example.app.security;

import android.content.Context;
import android.content.SharedPreferences;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.junit.MockitoJUnitRunner;

import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@RunWith(MockitoJUnitRunner.class)
public class SecureStorageTest {

    @Mock
    private Context mockContext;

    @Mock
    private SharedPreferences mockSharedPreferences;

    @Mock
    private SharedPreferences.Editor mockEditor;

    private SecureStorage secureStorage;

    @Before
    public void setUp() {
        when(mockContext.getSharedPreferences(anyString(), anyInt()))
            .thenReturn(mockSharedPreferences);
        when(mockSharedPreferences.edit()).thenReturn(mockEditor);
        when(mockEditor.putString(anyString(), anyString())).thenReturn(mockEditor);
        when(mockEditor.remove(anyString())).thenReturn(mockEditor);
        when(mockEditor.clear()).thenReturn(mockEditor);

        secureStorage = new SecureStorage(mockContext);
    }

    @Test
    public void testPutString() {
        String testKey = "test_key";
        String testValue = "test_value";

        secureStorage.putString(testKey, testValue);

        verify(mockEditor).putString(eq(testKey), anyString());
        verify(mockEditor).apply();
    }

    @Test
    public void testGetString() {
        String testKey = "test_key";
        String testValue = "test_value";
        String defaultValue = "default";

        when(mockSharedPreferences.getString(eq(testKey), isNull()))
            .thenReturn(testValue);

        String result = secureStorage.getString(testKey, defaultValue);
        assertNotNull(result);
        assertNotEquals(testValue, result); // Should be decrypted
    }

    @Test
    public void testGetStringWithNullValue() {
        String testKey = "test_key";
        String defaultValue = "default";

        when(mockSharedPreferences.getString(eq(testKey), isNull()))
            .thenReturn(null);

        String result = secureStorage.getString(testKey, defaultValue);
        assertEquals(defaultValue, result);
    }

    @Test
    public void testRemove() {
        String testKey = "test_key";

        secureStorage.remove(testKey);

        verify(mockEditor).remove(testKey);
        verify(mockEditor).apply();
    }

    @Test
    public void testClear() {
        secureStorage.clear();

        verify(mockEditor).clear();
        verify(mockEditor).apply();
    }

    @Test
    public void testContains() {
        String testKey = "test_key";

        when(mockSharedPreferences.contains(testKey)).thenReturn(true);

        boolean result = secureStorage.contains(testKey);
        assertTrue(result);
    }
} 