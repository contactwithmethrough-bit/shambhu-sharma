/* Android WebView only: ordinary browser chrome needs no fallback inset. */
(() => {
  'use strict';
  const ua = navigator.userAgent || '';
  const bridge = window.Capacitor;
  let nativeAndroid = false;
  try {
    nativeAndroid = !!bridge && typeof bridge.getPlatform === 'function' && bridge.getPlatform() === 'android';
  } catch (_) { /* use WebView UA fallback */ }
  if (nativeAndroid || (/Android/i.test(ua) && /;\s*wv\b/i.test(ua))) {
    document.documentElement.dataset.da1583Native = 'true';
  }
})();
