/* Digital Adbird CRM — Launch Splash (Zoom-Through) + Mecha AI Visor Login Scan
   CSP-safe external script. Zero auth/permission/security changes.
   - Real #loginForm authentication runs untouched underneath.
   - Splash hides automatically as soon as #login, #workspace, or #sessionRetry is ready. */
(function () {
  "use strict";

  if (window.__daLaunchAuthLoaded) return;
  window.__daLaunchAuthLoaded = true;

  const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, cls) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }
  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* ================= 1. C · ZOOM-THROUGH APP OPENING SPLASH ================= */
  let splash = null;
  let splashDismissed = false;
  let splashMinElapsed = false;

  function buildLogoSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" });
    svg.appendChild(svgEl("path", { fill: "#ffffff", d: "M0 0H22C36.4 0 48 10.5 48 24S36.4 48 22 48H0Z" }));
    svg.appendChild(svgEl("path", {
      fill: "#f000b4", "fill-rule": "evenodd",
      d: "M12 12H23C32 12 36 17 36 25V36H29V29H19V36H12ZM19 19V23H29C28.7 20.5 27 19 23 19Z"
    }));
    return svg;
  }

  function createSplash() {
    if (REDUCED || splash) return;
    splash = el("div");
    splash.id = "daLaunchSplash";
    splash.setAttribute("aria-hidden", "true");

    const stage = el("div", "da-splash-stage");
    const tile = el("div", "da-splash-tile");
    tile.append(el("span", "da-splash-ring"), buildLogoSvg());

    const wordWrap = el("div", "da-splash-word");
    wordWrap.append(document.createTextNode("DIGITAL "));
    const ad = el("span");
    ad.textContent = "AD";
    wordWrap.append(ad, document.createTextNode(" BIRD"));
    const sub = el("div", "da-splash-sub");
    sub.textContent = "Opening workspace…";
    wordWrap.appendChild(sub);

    const track = el("div", "da-splash-track");
    track.appendChild(el("div", "da-splash-fill"));

    stage.append(tile, wordWrap, track);
    splash.appendChild(stage);
    document.body.appendChild(splash);

    requestAnimationFrame(() => splash && splash.classList.add("da-splash-loading"));
  }

  function dismissSplash() {
    if (splashDismissed || !splash) return;
    splashDismissed = true;
    splash.classList.add("da-splash-ready");
    setTimeout(() => {
      if (!splash) return;
      splash.classList.add("da-splash-exit");
      setTimeout(() => {
        if (splash) { splash.remove(); splash = null; }
      }, 420);
    }, 180);
  }

  function isAppReady() {
    const login = document.getElementById("login");
    const workspace = document.getElementById("workspace");
    const retry = document.getElementById("sessionRetry");
    if (retry && !retry.hidden) return true;
    if (login && !login.hidden) return true;
    if (workspace && !workspace.hidden) {
      // Wait briefly for hero cards on dashboard if visible
      const dash = document.getElementById("dashboard");
      if (!dash || dash.hidden) return true;
      return !!document.querySelector(".da1573-verified, .ref-tabs, #dashboardBody .v2-kpis");
    }
    return false;
  }

  function watchSplashReady() {
    if (!splash) return;
    setTimeout(() => {
      splashMinElapsed = true;
      if (isAppReady()) dismissSplash();
    }, 680);

    const poll = setInterval(() => {
      if (splashDismissed) { clearInterval(poll); return; }
      if (splashMinElapsed && isAppReady()) {
        clearInterval(poll);
        dismissSplash();
      }
    }, 100);

    // Hard safety fallback so splash can NEVER hang
    setTimeout(() => {
      clearInterval(poll);
      dismissSplash();
    }, 2400);
  }

  /* ================= 2. F2 · MECHA AI VISOR 3D FACE SCAN ================= */
  let backdrop = null;
  let statusEl = null;
  let canvas = null;
  let ctx = null;
  let meshRAF = 0;
  let meshStart = 0;
  let meshRunning = false;
  let loginInFlight = false;
  let loginTimers = [];

  function clearLoginTimers() {
    loginTimers.forEach(clearTimeout);
    loginTimers = [];
  }

  // Broad humanoid/robot face contour (matches locked F2 Mecha AI Visor!)
  function hw(v) {
    const map = [
      [0.00, 0.36], [0.06, 0.56], [0.16, 0.70], [0.28, 0.74],
      [0.44, 0.73], [0.58, 0.69], [0.72, 0.60], [0.84, 0.47],
      [0.94, 0.31], [1.00, 0.16]
    ];
    for (let i = 0; i < map.length - 1; i++) {
      const [v0, w0] = map[i], [v1, w1] = map[i + 1];
      if (v >= v0 && v <= v1) {
        const t = (v - v0) / (v1 - v0);
        return w0 + (w1 - w0) * (t * t * (3 - 2 * t));
      }
    }
    return 0.5;
  }

  function hz(u, v) {
    const s = Math.abs(u);
    let z = Math.cos(s * Math.PI * 0.46) * 0.52 * (0.62 + 0.38 * Math.sin(v * Math.PI));
    const eL = Math.hypot((u + 0.37) / 0.21, (v - 0.38) / 0.08);
    const eR = Math.hypot((u - 0.37) / 0.21, (v - 0.38) / 0.08);
    if (eL < 1) z -= 0.08 * (1 - eL * eL);
    if (eR < 1) z -= 0.08 * (1 - eR * eR);
    if (v > 0.32 && v < 0.62) {
      const nv = (v - 0.32) / 0.30;
      const p = nv < 0.76 ? nv / 0.76 : 1 - (nv - 0.76) / 0.24;
      z += 0.22 * p * Math.exp(-Math.pow(s / 0.16, 2));
    }
    z += 0.08 * Math.exp(-Math.pow((v - 0.74) / 0.05, 2)) * Math.exp(-Math.pow(s / 0.32, 2));
    return z;
  }

  function mk(u, v, zb) {
    return { x: u * hw(v), y: (v - 0.5) * 1.94, z: hz(u, v) + (zb || 0) };
  }

  const mechaOuter = [
    mk(-0.56, 0.06, 0.02), mk(0, 0.02, 0.04), mk(0.56, 0.06, 0.02),
    mk(0.96, 0.28, 0.01), mk(0.92, 0.58, 0.01), mk(0.62, 0.84, 0.02),
    mk(0.28, 0.97, 0.03), mk(-0.28, 0.97, 0.03), mk(-0.62, 0.84, 0.02),
    mk(-0.92, 0.58, 0.01), mk(-0.96, 0.28, 0.01)
  ];
  const mechaCheekL = [mk(-0.94, 0.50, 0.02), mk(-0.48, 0.58, 0.05), mk(-0.24, 0.76, 0.05), mk(-0.28, 0.97, 0.03)];
  const mechaCheekR = [mk(0.94, 0.50, 0.02), mk(0.48, 0.58, 0.05), mk(0.24, 0.76, 0.05), mk(0.28, 0.97, 0.03)];
  const mechaBrow   = [mk(-0.88, 0.26, 0.03), mk(-0.20, 0.34, 0.06), mk(0.20, 0.34, 0.06), mk(0.88, 0.26, 0.03)];
  const visorL      = [mk(-0.66, 0.36, 0.06), mk(-0.18, 0.40, 0.07), mk(-0.22, 0.445, 0.065), mk(-0.62, 0.415, 0.055)];
  const visorR      = [mk(0.66, 0.36, 0.06), mk(0.18, 0.40, 0.07), mk(0.22, 0.445, 0.065), mk(0.62, 0.415, 0.055)];
  const mechaJaw    = [mk(-0.34, 0.74, 0.05), mk(0, 0.74, 0.06), mk(0.34, 0.74, 0.05)];
  const noseLine    = [mk(0, 0.34, 0.05), mk(0, 0.48, 0.065), mk(0, 0.61, 0.07)];

  function project(p, cosY, sinY, cosX, sinX, w, h) {
    const x1 = p.x * cosY + p.z * sinY;
    const z1 = -p.x * sinY + p.z * cosY;
    const y2 = p.y * cosX - z1 * sinX;
    const z2 = p.y * sinX + z1 * cosX;
    const sc = 2.05 / (2.75 - z2);
    return { sx: w / 2 + x1 * 138 * sc, sy: h / 2 + y2 * 138 * sc };
  }

  function drawPoly(pts, cosY, sinY, cosX, sinX, w, h, close, fill) {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const q = project(p, cosY, sinY, cosX, sinX, w, h);
      if (i === 0) ctx.moveTo(q.sx, q.sy); else ctx.lineTo(q.sx, q.sy);
    });
    if (close) ctx.closePath();
    if (fill) ctx.fill();
    ctx.stroke();
  }

  function drawMecha(now) {
    if (!meshRunning || !ctx) return;
    const t = (now - meshStart) / 1000;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const yaw = Math.sin(t * 1.45) * 0.44;
    const pitch = Math.sin(t * 0.9) * 0.07;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch), sinX = Math.sin(pitch);

    const rg = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, 118);
    rg.addColorStop(0, "rgba(74, 222, 128, 0.14)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = "rgba(22, 163, 74, 0.10)";
    ctx.strokeStyle = "rgba(74, 222, 128, 0.88)";
    ctx.lineWidth = 2.4;
    ctx.shadowColor = "rgba(74,222,128,0.55)";
    ctx.shadowBlur = 7;
    drawPoly(mechaOuter, cosY, sinY, cosX, sinX, w, h, true, true);

    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "rgba(134, 239, 172, 0.72)";
    drawPoly(mechaCheekL, cosY, sinY, cosX, sinX, w, h, false, false);
    drawPoly(mechaCheekR, cosY, sinY, cosX, sinX, w, h, false, false);
    drawPoly(mechaBrow, cosY, sinY, cosX, sinX, w, h, false, false);
    drawPoly(mechaJaw, cosY, sinY, cosX, sinX, w, h, false, false);
    drawPoly(noseLine, cosY, sinY, cosX, sinX, w, h, false, false);

    ctx.fillStyle = "#dcfce7";
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2.2;
    ctx.shadowBlur = 12;
    drawPoly(visorL, cosY, sinY, cosX, sinX, w, h, true, true);
    drawPoly(visorR, cosY, sinY, cosX, sinX, w, h, true, true);
    ctx.restore();

    meshRAF = requestAnimationFrame(drawMecha);
  }

  function ensureFaceModal() {
    if (backdrop && backdrop.isConnected) return backdrop;
    backdrop = el("div");
    backdrop.id = "daFaceScanBackdrop";
    backdrop.setAttribute("aria-hidden", "true");

    const modal = el("div");
    modal.id = "daFaceScanModal";

    const stage = el("div", "da-face-stage");
    stage.append(
      el("span", "da-brk da-b-tl"),
      el("span", "da-brk da-b-tr"),
      el("span", "da-brk da-b-bl"),
      el("span", "da-brk da-b-br")
    );

    canvas = el("canvas", "da-face-canvas");
    canvas.width = 288;
    canvas.height = 288;
    ctx = canvas.getContext("2d");

    const ring = svgEl("svg", { viewBox: "0 0 112 112", class: "da-face-ring", "aria-hidden": "true" });
    ring.appendChild(svgEl("circle", { cx: "56", cy: "56", r: "48", fill: "none", stroke: "rgba(74,222,128,0.16)", "stroke-width": "4" }));
    ring.appendChild(svgEl("circle", { cx: "56", cy: "56", r: "48", class: "da-rfg", transform: "rotate(-90 56 56)" }));
    ring.appendChild(svgEl("path", { d: "M38 57 L50 69 L75 44", class: "da-chk" }));

    stage.append(canvas, ring);
    statusEl = el("div");
    statusEl.id = "daFaceScanStatus";
    statusEl.textContent = "Scanning";

    modal.append(stage, statusEl);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openFaceScan() {
    if (REDUCED) return;
    clearLoginTimers();
    const bd = ensureFaceModal();
    bd.classList.remove("unlocked", "expand");
    statusEl.textContent = "Scanning";
    bd.classList.add("open");
    meshRunning = true;
    meshStart = performance.now();
    cancelAnimationFrame(meshRAF);
    meshRAF = requestAnimationFrame(drawMecha);
  }

  function finishFaceScanSuccess() {
    if (!backdrop || !backdrop.classList.contains("open")) return;
    clearLoginTimers();
    meshRunning = false;
    cancelAnimationFrame(meshRAF);
    statusEl.textContent = "Unlocked";
    backdrop.classList.add("unlocked");

    loginTimers.push(setTimeout(() => {
      backdrop.classList.add("expand");
    }, 680));
    loginTimers.push(setTimeout(() => {
      backdrop.classList.remove("open", "unlocked", "expand");
    }, 1060));
  }

  function closeFaceScanError() {
    clearLoginTimers();
    meshRunning = false;
    cancelAnimationFrame(meshRAF);
    if (backdrop) backdrop.classList.remove("open", "unlocked", "expand");
    const login = document.getElementById("login");
    if (login && !login.hidden) {
      login.classList.remove("da-login-shake");
      requestAnimationFrame(() => login.classList.add("da-login-shake"));
    }
  }

  function bindLoginFlow() {
    const form = document.getElementById("loginForm");
    const workspace = document.getElementById("workspace");
    const msgEl = document.getElementById("message");
    if (!form) return;

    // Trigger Mecha AI Visor scan on real login submit (never blocks submission!)
    form.addEventListener("submit", () => {
      loginInFlight = true;
      openFaceScan();
      // Safety close after 10s if network stalls
      loginTimers.push(setTimeout(() => {
        if (loginInFlight) { loginInFlight = false; closeFaceScanError(); }
      }, 10000));
    }, true);

    if (workspace) {
      const wsObs = new MutationObserver(() => {
        if (loginInFlight && !workspace.hidden) {
          loginInFlight = false;
          finishFaceScanSuccess();
        }
      });
      wsObs.observe(workspace, { attributes: true, attributeFilter: ["hidden"] });
    }

    if (msgEl) {
      const errObs = new MutationObserver(() => {
        if (!loginInFlight) return;
        const txt = (msgEl.textContent || "").trim();
        if (txt && /incorrect|invalid|fail|error|unable|locked|blocked|denied|required|timeout/i.test(txt)) {
          loginInFlight = false;
          closeFaceScanError();
        }
      });
      errObs.observe(msgEl, { childList: true, characterData: true });
    }
  }

  function init() {
    createSplash();
    watchSplashReady();
    bindLoginFlow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
