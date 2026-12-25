package com.digitaladbird.crm;

import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean backPending = false;
    private final Handler themeHandler = new Handler(Looper.getMainLooper());
    private Boolean selectedCrmDark = null;
    private boolean themeWatcherActive = false;
    private int themeGeneration = 0;
    private static final String CRM_ORIGIN = "https://app.digitaladbird.com";
    private final Runnable themeTick = this::readCrmTheme;

    // Read only the appearance attribute on the exact trusted CRM origin. No
    // Javascript interface, permissions, credentials, or user data are added.
    private void readCrmTheme() {
        if (!themeWatcherActive || isFinishing() || isDestroyed()) return;
        final int generation = themeGeneration;
        WebView web = getBridge() == null ? null : getBridge().getWebView();
        String url = web == null ? null : web.getUrl();
        if (web == null || url == null || !url.startsWith(CRM_ORIGIN + "/crm/")) {
            themeHandler.postDelayed(themeTick, 700);
            return;
        }
        web.evaluateJavascript(
            "(function(){if(location.origin!=='" + CRM_ORIGIN + "' || !location.pathname.startsWith('/crm/'))return null;" +
            "var t=document.documentElement.getAttribute('data-da77-theme');" +
            "return t==='dark'||t==='light'?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');})()",
            result -> {
                if (!themeWatcherActive || generation != themeGeneration || isFinishing() || isDestroyed()) return;
                String currentUrl = web.getUrl();
                if (currentUrl != null && currentUrl.startsWith(CRM_ORIGIN + "/crm/")) {
                    Boolean dark = "\"dark\"".equals(result) ? Boolean.TRUE : "\"light\"".equals(result) ? Boolean.FALSE : null;
                    if (dark != null) {
                        if (selectedCrmDark == null || !selectedCrmDark.equals(dark)) {
                            selectedCrmDark = dark;
                            applySystemAppearance();
                        } else {
                            // Reassert only if an Android/Capacitor lifecycle update changed icon appearance.
                            updateSystemIcons(dark);
                        }
                    }
                }
                themeHandler.postDelayed(themeTick, 700);
            }
        );
    }

    private void startThemeWatcher() {
        themeGeneration++;
        themeWatcherActive = true;
        themeHandler.removeCallbacks(themeTick);
        themeHandler.post(themeTick);
    }

    private void stopThemeWatcher() {
        themeGeneration++;
        themeWatcherActive = false;
        themeHandler.removeCallbacks(themeTick);
    }
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(DABiometricPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applySystemAppearance();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (backPending) return;
                WebView web = getBridge().getWebView();
                backPending = true;
                web.evaluateJavascript("(function(){if(location.origin==='https://app.digitaladbird.com' && typeof window.daAndroidBack==='function')return window.daAndroidBack();return false;})()", result -> {
                    backPending = false;
                    if (!"true".equals(result) && !isFinishing()) {
                        new AlertDialog.Builder(MainActivity.this)
                            .setTitle("Exit Digital Adbird CRM?")
                            .setMessage("Do you want to close the app?")
                            .setNegativeButton("Cancel", null)
                            .setPositiveButton("Exit", (dialog, which) -> finish())
                            .show();
                    }
                });
            }
        });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applySystemAppearance();
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemAppearance();
        startThemeWatcher();
    }

    @Override
    public void onPause() {
        stopThemeWatcher();
        super.onPause();
    }

    private void applySystemAppearance() {
        boolean systemDark = (getResources().getConfiguration().uiMode
            & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        boolean dark = selectedCrmDark != null ? selectedCrmDark : systemDark;
        int canvas = Color.parseColor(dark ? "#000000" : "#fafafa");
        Window window = getWindow();
        // Paint both system-inset areas using exactly the web canvas color.
        // Keep Capacitor's own safe area/IME inset handling; no second listener.
        window.setBackgroundDrawable(new ColorDrawable(canvas));
        window.getDecorView().setBackgroundColor(canvas);
        View content = findViewById(android.R.id.content);
        if (content != null) content.setBackgroundColor(canvas);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView web = getBridge().getWebView();
            web.setBackgroundColor(canvas);
            if (Build.VERSION.SDK_INT >= 29) web.setForceDarkAllowed(false);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
        // EdgeToEdge.enable sets transparent bars; on older OS explicitly
        // remove any leftover colored navigation/status surface.
        if (Build.VERSION.SDK_INT < 35) {
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
        }
        updateSystemIcons(dark);
    }

    private void updateSystemIcons(boolean dark) {
        Window window = getWindow();
        WindowInsetsControllerCompat icons =
            WindowCompat.getInsetsController(window, window.getDecorView());
        if (icons.isAppearanceLightStatusBars() == dark) {
            icons.setAppearanceLightStatusBars(!dark);
        }
        if (icons.isAppearanceLightNavigationBars() == dark) {
            icons.setAppearanceLightNavigationBars(!dark);
        }
    }
}

