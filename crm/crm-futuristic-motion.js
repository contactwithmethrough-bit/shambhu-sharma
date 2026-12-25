/* Digital Adbird CRM — Motion Engine v3 (Final: P2 Center Pop + iOS Push)
   CSP-safe external script. ZERO card color/saturation/permission/handler changes.
   - Live dual-ring SVG telemetry clock on .da1573-deadline + live IST ticker
   - Crisp zero-jitter tap feedback (soft scale3d + subtle feathered ripple)
   - N1 iOS Horizontal Push on new page opens (#dashboard, #core, #users, #change, #reset)
   - Green Right-Check Burst universal save animation (#daFxCheckBurst)
   - Smooth zero-jitter reveal for Campaign Performance Cards */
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

  /* ---------- 1. Green Right-Check Burst Universal Save Animation ---------- */
  let burst = null;
  let burstTimer = 0;
  let lastBurstAt = 0;

  function ensureBurst() {
    if (burst && burst.isConnected) return burst;
    burst = el("div");
    burst.id = "daFxCheckBurst";
    burst.setAttribute("aria-hidden", "true");

    const card = el("div", "da-fx-burst-card");
    const stage = el("div", "da-fx-burst-stage");
    const ring = el("span", "da-fx-burst-ring");
    const circle = el("div", "da-fx-burst-circle");
    const svg = svgEl("svg", { viewBox: "0 0 24 24", class: "da-fx-burst-svg", "aria-hidden": "true" });
    svg.appendChild(svgEl("path", { d: "M5 12.5l4.2 4.2L19 7", class: "da-fx-burst-path" }));
    circle.appendChild(svg);
    stage.append(ring, circle);

    const title = el("div", "da-fx-burst-title");
    title.textContent = "Saved Successfully";
    const sub = el("div", "da-fx-burst-sub");
    sub.textContent = "";

    card.append(stage, title, sub);
    burst.appendChild(card);
    document.body.appendChild(burst);
    return burst;
  }

  function showGreenCheck(subText) {
    if (REDUCED) return;
    const now = Date.now();
    if (now - lastBurstAt < 350) return;
    lastBurstAt = now;

    const b = ensureBurst();
    const titleEl = b.querySelector(".da-fx-burst-title");
    const subEl = b.querySelector(".da-fx-burst-sub");
    const ringEl = b.querySelector(".da-fx-burst-ring");
    const pathEl = b.querySelector(".da-fx-burst-path");

    const isPayment = /payment|receipt|paid|allocated|unallocated|correction|verified/i.test(subText || "");
    titleEl.textContent = isPayment ? "Payment Verified & Saved" : "Saved Successfully";
    subEl.textContent = (subText || "").slice(0, 80);
    subEl.hidden = !subEl.textContent;

    b.classList.remove("da-fx-show");
    ringEl.style.animation = "none";
    pathEl.style.animation = "none";
    void b.offsetWidth;
    ringEl.style.animation = "";
    pathEl.style.animation = "";
    b.classList.add("da-fx-show");

    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => {
      b.classList.remove("da-fx-show");
    }, 1300);
  }

  const SUCCESS_RE = /\b(saved|created|updated|recorded|verified|approved|submitted|imported|deleted|removed|restored|applied|reset|completed|copied|synced|changed|marked|added|assigned|uploaded|sent|success(?:fully)?)\b/i;
  const ERROR_RE = /\b(fail(?:ed|ure)?|error|unable|unavailable|invalid|required|denied|restricted|offline|expired|timeout|cannot|missing|forbidden|unauthorized|blocked|conflict|already exists|not found|retry|loading)\b/i;

  let lastMsgText = "";
  let pendingBtn = null;
  let pendingTimer = 0;

  function clearPendingBtn() {
    if (pendingBtn) {
      pendingBtn.classList.remove("da-fx-saving");
      pendingBtn = null;
    }
    clearTimeout(pendingTimer);
  }

  function bindMessageObserver() {
    const msgEl = document.getElementById("message");
    if (!msgEl || msgEl.dataset.daFxObserved === "1") return;
    msgEl.dataset.daFxObserved = "1";

    const obs = new MutationObserver(() => {
      const text = (msgEl.textContent || "").trim();
      if (!text || text === lastMsgText) return;
      lastMsgText = text;
      clearPendingBtn();

      if (ERROR_RE.test(text)) return;
      if (SUCCESS_RE.test(text)) showGreenCheck(text);
    });
    obs.observe(msgEl, { childList: true, characterData: true, subtree: true });
  }

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!form || !(form instanceof HTMLFormElement)) return;
    const btn = e.submitter || form.querySelector('.ap2-save, button[type="submit"], button:not([type])');
    if (btn && btn instanceof HTMLElement) {
      clearPendingBtn();
      pendingBtn = btn;
      btn.classList.add("da-fx-saving");
      pendingTimer = setTimeout(clearPendingBtn, 5000);
    }
  }, true);

  /* ---------- 2. Live Dual-Ring Futuristic Deadline Clock ---------- */
  const activeClocks = new Set();

  function buildClockWidget() {
    const wrap = el("span", "da-fx-clock-wrap");
    wrap.setAttribute("aria-hidden", "true");

    const svg = svgEl("svg", { viewBox: "0 0 64 64", class: "da-fx-clock-svg" });
    svg.appendChild(svgEl("circle", {
      cx: "32", cy: "32", r: "29", fill: "none",
      stroke: "rgba(255,255,255,0.36)", "stroke-width": "1.6",
      "stroke-dasharray": "2.5 5", class: "da-fx-clock-outer"
    }));
    const inner = svgEl("g", { class: "da-fx-clock-inner" });
    inner.appendChild(svgEl("path", {
      d: "M32,8.5 A23.5,23.5 0 0,1 54.5,25", fill: "none",
      stroke: "rgba(255,255,255,0.92)", "stroke-width": "2.3",
      "stroke-linecap": "round"
    }));
    inner.appendChild(svgEl("circle", { cx: "54.5", cy: "25", r: "2.2", fill: "#ffffff" }));
    svg.appendChild(inner);
    svg.appendChild(svgEl("circle", {
      cx: "32", cy: "32", r: "18.5",
      fill: "rgba(255,255,255,0.12)",
      stroke: "rgba(255,255,255,0.28)", "stroke-width": "1"
    }));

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
    wrap.appendChild(svg);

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
      card.insertBefore(clock.wrap, valueEl);

      const badge = el("span", "da-fx-live-ist");
      badge.setAttribute("aria-hidden", "true");
      const dot = el("span", "da-fx-live-dot");
      const liveText = el("span");
      liveText.textContent = getIstParts().text;
      badge.append(dot, liveText);
      if (metaEl && metaEl.nextSibling) card.insertBefore(badge, metaEl.nextSibling);
      else card.appendChild(badge);

      activeClocks.add({ card, hourHand: clock.hourHand, minHand: clock.minHand, secHand: clock.secHand, liveText });
    }
    tickClocks();
  }

  /* ---------- 3. Zero-Jitter Universal Tap Ripple + Rebound ---------- */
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
    ".pv2-action",
    ".ap2-save",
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

    target.classList.add("da-fx-ripple-host");
    const size = Math.max(rect.width, rect.height) * 1.9;
    const ripple = el("span", "da-fx-ripple");
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left}px`;
    ripple.style.top = `${e.clientY - rect.top}px`;
    target.appendChild(ripple);
    setTimeout(() => ripple.remove(), 380);

    target.classList.remove("da-fx-tap-rebound");
    void target.offsetWidth;
    target.classList.add("da-fx-tap-rebound");
    setTimeout(() => target.classList.remove("da-fx-tap-rebound"), 240);
  }, { passive: true });

  /* ---------- 4. N1 iOS Horizontal Push on New Page Opens ---------- */
  function runIosPush(target) {
    if (REDUCED || !target || target.hidden) return;
    target.classList.remove("da-fx-ios-push");
    void target.offsetWidth;
    target.classList.add("da-fx-ios-push");
    setTimeout(() => target.classList.remove("da-fx-ios-push"), 340);
  }

  const SECTIONS = ["dashboard", "core", "users", "change", "reset"];
  let sectionObserversBound = false;

  function bindSectionObservers() {
    if (sectionObserversBound) return;
    sectionObserversBound = true;

    for (const id of SECTIONS) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      let prevHidden = sec.hidden;
      const obs = new MutationObserver(() => {
        if (prevHidden && !sec.hidden) runIosPush(sec);
        prevHidden = sec.hidden;
      });
      obs.observe(sec, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  let coreHeadingKey = "";
  let corePushTimer = 0;

  function bindCoreContentObserver() {
    const coreBody = document.getElementById("coreBody");
    if (!coreBody || coreBody.dataset.daFxCore === "1") return;
    coreBody.dataset.daFxCore = "1";

    const obs = new MutationObserver(() => {
      const heading = coreBody.querySelector("h1, h2");
      const nextKey = heading ? heading.textContent.trim() : "";
      if (!nextKey || nextKey === coreHeadingKey) return;
      coreHeadingKey = nextKey;

      const coreSec = document.getElementById("core");
      if (coreSec && !coreSec.hidden) {
        clearTimeout(corePushTimer);
        corePushTimer = setTimeout(() => runIosPush(coreSec), 16);
      }
    });
    obs.observe(coreBody, { childList: true });
  }

  /* ---------- 5. Smooth Zero-Jitter Campaign Performance Cards Reveal ---------- */
  const animatedCardSet = new WeakSet();
  let lastPerfHidden = true;
  let observedPerf = null;

  function animateCampaignCards(container) {
    if (REDUCED || !container) return;
    const isHidden = container.hidden === true;

    if (!isHidden && lastPerfHidden) {
      container.classList.remove("da-fx-reveal-open");
      void container.offsetWidth;
      container.classList.add("da-fx-reveal-open");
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

    const obs = new MutationObserver(() => animateCampaignCards(container));
    obs.observe(container, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
    if (!container.hidden) animateCampaignCards(container);
  }

  /* ---------- 6. Bootstrap ---------- */
  let scheduled = false;
  function refreshHooks() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      bindMessageObserver();
      bindSectionObservers();
      bindCoreContentObserver();
      enhanceDeadlineCards();
      bindCampaignObserver();
    });
  }

  function init() {
    ensureBurst();
    refreshHooks();
    const rootObs = new MutationObserver(refreshHooks);
    rootObs.observe(document.getElementById("workspaceContent") || document.body, { childList: true, subtree: true });
    setInterval(tickClocks, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
