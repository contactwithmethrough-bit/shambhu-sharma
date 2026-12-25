package com.digitaladbird.crm;

import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;

@CapacitorPlugin(name = "DABiometric")
public class DABiometricPlugin extends Plugin {
    private static final String KEY_ALIAS = "da_crm_biometric_key_v1";
    private static final String PREFS = "da_bio_prefs";
    private static final String PREF_CRED_ID = "credential_id";

    private static String b64u(byte[] bytes) {
        return Base64.encodeToString(bytes, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        BiometricManager bm = BiometricManager.from(getContext());
        int res = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        JSObject out = new JSObject();
        out.put("available", res == BiometricManager.BIOMETRIC_SUCCESS);
        out.put("code", res);
        call.resolve(out);
    }

    @PluginMethod
    public void register(PluginCall call) {
        final String title = call.getString("title", "Setup Biometric");
        final String subtitle = call.getString("subtitle", "Verify to link Digital Adbird CRM");
        FragmentActivity activity = getActivity();
        if (activity == null) { call.reject("Activity unavailable"); return; }

        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        try {
                            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
                            ks.load(null);
                            if (ks.containsAlias(KEY_ALIAS)) ks.deleteEntry(KEY_ALIAS);

                            KeyPairGenerator kpg = KeyPairGenerator.getInstance(
                                KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
                            KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(
                                KEY_ALIAS, KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY)
                                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                                .setDigests(KeyProperties.DIGEST_SHA256)
                                .setUserAuthenticationRequired(true);
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                                spec.setInvalidatedByBiometricEnrollment(true);
                            }
                            kpg.initialize(spec.build());
                            KeyPair kp = kpg.generateKeyPair();

                            byte[] rand = new byte[24];
                            new SecureRandom().nextBytes(rand);
                            String credId = b64u(rand);
                            SharedPreferences sp = getContext().getSharedPreferences(PREFS, 0);
                            sp.edit().putString(PREF_CRED_ID, credId).apply();

                            JSObject out = new JSObject();
                            out.put("credentialId", credId);
                            out.put("publicKeySpki", b64u(kp.getPublic().getEncoded()));
                            call.resolve(out);
                        } catch (Exception e) {
                            call.reject("Key setup failed: " + e.getMessage());
                        }
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                        call.reject(errString.toString());
                    }
                });

            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle(subtitle)
                .setNegativeButtonText("Cancel")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .build();
            prompt.authenticate(info);
        });
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        final String rpId = call.getString("rpId", "");
        final String challenge = call.getString("challenge", "");
        final String title = call.getString("title", "Biometric Sign In");
        final String subtitle = call.getString("subtitle", "Verify to open Digital Adbird CRM");

        SharedPreferences sp = getContext().getSharedPreferences(PREFS, 0);
        final String credId = sp.getString(PREF_CRED_ID, null);
        if (credId == null || credId.isEmpty()) {
            call.reject("No biometric set up on this phone yet. Sign in with password and open Menu -> Biometric Setup.");
            return;
        }
        FragmentActivity activity = getActivity();
        if (activity == null) { call.reject("Activity unavailable"); return; }

        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            PrivateKey priv = (PrivateKey) ks.getKey(KEY_ALIAS, null);
            if (priv == null) {
                call.reject("Biometric key reset. Please sign in with password and set up again.");
                return;
            }
            Signature sig = Signature.getInstance("SHA256withECDSA");
            sig.initSign(priv);

            activity.runOnUiThread(() -> {
                BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            try {
                                Signature s = result.getCryptoObject() != null ? result.getCryptoObject().getSignature() : sig;
                                byte[] payload = (rpId + "|" + challenge).getBytes(StandardCharsets.UTF_8);
                                s.update(payload);
                                byte[] signed = s.sign();

                                JSObject out = new JSObject();
                                out.put("credentialId", credId);
                                out.put("signature", b64u(signed));
                                call.resolve(out);
                            } catch (Exception e) {
                                call.reject("Signing failed: " + e.getMessage());
                            }
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            call.reject(errString.toString());
                        }
                    });

                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setNegativeButtonText("Cancel")
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    .build();
                prompt.authenticate(info, new BiometricPrompt.CryptoObject(sig));
            });
        } catch (Exception e) {
            call.reject("Biometric unavailable or changed. Sign in with password and re-register.");
        }
    }
}
