/* Digital Adbird CRM — Motion Engine v4 (Ultra-Smooth Zero-Jank 60/120fps)
   - ZERO pointerdown listeners, ZERO ripple DOM creation, ZERO forced reflows on tap!
   - Smooth cumulative forward-only second hand (no 354° → 0° snap-back).
   - Single-fire debounced iOS Push (zero double-jerk on page switches).
   - Ignores own clock text mutations so MutationObserver never loops.
   - Green Right-Check Burst universal save animation (#daFxCheckBurst). */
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

  /* ---------- 1. Green Right-Check Burst (Universal Save Animation) ---------- */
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
    if (now - lastBurstAt < 400) return;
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
    requestAnimationFrame(() => {
      ringEl.style.animation = "";
      pathEl.style.animation = "";
      b.classList.add("da-fx-show");
    });

    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => b.classList.remove("da-fx-show"), 1300);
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

  /* ---------- 2. Live Futuristic Clock (Smooth Forward-Only Sweep) ---------- */
  const activeClocks = new Set();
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

  function buildClockWidget(ist) {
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

    return { wrap, hourHand, minHand, secHand, lastSec: ist.s, secDeg: ist.s * 6 };
  }

  function tickClocks() {
    if (!activeClocks.size || document.hidden) return;
    const ist = getIstParts();
    const mDeg = ist.m * 6 + ist.s * 0.1;
    const hDeg = (ist.h % 12) * 30 + ist.m * 0.5;

    for (const entry of Array.from(activeClocks)) {
      if (!entry.card.isConnected) {
        activeClocks.delete(entry);
        continue;
      }
      // Cumulative forward-only delta prevents 354° → 0° backward whip
      let diff = ist.s - entry.lastSec;
      if (diff < 0) diff += 60;
      if (diff > 0) {
        entry.secDeg += diff * 6;
        entry.lastSec = ist.s;
      }
      entry.secHand.style.transform = `rotate(${entry.secDeg}deg)`;
      entry.minHand.style.transform = `rotate(${mDeg}deg)`;
      entry.hourHand.style.transform = `rotate(${hDeg}deg)`;
      if (entry.textNode.nodeValue !== ist.text) {
        entry.textNode.nodeValue = ist.text;
      }
    }
  }

  function enhanceDeadlineCards() {
    const cards = document.querySelectorAll(".da1573-deadline:not([data-da-fx-clock])");
    if (!cards.length) return;
    const ist = getIstParts();

    for (const card of cards) {
      const valueEl = card.querySelector(".da1573-overview-value");
      const metaEl = card.querySelector(".da1573-overview-meta");
      if (!valueEl) continue;

      card.dataset.daFxClock = "1";
      const clock = buildClockWidget(ist);
      card.insertBefore(clock.wrap, valueEl);

      const badge = el("span", "da-fx-live-ist");
      badge.setAttribute("aria-hidden", "true");
      const dot = el("span", "da-fx-live-dot");
      const textNode = document.createTextNode(ist.text);
      badge.append(dot, textNode);
      if (metaEl && metaEl.nextSibling) card.insertBefore(badge, metaEl.nextSibling);
      else card.appendChild(badge);

      clock.secHand.style.transform = `rotate(${clock.secDeg}deg)`;
      clock.minHand.style.transform = `rotate(${ist.m * 6 + ist.s * 0.1}deg)`;
      clock.hourHand.style.transform = `rotate(${(ist.h % 12) * 30 + ist.m * 0.5}deg)`;

      activeClocks.add({ card, ...clock, textNode });
    }
  }

  /* ---------- 3. Single-Fire Debounced iOS Push (Zero Double-Jerk!) ---------- */
  let lastPushAt = 0;
  let lastPushTarget = null;

  function runIosPush(target) {
    if (REDUCED || !target || target.hidden) return;
    const now = Date.now();
    // Never fire twice within 320ms on the same container (prevents double-jerk!)
    if (target === lastPushTarget && now - lastPushAt < 320) return;
    lastPushAt = now;
    lastPushTarget = target;

    target.classList.remove("da-fx-ios-push");
    requestAnimationFrame(() => {
      if (target.hidden) return;
      target.classList.add("da-fx-ios-push");
      setTimeout(() => target.classList.remove("da-fx-ios-push"), 280);
    });
  }

  const SECTIONS = ["dashboard", "core", "users", "change", "reset"];
  let sectionsBound = false;

  function bindSectionObservers() {
    if (sectionsBound) return;
    sectionsBound = true;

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

  /* ---------- 4. Lightweight Throttled Hook Discovery ---------- */
  let discoverTimer = 0;
  function scheduleDiscover() {
    if (discoverTimer) return;
    discoverTimer = setTimeout(() => {
      discoverTimer = 0;
      bindMessageObserver();
      bindSectionObservers();
      enhanceDeadlineCards();
    }, 120);
  }

  function init() {
    ensureBurst();
    bindMessageObserver();
    bindSectionObservers();
    enhanceDeadlineCards();

    const target = document.getElementById("workspaceContent") || document.body;
    const rootObs = new MutationObserver(scheduleDiscover);
    rootObs.observe(target, { childList: true, subtree: true });

    setInterval(tickClocks, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
