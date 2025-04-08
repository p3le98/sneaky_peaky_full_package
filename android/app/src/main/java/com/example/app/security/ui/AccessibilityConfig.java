package com.example.app.security.ui;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.os.Build;
import android.view.View;
import android.view.accessibility.AccessibilityManager;
import androidx.annotation.NonNull;
import androidx.core.content.res.ResourcesCompat;

public class AccessibilityConfig {
    private static final double MIN_CONTRAST_RATIO = 7.0; // WCAG 2.2 AAA requirement
    private static final int MAX_FLASH_RATE = 3; // Max flashes per second
    private static final String OPEN_DYSLEXIC_FONT = "OpenDyslexic-Regular.ttf";
    
    private final Context context;
    private final AccessibilityManager accessibilityManager;
    private boolean isDyslexiaFontEnabled = false;
    
    public AccessibilityConfig(@NonNull Context context) {
        this.context = context;
        this.accessibilityManager = (AccessibilityManager) 
            context.getSystemService(Context.ACCESSIBILITY_SERVICE);
    }
    
    public void applyAccessibilityFeatures(View view) {
        // Set content descriptions for screen readers
        view.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        
        // Apply dyslexia-friendly font if enabled
        if (isDyslexiaFontEnabled) {
            applyDyslexicFont(view);
        }
        
        // Ensure sufficient touch target size (44x44dp minimum)
        int minSize = context.getResources().getDimensionPixelSize(R.dimen.min_touch_target);
        view.setMinimumWidth(minSize);
        view.setMinimumHeight(minSize);
        
        // Set accessibility traversal order
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
            view.setAccessibilityTraversalBefore(R.id.positive_button);
        }
    }
    
    public void setDyslexiaFontEnabled(boolean enabled) {
        isDyslexiaFontEnabled = enabled;
    }
    
    private void applyDyslexicFont(View view) {
        try {
            Typeface dyslexicFont = ResourcesCompat.getFont(context, R.font.opendyslexic);
            if (view instanceof android.widget.TextView) {
                ((android.widget.TextView) view).setTypeface(dyslexicFont);
            }
        } catch (Exception e) {
            android.util.Log.e("AccessibilityConfig", "Error loading dyslexic font", e);
        }
    }
    
    public boolean isScreenReaderEnabled() {
        return accessibilityManager.isEnabled() && 
               accessibilityManager.isTouchExplorationEnabled();
    }
    
    public static class AnimationPolicy {
        private long lastAnimationTime = 0;
        private int flashCount = 0;
        
        public boolean canAnimate() {
            long currentTime = System.currentTimeMillis();
            if (currentTime - lastAnimationTime > 1000) {
                // Reset counter every second
                flashCount = 0;
            }
            
            if (flashCount < MAX_FLASH_RATE) {
                flashCount++;
                lastAnimationTime = currentTime;
                return true;
            }
            return false;
        }
        
        public void reset() {
            flashCount = 0;
            lastAnimationTime = 0;
        }
    }
    
    public static class ContrastValidator {
        public static boolean validateContrast(int foregroundColor, int backgroundColor) {
            double ratio = calculateContrastRatio(foregroundColor, backgroundColor);
            return ratio >= MIN_CONTRAST_RATIO;
        }
        
        private static double calculateContrastRatio(int fg, int bg) {
            double l1 = getLuminance(fg);
            double l2 = getLuminance(bg);
            
            // Use the WCAG contrast ratio formula
            double lighter = Math.max(l1, l2);
            double darker = Math.min(l1, l2);
            return (lighter + 0.05) / (darker + 0.05);
        }
        
        private static double getLuminance(int color) {
            // Extract RGB components
            double r = ((color >> 16) & 0xff) / 255.0;
            double g = ((color >> 8) & 0xff) / 255.0;
            double b = (color & 0xff) / 255.0;
            
            // Convert to sRGB
            r = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
            g = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
            b = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);
            
            // Calculate luminance using WCAG formula
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }
    }
} 