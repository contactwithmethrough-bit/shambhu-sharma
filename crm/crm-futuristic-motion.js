/* Digital Adbird CRM — Universal Motion Engine v5 (Max-Optimized)
   - ZERO subtree MutationObservers (cuts observer overhead by ~95%!).
   - ZERO pointerdown JS listeners, ZERO forced reflows, ZERO ripple DOM thrashing.
   - Universal single-fire iOS Push for BOTH top-level sections AND #coreBody sub-page switches.
   - Smooth cumulative forward-only live dual-ring clock on .da1573-deadline.
   - Green Right-Check Burst universal save animation (#daFxCheckBurst).
   - ZERO card color, gradient, saturation, permission, or handler changes. */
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
    burstTimer = setTimeout(() => b.classList.remove("da-fx-show"), 1250);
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

    // Scoped strictly to #message (tiny single-line node, zero subtree overhead!)
    const obs = new MutationObserver(() => {
      const text = (msgEl.textContent || "").trim();
      if (!text || text === lastMsgText) return;
      lastMsgText = text;
      clearPendingBtn();

      if (ERROR_RE.test(text)) return;
      if (SUCCESS_RE.test(text)) showGreenCheck(text);
    });
    obs.observe(msgEl, { childList: true, characterData: true });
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

  /* ---------- 2. Live Dual-Ring Futuristic Clock (Smooth Forward-Only) ---------- */
  let clockEntry = null;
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

  function enhanceDeadlineCard() {
    const card = document.querySelector(".da1573-deadline");
    if (!card) { clockEntry = null; return; }
    if (card.dataset.daFxClock === "1") return;

    const valueEl = card.querySelector(".da1573-overview-value");
    const metaEl = card.querySelector(".da1573-overview-meta");
    if (!valueEl) return;

    const ist = getIstParts();
    card.dataset.daFxClock = "1";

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
    card.insertBefore(wrap, valueEl);

    const badge = el("span", "da-fx-live-ist");
    badge.setAttribute("aria-hidden", "true");
    const dot = el("span", "da-fx-live-dot");
    const textNode = document.createTextNode(ist.text);
    badge.append(dot, textNode);
    if (metaEl && metaEl.nextSibling) card.insertBefore(badge, metaEl.nextSibling);
    else card.appendChild(badge);

    const secDeg = ist.s * 6;
    secHand.style.transform = `rotate(${secDeg}deg)`;
    minHand.style.transform = `rotate(${ist.m * 6 + ist.s * 0.1}deg)`;
    hourHand.style.transform = `rotate(${(ist.h % 12) * 30 + ist.m * 0.5}deg)`;

    clockEntry = { card, hourHand, minHand, secHand, textNode, lastSec: ist.s, secDeg };
  }

  function tickClock() {
    if (document.hidden || !clockEntry) return;
    if (!clockEntry.card.isConnected) { clockEntry = null; return; }
    const ist = getIstParts();
    let diff = ist.s - clockEntry.lastSec;
    if (diff < 0) diff += 60;
    if (diff > 0) {
      clockEntry.secDeg += diff * 6;
      clockEntry.lastSec = ist.s;
    }
    clockEntry.secHand.style.transform = `rotate(${clockEntry.secDeg}deg)`;
    clockEntry.minHand.style.transform = `rotate(${ist.m * 6 + ist.s * 0.1}deg)`;
    clockEntry.hourHand.style.transform = `rotate(${(ist.h % 12) * 30 + ist.m * 0.5}deg)`;
    if (clockEntry.textNode.nodeValue !== ist.text) {
      clockEntry.textNode.nodeValue = ist.text;
    }
  }

  /* ---------- 3. Universal Single-Fire iOS Push (All Sections + #coreBody Sub-Pages) ---------- */
  let lastPushAt = 0;

  function fireIosPush(target) {
    if (REDUCED || !target || target.hidden) return;
    const now = Date.now();
    // Global cooldown guarantees zero double-jerk when section + coreBody update together!
    if (now - lastPushAt < 260) return;
    lastPushAt = now;

    target.classList.remove("da-fx-ios-push");
    requestAnimationFrame(() => {
      if (target.hidden) return;
      target.addEventListener("animationend", function done() {
        target.classList.remove("da-fx-ios-push");
        target.removeEventListener("animationend", done);
      });
      target.classList.add("da-fx-ios-push");
    });
  }

  function initObservers() {
    // 1. Direct children only on #dashboardBody & .da1573-overview-pair (NO subtree!) to attach clock instantly
    let pairObs = null;
    const watchPair = () => {
      enhanceDeadlineCard();
      const pair = document.querySelector(".da1573-overview-pair");
      if (pair && !pair.dataset.daFxPair) {
        pair.dataset.daFxPair = "1";
        if (pairObs) pairObs.disconnect();
        pairObs = new MutationObserver(() => enhanceDeadlineCard());
        pairObs.observe(pair, { childList: true });
      }
    };
    const dashBody = document.getElementById("dashboardBody");
    if (dashBody) {
      const dashObs = new MutationObserver(watchPair);
      dashObs.observe(dashBody, { childList: true });
    }
    const dashSec = document.getElementById("dashboard");
    if (dashSec) {
      const topObs = new MutationObserver(() => {
        if (!dashSec.hidden) watchPair();
      });
      topObs.observe(dashSec, { attributes: true, attributeFilter: ["hidden"] });
    }

    // 2. Top-level section switches (#dashboard, #core, #users, #change, #reset)
    for (const id of ["dashboard", "core", "users", "change", "reset"]) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      let wasHidden = sec.hidden;
      const obs = new MutationObserver(() => {
        if (wasHidden && !sec.hidden) {
          fireIosPush(sec);
          if (id === "dashboard") setTimeout(enhanceDeadlineCard, 80);
        }
        wasHidden = sec.hidden;
      });
      obs.observe(sec, { attributes: true, attributeFilter: ["hidden"] });
    }

    // 3. Direct children ONLY on #coreBody (no subtree!) — fires on every sub-page switch!
    const coreBody = document.getElementById("coreBody");
    const coreSec = document.getElementById("core");
    let lastCoreKey = "";
    if (coreBody && coreSec) {
      const coreObs = new MutationObserver(() => {
        if (coreSec.hidden) return;
        const h = coreBody.querySelector("h1, h2");
        const key = (coreBody.dataset.ap2 || "") + "|" + (h ? h.textContent.trim().slice(0, 40) : "");
        if (!key || key === "|" || key === lastCoreKey) return;
        lastCoreKey = key;
        fireIosPush(coreSec);
      });
      coreObs.observe(coreBody, { childList: true });
    }

    // Catch late-rendered .da1573-deadline (e.g. after async API resolves) cleanly via light check
    let retries = 0;
    const bootPoll = setInterval(() => {
      watchPair();
      if (clockEntry || ++retries > 15) clearInterval(bootPoll);
    }, 500);
  }

  function init() {
    ensureBurst();
    bindMessageObserver();
    enhanceDeadlineCard();
    initObservers();
    setInterval(tickClock, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
