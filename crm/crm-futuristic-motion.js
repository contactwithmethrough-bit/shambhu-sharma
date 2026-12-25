/* Digital Adbird CRM — Futuristic Motion Engine (Additive Only)
   CSP-safe external script. Zero DOM/permission/handler/color changes.
   - Live dual-ring SVG telemetry clock on .da1573-deadline + live IST ticker
   - Universal click/touch ripple burst + spring rebound feedback
   - Universal save animation toast (auto-triggered on real save/success feedback)
   - Futuristic holographic scan bar + spatial blur-depth page transitions
   - Futuristic staggered opening animation for Campaign Performance Cards */
(function () {
  "use strict";

  if (window.__daFxMotionLoaded) return;
  window.__daFxMotionLoaded = true;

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

  /* ---------- 1. Holographic Scan Bar ---------- */
  let scanBar = null;
  function ensureScanBar() {
    if (scanBar && scanBar.isConnected) return scanBar;
    scanBar = el("div");
    scanBar.id = "daFxScanBar";
    scanBar.setAttribute("aria-hidden", "true");
    document.body.appendChild(scanBar);
    return scanBar;
  }

  let lastScanAt = 0;
  function fireScan() {
    if (REDUCED) return;
    const now = Date.now();
    if (now - lastScanAt < 220) return;
    lastScanAt = now;
    const bar = ensureScanBar();
    bar.classList.remove("da-fx-scan-fire");
    void bar.offsetWidth;
    bar.classList.add("da-fx-scan-fire");
  }

  /* ---------- 2. Universal Futuristic Save Toast ---------- */
  let toast = null;
  let toastTimer = 0;
  function ensureToast() {
    if (toast && toast.isConnected) return toast;
    toast = el("div");
    toast.id = "daFxSaveToast";
    toast.setAttribute("aria-hidden", "true");

    const circle = el("span", "da-fx-check-circle");
    const svg = svgEl("svg", { viewBox: "0 0 24 24", class: "da-fx-check-svg", "aria-hidden": "true" });
    svg.appendChild(svgEl("path", { d: "M5 12.5l4.2 4.2L19 7", class: "da-fx-check-path" }));
    circle.appendChild(svg);

    const text = el("span", "da-fx-save-text");
    text.textContent = "Saved";

    const bar = el("span", "da-fx-toast-bar");
    toast.append(circle, text, bar);
    document.body.appendChild(toast);
    return toast;
  }

  function showSaveToast(label) {
    const t = ensureToast();
    const textEl = t.querySelector(".da-fx-save-text");
    const barEl = t.querySelector(".da-fx-toast-bar");
    const pathEl = t.querySelector(".da-fx-check-path");

    textEl.textContent = (label || "Saved").slice(0, 48);

    // Restart draw & timer animations cleanly
    t.classList.remove("da-fx-show");
    barEl.style.animation = "none";
    pathEl.style.animation = "none";
    void t.offsetWidth;
    barEl.style.animation = "";
    pathEl.style.animation = "";
    t.classList.add("da-fx-show");

    fireScan();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.classList.remove("da-fx-show");
    }, 2400);
  }

  // Detect real CRM success/save messages on #message
  const SUCCESS_RE = /\b(saved|created|updated|recorded|verified|approved|submitted|imported|deleted|removed|restored|applied|reset|completed|copied|synced|changed|marked|added|assigned|uploaded|sent|success(?:fully)?)\b/i;
  const ERROR_RE = /\b(fail(?:ed|ure)?|error|unable|unavailable|invalid|required|denied|restricted|offline|expired|timeout|cannot|missing|forbidden|unauthorized|blocked|conflict|already exists|not found|retry|loading)\b/i;

  let lastMessageText = "";
  let pendingSubmitBtn = null;
  let pendingSubmitTimer = 0;

  function clearPendingSubmit() {
    if (pendingSubmitBtn) {
      pendingSubmitBtn.classList.remove("da-fx-saving");
      pendingSubmitBtn = null;
    }
    clearTimeout(pendingSubmitTimer);
  }

  function bindMessageObserver() {
    const msgEl = document.getElementById("message");
    if (!msgEl || msgEl.dataset.daFxObserved === "1") return;
    msgEl.dataset.daFxObserved = "1";

    const obs = new MutationObserver(() => {
      const text = (msgEl.textContent || "").trim();
      if (!text || text === lastMessageText) return;
      lastMessageText = text;
      clearPendingSubmit();

      if (ERROR_RE.test(text)) return;
      if (SUCCESS_RE.test(text)) {
        showSaveToast(text);
      }
    });
    obs.observe(msgEl, { childList: true, characterData: true, subtree: true });
  }

  // Passive form submit pulse (never blocks or alters submission)
  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!form || !(form instanceof HTMLFormElement)) return;
    const btn = e.submitter || form.querySelector('button[type="submit"], button:not([type])');
    if (btn && btn instanceof HTMLElement) {
      clearPendingSubmit();
      pendingSubmitBtn = btn;
      btn.classList.add("da-fx-saving");
      pendingSubmitTimer = setTimeout(clearPendingSubmit, 4500);
    }
  }, true);

  /* ---------- 3. Live Dual-Ring Futuristic Deadline Clock ---------- */
  const activeClocks = new Set();

  function buildClockWidget() {
    const wrap = el("span", "da-fx-clock-wrap");
    wrap.setAttribute("aria-hidden", "true");

    const aura = el("span", "da-fx-clock-aura");
    const svg = svgEl("svg", { viewBox: "0 0 64 64", class: "da-fx-clock-svg" });

    // Outer rotating compass ring
    svg.appendChild(svgEl("circle", {
      cx: "32", cy: "32", r: "29", fill: "none",
      stroke: "rgba(255,255,255,0.36)", "stroke-width": "1.6",
      "stroke-dasharray": "2.5 5", class: "da-fx-clock-outer"
    }));

    // Inner counter-rotating telemetry arc
    const inner = svgEl("g", { class: "da-fx-clock-inner" });
    inner.appendChild(svgEl("path", {
      d: "M32,8.5 A23.5,23.5 0 0,1 54.5,25", fill: "none",
      stroke: "rgba(255,255,255,0.92)", "stroke-width": "2.3",
      "stroke-linecap": "round"
    }));
    inner.appendChild(svgEl("circle", { cx: "54.5", cy: "25", r: "2.2", fill: "#ffffff" }));
    svg.appendChild(inner);

    // Dial core
    svg.appendChild(svgEl("circle", {
      cx: "32", cy: "32", r: "18.5",
      fill: "rgba(255,255,255,0.12)",
      stroke: "rgba(255,255,255,0.28)", "stroke-width": "1"
    }));

    // Hands
    const hourHand = svgEl("line", {
      x1: "32", y1: "32", x2: "32", y2: "22",
      stroke: "#ffffff", "stroke-width": "2.6", "stroke-linecap": "round",
      class: "da-fx-clock-hour"
    });
    const minHand = svgEl("line", {
      x1: "32", y1: "32", x2: "42", y2: "32",
      stroke: "rgba(255,255,255,0.9)", "stroke-width": "2", "stroke-linecap": "round",
      class: "da-fx-clock-min"
    });
    const secHand = svgEl("line", {
      x1: "32", y1: "35", x2: "32", y2: "16",
      stroke: "#fde68a", "stroke-width": "1.5", "stroke-linecap": "round",
      class: "da-fx-clock-sec"
    });
    svg.append(hourHand, minHand, secHand, svgEl("circle", { cx: "32", cy: "32", r: "2.4", fill: "#ffffff" }));
    wrap.append(aura, svg);

    return { wrap, hourHand, minHand, secHand };
  }

  const istTimeFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });

  function getIstParts() {
    const parts = istTimeFmt.formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return {
      h: parseInt(map.hour || "0", 10),
      m: parseInt(map.minute || "0", 10),
      s: parseInt(map.second || "0", 10),
      text: `${map.hour || "00"}:${map.minute || "00"}:${map.second || "00"}`
    };
  }

  function tickClocks() {
    if (!activeClocks.size) return;
    const ist = getIstParts();
    const sDeg = ist.s * 6;
    const mDeg = ist.m * 6 + ist.s * 0.1;
    const hDeg = (ist.h % 12) * 30 + ist.m * 0.5;

    for (const entry of Array.from(activeClocks)) {
      if (!entry.card.isConnected) {
        activeClocks.delete(entry);
        continue;
      }
      entry.secHand.style.transform = `rotate(${sDeg}deg)`;
      entry.minHand.style.transform = `rotate(${mDeg}deg)`;
      entry.hourHand.style.transform = `rotate(${hDeg}deg)`;
      entry.liveText.textContent = ist.text;
    }
  }

  function enhanceDeadlineCards() {
    const cards = document.querySelectorAll(".da1573-deadline");
    for (const card of cards) {
      if (card.dataset.daFxClock === "1") continue;
      const valueEl = card.querySelector(".da1573-overview-value");
      const metaEl = card.querySelector(".da1573-overview-meta");
      if (!valueEl) continue;

      card.dataset.daFxClock = "1";
      const clock = buildClockWidget();
      // Insert safely between label and value — preserves crm.js direct refs!
      card.insertBefore(clock.wrap, valueEl);

      // Append separate live IST digital badge after metaEl (never overwrites metaEl.textContent)
      const badge = el("span", "da-fx-live-ist");
      badge.setAttribute("aria-hidden", "true");
      const dot = el("span", "da-fx-live-dot");
      const liveText = el("span");
      liveText.textContent = getIstParts().text;
      badge.append(dot, liveText);
      if (metaEl && metaEl.nextSibling) {
        card.insertBefore(badge, metaEl.nextSibling);
      } else {
        card.appendChild(badge);
      }

      activeClocks.add({ card, hourHand: clock.hourHand, minHand: clock.minHand, secHand: clock.secHand, liveText });
    }
    tickClocks();
  }

  /* ---------- 4. Universal Touch / Click Ripple + Spring Rebound ---------- */
  const TAP_SELECTOR = [
    ".da1573-verified",
    ".da1573-deadline",
    ".da1573-kpi",
    ".campaign-status-card",
    ".da1594-monitor-card",
    ".da1596-extra",
    ".da1576-reveal",
    ".da1576-pager button",
    ".ref-tabs button",
    ".ref-segment button",
    ".ref-campaign-controls > button",
    "#menu button",
    "#royalDock button",
    "#dockAccountActions > button",
    "#workspaceContent button.primary",
    "#workspaceContent .d-open",
    "#workspaceContent .pf-campaign-row td:last-child button"
  ].join(",");

  document.addEventListener("pointerdown", (e) => {
    if (REDUCED) return;
    if (e.button && e.button !== 0) return;
    const target = e.target && e.target.closest ? e.target.closest(TAP_SELECTOR) : null;
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;

    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    // Luminous ripple from exact tap coordinate
    target.classList.add("da-fx-ripple-host");
    const size = Math.max(rect.width, rect.height) * 2.0;
    const ripple = el("span", "da-fx-ripple");
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left}px`;
    ripple.style.top = `${e.clientY - rect.top}px`;
    target.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);

    // Tactile spring rebound (restarts smoothly on rapid taps)
    target.classList.remove("da-fx-tap-rebound");
    void target.offsetWidth;
    target.classList.add("da-fx-tap-rebound");
    setTimeout(() => target.classList.remove("da-fx-tap-rebound"), 440);
  }, { passive: true });

  /* ---------- 5. Futuristic Campaign Performance Cards Opening Animation ---------- */
  const animatedCardSet = new WeakSet();
  let lastPerfHidden = true;

  function animateCampaignCards(container) {
    if (REDUCED || !container) return;
    const isHidden = container.hidden === true;

    if (!isHidden && lastPerfHidden) {
      container.classList.remove("da-fx-reveal-open");
      void container.offsetWidth;
      container.classList.add("da-fx-reveal-open");
      fireScan();
    }
    lastPerfHidden = isHidden;
    if (isHidden) return;

    const rows = container.querySelectorAll(".pf-campaign-row");
    let idx = 0;
    rows.forEach((row) => {
      if (animatedCardSet.has(row)) return;
      animatedCardSet.add(row);
      row.style.setProperty("--da-fx-i", String(Math.min(idx, 8)));
      row.classList.add("da-fx-card-enter");
      idx++;
    });

    const footer = container.querySelector(".da1576-footer");
    if (footer && !animatedCardSet.has(footer)) {
      animatedCardSet.add(footer);
      footer.classList.add("da-fx-card-enter");
    }
  }

  let observedPerf = null;
  function bindCampaignObserver() {
    const container = document.getElementById("da1576-campaign-performance");
    if (!container) {
      observedPerf = null;
      lastPerfHidden = true;
      return;
    }
    if (container === observedPerf) {
      animateCampaignCards(container);
      return;
    }
    observedPerf = container;
    lastPerfHidden = container.hidden === true;

    const obs = new MutationObserver(() => {
      animateCampaignCards(container);
    });
    obs.observe(container, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
    if (!container.hidden) animateCampaignCards(container);
  }

  /* ---------- 6. Futuristic Page / Section Switch Animation ---------- */
  const SECTIONS = ["dashboard", "core", "users", "change", "reset"];
  let sectionObserversBound = false;

  function animateSection(sec) {
    if (REDUCED || !sec || sec.hidden) return;
    fireScan();
    sec.classList.remove("da-fx-page-enter");
    void sec.offsetWidth;
    sec.classList.add("da-fx-page-enter");
  }

  function bindSectionObservers() {
    if (sectionObserversBound) return;
    sectionObserversBound = true;

    for (const id of SECTIONS) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      let prevHidden = sec.hidden;
      const obs = new MutationObserver(() => {
        if (prevHidden && !sec.hidden) {
          animateSection(sec);
        }
        prevHidden = sec.hidden;
      });
      obs.observe(sec, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  // Trigger clean scan + subtle entry when top-level #coreBody switches to a new page
  let coreTitleCache = "";
  function bindCoreContentObserver() {
    const coreBody = document.getElementById("coreBody");
    if (!coreBody || coreBody.dataset.daFxCore === "1") return;
    coreBody.dataset.daFxCore = "1";

    const obs = new MutationObserver(() => {
      const heading = coreBody.querySelector("h1, h2");
      const nextKey = heading ? heading.textContent.trim() : "";
      if (nextKey && nextKey !== coreTitleCache) {
        coreTitleCache = nextKey;
        const coreSec = document.getElementById("core");
        if (coreSec && !coreSec.hidden) {
          animateSection(coreSec);
        }
      }
    });
    obs.observe(coreBody, { childList: true });
  }

  /* ---------- 7. Bootstrap ---------- */
  let scanScheduled = false;
  function refreshHooks() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      bindMessageObserver();
      bindSectionObservers();
      bindCoreContentObserver();
      enhanceDeadlineCards();
      bindCampaignObserver();
    });
  }

  function init() {
    ensureScanBar();
    ensureToast();
    refreshHooks();

    const rootObs = new MutationObserver(refreshHooks);
    const content = document.getElementById("workspaceContent") || document.body;
    rootObs.observe(content, { childList: true, subtree: true });

    setInterval(tickClocks, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
