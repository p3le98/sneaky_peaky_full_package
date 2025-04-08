package com.example.app.security.ui;

import android.content.Context;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.rules.ActivityScenarioRule;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import com.deque.android.axecore.Axe;
import com.deque.android.axecore.AxeResult;
import com.deque.android.axecore.AxeView;
import com.deque.android.axecore.RuleType;
import com.example.app.MainActivity;

import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

@RunWith(AndroidJUnit4.class)
public class AccessibilityTest {

    @Rule
    public ActivityScenarioRule<MainActivity> activityRule =
        new ActivityScenarioRule<>(MainActivity.class);

    @Test
    public void testDialogAccessibility() throws Exception {
        Context context = ApplicationProvider.getApplicationContext();
        SecurityDialogManager dialogManager = new SecurityDialogManager(context);
        
        // Create a test dialog
        SecurityDialog dialog = new SecurityDialog.Builder(context)
            .setTitle("Test Dialog")
            .setMessage("This is a test message")
            .setPositiveButton("OK")
            .setNegativeButton("Cancel")
            .create();
        
        // Run AXE accessibility tests
        AxeResult result = runAxeTest(dialog.getWindow().getDecorView());
        
        // Verify WCAG 2.2 AAA compliance
        assertNoCriticalViolations(result);
        assertContrastCompliance(result);
        assertTouchTargetCompliance(result);
    }

    @Test
    public void testCrisisDialogAccessibility() throws Exception {
        Context context = ApplicationProvider.getApplicationContext();
        SecurityDialogManager dialogManager = new SecurityDialogManager(context);
        
        // Create a crisis dialog
        CrisisDialog dialog = new CrisisDialog.Builder(context)
            .setTitle("EMERGENCY LOCKDOWN")
            .setMessage("System entering crisis mode")
            .setLockdownButton(new Button(context))
            .setCancelButton(new Button(context))
            .create();
        
        // Run AXE accessibility tests
        AxeResult result = runAxeTest(dialog.getWindow().getDecorView());
        
        // Verify WCAG 2.2 AAA compliance
        assertNoCriticalViolations(result);
        assertContrastCompliance(result);
        assertTouchTargetCompliance(result);
    }

    private AxeResult runAxeTest(View view) throws Exception {
        final CountDownLatch latch = new CountDownLatch(1);
        final AxeResult[] result = new AxeResult[1];
        
        AxeView axeView = new AxeView(view);
        axeView.runAxe(new Axe.AxeCallback() {
            @Override
            public void onAxeComplete(AxeResult axeResult) {
                result[0] = axeResult;
                latch.countDown();
            }
        });
        
        assertTrue("AXE test timed out", latch.await(30, TimeUnit.SECONDS));
        return result[0];
    }

    private void assertNoCriticalViolations(AxeResult result) {
        List<AxeResult.Violation> violations = result.getViolations();
        for (AxeResult.Violation violation : violations) {
            if (violation.getImpact() == RuleType.CRITICAL) {
                throw new AssertionError("Critical accessibility violation: " + 
                    violation.getHelp() + "\n" + violation.getHelpUrl());
            }
        }
    }

    private void assertContrastCompliance(AxeResult result) {
        List<AxeResult.Violation> violations = result.getViolations();
        for (AxeResult.Violation violation : violations) {
            if (violation.getRuleId().equals("color-contrast")) {
                throw new AssertionError("Color contrast violation: " + 
                    violation.getHelp() + "\n" + violation.getHelpUrl());
            }
        }
    }

    private void assertTouchTargetCompliance(AxeResult result) {
        List<AxeResult.Violation> violations = result.getViolations();
        for (AxeResult.Violation violation : violations) {
            if (violation.getRuleId().equals("touch-target")) {
                throw new AssertionError("Touch target size violation: " + 
                    violation.getHelp() + "\n" + violation.getHelpUrl());
            }
        }
    }
} 