package com.digitaladbird.crm;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean backPending = false;
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (backPending) return;
                WebView web = getBridge().getWebView();
                backPending = true;
                web.evaluateJavascript("(function(){if(location.origin==='https://shambhu-sharma-git-android-app-digital-adbird.vercel.app' && typeof window.daAndroidBack==='function')return window.daAndroidBack();return false;})()", result -> {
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
}
