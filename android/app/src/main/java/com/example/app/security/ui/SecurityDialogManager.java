package com.example.app.security.ui;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Point;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.TextView;
import androidx.annotation.NonNull;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicInteger;

public class SecurityDialogManager {
    private static final String TAG = "SecurityDialogManager";
    private static final int STRESS_THRESHOLD_MS = 500;
    private static final int MAX_RETRIES = 3;
    
    private final Context context;
    private final Handler mainHandler;
    private final AtomicInteger stressLevel;
    private final AccessibilityConfig accessibilityConfig;
    private final AccessibilityConfig.AnimationPolicy animationPolicy;
    private SecurityDialog currentDialog;
    private Point screenSize;
    
    public SecurityDialogManager(@NonNull Context context) {
        this.context = context;
        this.mainHandler = new Handler(Looper.getMainLooper());
        this.stressLevel = new AtomicInteger(0);
        this.accessibilityConfig = new AccessibilityConfig(context);
        this.animationPolicy = new AccessibilityConfig.AnimationPolicy();
        initializeScreenMetrics();
    }
    
    private void initializeScreenMetrics() {
        WindowManager wm = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
        Display display = wm.getDefaultDisplay();
        screenSize = new Point();
        display.getRealSize(screenSize);
    }
    
    public CompletableFuture<Boolean> showProgressiveDialog(SecurityAction action) {
        return CompletableFuture.supplyAsync(() -> {
            try {
                int currentStress = stressLevel.get();
                SecurityDialog.Builder builder = new SecurityDialog.Builder(context)
                    .setTitle(getStressAwareTitle(action, currentStress))
                    .setMessage(getProgressiveMessage(action, currentStress))
                    .setPositiveButton(getActionText(action, currentStress))
                    .setNegativeButton(getCancelText(currentStress));
                
                // Apply Fitts' Law optimizations
                if (currentStress > 1) {
                    builder.setButtonSize(calculateOptimalButtonSize());
                    builder.setButtonPosition(calculateOptimalPosition(action));
                }
                
                // Add biometric check for high-stress situations
                if (currentStress > 2) {
                    builder.requireBiometric(true);
                }
                
                mainHandler.post(() -> {
                    currentDialog = builder.create();
                    currentDialog.show();
                    optimizeForStressedUsers(currentDialog);
                });
                
                return currentDialog.awaitResult();
            } catch (Exception e) {
                Log.e(TAG, "Error showing security dialog", e);
                return false;
            }
        });
    }
    
    public void enterCrisisMode() {
        stressLevel.set(3);
        if (currentDialog != null) {
            mainHandler.post(() -> {
                currentDialog.dismiss();
                showCrisisDialog();
            });
        }
    }
    
    private void showCrisisDialog() {
        CrisisDialog dialog = new CrisisDialog.Builder(context)
            .setTitle("EMERGENCY LOCKDOWN")
            .setMessage(getAccessibleCrisisMessage())
            .setLockdownButton(createAccessibleLockdownButton())
            .setCancelButton(createAccessibleCancelButton())
            .create();
        
        dialog.show();
        optimizeForStressedUsers(dialog);
    }
    
    private Button createLockdownButton() {
        Button button = new Button(context);
        button.setText("INITIATE LOCKDOWN");
        button.setTextSize(24);
        button.setPadding(40, 20, 40, 20);
        
        // Fitts' Law optimization - large target in bottom right
        button.setX(screenSize.x - button.getWidth() - 20);
        button.setY(screenSize.y - button.getHeight() - 20);
        
        return button;
    }
    
    private Button createCancelButton() {
        Button button = new Button(context);
        button.setText("Cancel");
        button.setTextSize(18);
        
        // Fitts' Law optimization - corner placement
        button.setX(20);
        button.setY(20);
        
        return button;
    }
    
    private void optimizeForStressedUsers(Dialog dialog) {
        // Apply accessibility features to all views
        View[] touchTargets = dialog.getTouchTargets();
        for (View target : touchTargets) {
            accessibilityConfig.applyAccessibilityFeatures(target);
            
            // Increase touch targets with accessibility in mind
            target.setPadding(
                target.getPaddingLeft() * 2,
                target.getPaddingTop() * 2,
                target.getPaddingRight() * 2,
                target.getPaddingBottom() * 2
            );
            
            // Add content descriptions for screen readers
            if (target instanceof Button) {
                Button button = (Button) target;
                String buttonText = button.getText().toString();
                button.setContentDescription(getAccessibleDescription(buttonText));
            }
        }
        
        // Add haptic feedback with animation policy check
        if (animationPolicy.canAnimate()) {
            dialog.setHapticFeedbackEnabled(true);
        }
        
        // Validate contrast ratios
        Window window = dialog.getWindow();
        if (window != null) {
            int backgroundColor = window.getDecorView().getBackground().getColorForState(
                new int[]{android.R.attr.state_enabled}, 0);
            int textColor = getResources().getColor(R.color.dialog_text);
            
            if (!AccessibilityConfig.ContrastValidator.validateContrast(textColor, backgroundColor)) {
                // Adjust colors to meet WCAG AAA contrast requirements
                textColor = getAccessibleTextColor(backgroundColor);
                for (View target : touchTargets) {
                    if (target instanceof TextView) {
                        ((TextView) target).setTextColor(textColor);
                    }
                }
            }
        }
    }
    
    private Point calculateOptimalButtonSize() {
        // Apply Fitts' Law: A = W/2D where A is movement time, W is target width, D is distance
        int minSize = Math.min(screenSize.x, screenSize.y) / 4;
        return new Point(minSize, minSize / 2);
    }
    
    private Point calculateOptimalPosition(SecurityAction action) {
        // Place critical actions in screen corners for fastest access
        switch (action) {
            case LOCKDOWN:
                return new Point(screenSize.x - 20, screenSize.y - 20); // Bottom right
            case CANCEL:
                return new Point(20, 20); // Top left
            default:
                return new Point(screenSize.x / 2, screenSize.y / 2); // Center
        }
    }
    
    private String getStressAwareTitle(SecurityAction action, int stress) {
        switch (stress) {
            case 0:
                return action.getTitle();
            case 1:
                return "⚠ " + action.getTitle();
            case 2:
                return "⚠⚠ URGENT: " + action.getTitle();
            default:
                return "⚠⚠⚠ CRITICAL: " + action.getTitle();
        }
    }
    
    private String getProgressiveMessage(SecurityAction action, int stress) {
        StringBuilder message = new StringBuilder(action.getMessage());
        
        if (stress > 0) {
            message.append("\n\nTime sensitive operation!");
        }
        if (stress > 1) {
            message.append("\nBiometric verification required.");
        }
        if (stress > 2) {
            message.append("\nSYSTEM IN CRISIS MODE");
        }
        
        return message.toString();
    }
    
    private String getActionText(SecurityAction action, int stress) {
        return stress > 1 ? action.toString().toUpperCase() : action.toString();
    }
    
    private String getCancelText(int stress) {
        return stress > 1 ? "ABORT" : "Cancel";
    }
    
    private String getAccessibleDescription(String buttonText) {
        // Enhance button descriptions for screen readers
        switch (buttonText.toUpperCase()) {
            case "LOCKDOWN":
                return "Initiate system lockdown. This will secure all sensitive data.";
            case "ABORT":
                return "Cancel the current operation and return to safe state.";
            default:
                return buttonText + ". Tap to activate.";
        }
    }
    
    private int getAccessibleTextColor(int backgroundColor) {
        // Calculate a text color that meets WCAG AAA contrast requirements
        int textColor = Color.BLACK;
        while (!AccessibilityConfig.ContrastValidator.validateContrast(textColor, backgroundColor)) {
            // Adjust brightness until we meet contrast requirements
            textColor = adjustColorBrightness(textColor, 0.1f);
        }
        return textColor;
    }
    
    private int adjustColorBrightness(int color, float factor) {
        int r = Color.red(color);
        int g = Color.green(color);
        int b = Color.blue(color);
        
        r = Math.min(255, (int)(r * (1 + factor)));
        g = Math.min(255, (int)(g * (1 + factor)));
        b = Math.min(255, (int)(b * (1 + factor)));
        
        return Color.rgb(r, g, b);
    }
    
    private String getAccessibleCrisisMessage() {
        if (accessibilityConfig.isScreenReaderEnabled()) {
            return "Warning: System entering crisis mode. All operations will be suspended. " +
                   "Please choose Lockdown to secure the system, or Cancel to abort.";
        }
        return "System entering crisis mode.\nAll operations will be suspended.";
    }
    
    private Button createAccessibleLockdownButton() {
        Button button = createLockdownButton();
        button.setContentDescription("Emergency lockdown button. Activates immediate system protection.");
        accessibilityConfig.applyAccessibilityFeatures(button);
        return button;
    }
    
    private Button createAccessibleCancelButton() {
        Button button = createCancelButton();
        button.setContentDescription("Cancel lockdown. Returns system to normal operation.");
        accessibilityConfig.applyAccessibilityFeatures(button);
        return button;
    }
    
    public enum SecurityAction {
        LOCKDOWN("System Lockdown", "Initiate immediate system lockdown?"),
        WIPE("Secure Wipe", "Permanently erase all sensitive data?"),
        RESET("Factory Reset", "Reset system to factory defaults?");
        
        private final String title;
        private final String message;
        
        SecurityAction(String title, String message) {
            this.title = title;
            this.message = message;
        }
        
        public String getTitle() { return title; }
        public String getMessage() { return message; }
    }
} 