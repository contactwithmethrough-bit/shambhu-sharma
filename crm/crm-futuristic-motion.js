/* Digital Adbird CRM — Universal Motion Engine v6 (Zero-Latency, Pre-Paint)
   - Synchronous microtask class apply on MutationObserver = ZERO 1-frame flash!
   - ZERO subtree MutationObservers, ZERO pointerdown listeners, ZERO forced reflows.
   - Crisp mechanical tick on live IST clock (zero wasted per-second transition layers).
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
    burstTimer = setTimeout(() => b.classList.remove("da-fx-show"), 1200);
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

  /* ---------- 2. Live Dual-Ring Futuristic Clock (Precision Zero-Thrash Tick) ---------- */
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

    secHand.style.transform = `rotate(${ist.s * 6}deg)`;
    minHand.style.transform = `rotate(${ist.m * 6 + ist.s * 0.1}deg)`;
    hourHand.style.transform = `rotate(${(ist.h % 12) * 30 + ist.m * 0.5}deg)`;

    clockEntry = { card, hourHand, minHand, secHand, textNode };
  }

  function tickClock() {
    if (document.hidden || !clockEntry || document.documentElement.dataset.da1582Scrolling) return;
    if (!clockEntry.card.isConnected) { clockEntry = null; return; }
    if (clockEntry.card.closest('[hidden]')) return;
    const ist = getIstParts();
    clockEntry.secHand.style.transform = `rotate(${ist.s * 6}deg)`;
    clockEntry.minHand.style.transform = `rotate(${ist.m * 6 + ist.s * 0.1}deg)`;
    clockEntry.hourHand.style.transform = `rotate(${(ist.h % 12) * 30 + ist.m * 0.5}deg)`;
    if (clockEntry.textNode.nodeValue !== ist.text) {
      clockEntry.textNode.nodeValue = ist.text;
    }
  }

  /* ---------- 3. Refresh-Rate Adaptive Pre-Paint Page Open (60Hz / 90Hz / 120Hz) ---------- */
  let lastOpenAt = 0;

  function tuneRefreshRate() {
    if (REDUCED || typeof requestAnimationFrame !== "function") return;
    let count = 0;
    let last = 0;
    let minDelta = 999;
    function sample(now) {
      if (last > 0) {
        const d = now - last;
        if (d > 4 && d < minDelta) minDelta = d;
      }
      last = now;
      if (++count < 6) { requestAnimationFrame(sample); return; }
      // One UI 9.0 spring spatial glide: 220ms on 90/120Hz, 255ms on 60Hz
      const ms = minDelta <= 12 ? "220ms" : "255ms";
      document.documentElement.style.setProperty("--da-fx-expand-ms", ms);
    }
    requestAnimationFrame(sample);
  }

  function firePageOpenSync(target) {
    if (REDUCED || !target || target.hidden || window.__daRouteAnimating || document.body.classList.contains('da-shell-active')) return;
    const now = Date.now();
    if (now - lastOpenAt < 220) return;
    lastOpenAt = now;

    // Microtask runs BEFORE first browser paint; will-change auto-releases on animationend (zero idle RAM)
    target.classList.remove("da-fx-page-enter");
    target.classList.add("da-fx-page-enter");
    target.addEventListener("animationend", function done() {
      target.classList.remove("da-fx-page-enter");
      target.removeEventListener("animationend", done);
    }, { once: true });
  }

  /* ---------- 4. Dynamic Status-Matched Hero Tone on Customer Overview ---------- */
  function syncCustomerHeroTone() {
    const coreBody = document.getElementById("coreBody");
    if (!coreBody || coreBody.dataset.ap2 !== "1") return;
    const hero = coreBody.querySelector(".cw29-hero, .ap2-hero, .r4c3-hero, .sw-hero");
    if (!hero) return;
    const ledger = document.getElementById("overviewLedger") || coreBody;
    const badges = Array.from(ledger.querySelectorAll(".r4c3-badge, .r547-project-summary .r4c3-badge"))
      .map(n => (n.textContent || "").trim().toLowerCase())
      .join(" ");
    let tone = "";
    if (/overdue|late/.test(badges)) tone = "overdue";
    else if (/partial|promise/.test(badges)) tone = "partial";
    else if (/hold|paused/.test(badges)) tone = "hold";
    else if (/all paid|paid/.test(badges)) tone = "paid";
    if (tone) hero.dataset.daHeroTone = tone;
    else delete hero.dataset.daHeroTone;
  }

  function initObservers() {
    let pairObs = null, pairQueued = false;
    const runEnhance = () => { pairQueued = false; enhanceDeadlineCard(); };
    const queueEnhance = () => { if (!pairQueued) { pairQueued = true; queueMicrotask(runEnhance); } };
    const watchPair = () => {
      queueEnhance();
      const pair = document.querySelector(".da1573-overview-pair");
      if (pair && !pair.dataset.daFxPair) {
        pair.dataset.daFxPair = "1";
        if (pairObs) pairObs.disconnect();
        pairObs = new MutationObserver(queueEnhance);
        pairObs.observe(pair, { childList: true });
      }
    };

    const dashBody = document.getElementById("dashboardBody");
    if (dashBody) {
      const dashObs = new MutationObserver(watchPair);
      dashObs.observe(dashBody, { childList: true });
    }
    watchPair();

    const prevHidden = new WeakMap();
    const secObs = new MutationObserver(records => {
      for (const r of records) {
        const sec = r.target;
        const wasHidden = prevHidden.get(sec);
        if (wasHidden && !sec.hidden) {
          firePageOpenSync(sec);
          if (sec.id === "dashboard") watchPair();
          if (sec.id === "core") syncCustomerHeroTone();
        }
        prevHidden.set(sec, sec.hidden);
      }
    });
    for (const id of ["dashboard", "core", "users", "change", "reset"]) {
      const sec = document.getElementById(id);
      if (!sec) continue;
      prevHidden.set(sec, sec.hidden);
      secObs.observe(sec, { attributes: true, attributeFilter: ["hidden"] });
    }

    const coreBody = document.getElementById("coreBody");
    const coreSec = document.getElementById("core");
    let lastCoreKey = "", coreSyncQueued = false;
    if (coreBody && coreSec) {
      const coreObs = new MutationObserver(() => {
        if (coreSec.hidden || coreSyncQueued) return;
        coreSyncQueued = true;
        requestAnimationFrame(() => {
          coreSyncQueued = false;
          if (coreSec.hidden) return;
          syncCustomerHeroTone();
          const h = coreBody.querySelector("h1, h2");
          const key = (coreBody.dataset.ap2 || "") + "|" + (h ? h.textContent.trim().slice(0, 40) : "");
          if (!key || key === "|" || key === lastCoreKey) return;
          lastCoreKey = key;
          firePageOpenSync(coreSec);
        });
      });
      coreObs.observe(coreBody, { childList: true });
    }
  }

  /* ---------- One UI Logical Grouping + Solid Colored Circular Icon Badges ---------- */
  function classifyMenuItem(text) {
    const t = (text || "").trim().toLowerCase();
    if (!t) return { group: 9, order: 99, tone: "slate" };
    if (t === "workspace") return { group: 0, order: 1, tone: "blue" };
    if (t.includes("audit")) return { group: 1, order: 10, tone: "amber" };
    if (t.includes("biometric")) return { group: 1, order: 11, tone: "green" };
    if (t.includes("theme")) return { group: 2, order: 20, tone: "violet" };
    if (t.includes("phase")) return { group: 2, order: 21, tone: "slate" };
    if (t.includes("sign out") || t.includes("logout")) return { group: 3, order: 90, tone: "red" };
    // Workspace modules grouped logically
    if (t === "dashboard" || t === "my services") return { group: 0, order: 1, tone: "green" };
    if (t === "team" || t === "customers" || t.includes("director")) return { group: 1, order: t === "team" ? 10 : t === "customers" ? 11 : 12, tone: "blue" };
    if (t.includes("payment analytics")) return { group: 2, order: 20, tone: "green" };
    if (t.includes("payment")) return { group: 2, order: 21, tone: "teal" };
    if (t.includes("monthly primary") || t === "primary project") return { group: 3, order: 30, tone: "violet" };
    if (t.includes("major project")) return { group: 3, order: 31, tone: "violet" };
    if (t.includes("continuity")) return { group: 3, order: 32, tone: "amber" };
    if (t.includes("meta ads")) return { group: 4, order: 40, tone: "orange" };
    if (t.includes("google ads")) return { group: 4, order: 41, tone: "orange" };
    if (t.includes("campaign management")) return { group: 4, order: 42, tone: "orange" };
    if (t.includes("performance report")) return { group: 5, order: 50, tone: "pink" };
    if (t.includes("report")) return { group: 5, order: 51, tone: "pink" };
    if (t.includes("lead")) return { group: 5, order: 52, tone: "teal" };
    if (t.includes("user management")) return { group: 6, order: 60, tone: "slate" };
    return { group: 6, order: 65, tone: "blue" };
  }

  function applyOneUiGrouping(container, ignoreId) {
    if (!container) return;
    const btns = Array.from(container.children).filter(
      el => el.tagName === "BUTTON" && !el.hidden && el.id !== ignoreId
    );
    const items = btns.map(btn => {
      const meta = classifyMenuItem(btn.textContent);
      btn.dataset.daTone = meta.tone;
      btn.style.order = String(meta.order);
      return { btn, ...meta };
    });
    const byGroup = new Map();
    items.sort((a, b) => a.order - b.order).forEach(it => {
      if (!byGroup.has(it.group)) byGroup.set(it.group, []);
      byGroup.get(it.group).push(it);
    });
    for (const list of byGroup.values()) {
      list.forEach((it, idx) => {
        if (list.length === 1) it.btn.dataset.daPos = "solo";
        else if (idx === 0) it.btn.dataset.daPos = "first";
        else if (idx === list.length - 1) it.btn.dataset.daPos = "last";
        else it.btn.dataset.daPos = "mid";
      });
    }
  }

  function refreshMenuProfile() {
    const titleEl = document.querySelector("#daGlassMenuHead .da-gm-title");
    const subEl = document.querySelector("#daGlassMenuHead .da-gm-sub");
    const avatarEl = document.querySelector("#daGlassMenuHead .da-gm-avatar");
    const welcome = document.getElementById("welcome");
    const role = document.getElementById("roleText");
    const rawName = welcome ? welcome.textContent.replace(/^welcome,\s*/i, "").trim() : "";
    const name = rawName || "Digital Adbird";
    if (titleEl) titleEl.textContent = name;
    if (subEl) subEl.textContent = (role && role.textContent.trim()) || "CRM Account & Security";
    if (avatarEl) {
      const parts = name.split(/\s+/).filter(Boolean);
      avatarEl.textContent = ((parts[0]?.[0] || "D") + (parts[1]?.[0] || parts[0]?.[1] || "A")).toUpperCase();
    }
  }

  function ensureWorkspaceGlassHead() {
    const wsMenu = document.getElementById("menu");
    if (!wsMenu || document.getElementById("daWorkspaceGlassHead")) return;

    const head = el("div");
    head.id = "daWorkspaceGlassHead";

    const copy = el("div");
    const title = el("h2", "da-gm-title");
    title.textContent = "Workspace";
    const sub = el("p", "da-gm-sub");
    sub.textContent = "All CRM modules & reports";
    copy.append(title, sub);

    const closeBtn = el("button");
    closeBtn.id = "daWorkspaceGlassClose";
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close workspace menu");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      const toggle = document.getElementById("menuToggle");
      if (toggle && document.body.classList.contains("mobile-menu-open")) {
        toggle.click();
      } else {
        document.body.classList.remove("mobile-menu-open");
      }
    });

    const search = el("input");
    search.id = "daWorkspaceSearch";
    search.type = "search";
    search.placeholder = "Find module…";
    search.setAttribute("aria-label", "Filter workspace modules");
    search.addEventListener("input", () => {
      const q = (search.value || "").trim().toLowerCase();
      Array.from(wsMenu.children).forEach((child) => {
        if (child.tagName !== "BUTTON" || child.id === "daWorkspaceGlassClose") return;
        const txt = (child.textContent || "").toLowerCase();
        child.classList.toggle("da-ws-filtered-out", !!q && !txt.includes(q));
      });
    });

    head.append(copy, closeBtn, search);
    wsMenu.insertBefore(head, wsMenu.firstChild);
  }

  function enhanceGlassMenu() {
    const controller = new AbortController();
    const observers = [];
    const menu = document.getElementById("dockAccountActions");
    if (menu && !document.getElementById("daGlassMenuHead")) {
      const head = el("div");
      head.id = "daGlassMenuHead";

      const copy = el("div");
      const title = el("h2", "da-gm-title");
      title.textContent = "Menu";
      const sub = el("p", "da-gm-sub");
      sub.textContent = "Digital Adbird CRM · Account & Security";
      copy.append(title, sub);

      const avatar = el("div", "da-gm-avatar");
      avatar.textContent = "DA";

      const closeBtn = el("button");
      closeBtn.id = "daGlassMenuClose";
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Close menu");
      closeBtn.textContent = "×";
      closeBtn.addEventListener("click", () => {
        const dockToggle = document.getElementById("dockAccount");
        if (dockToggle && dockToggle.getAttribute("aria-expanded") === "true") {
          dockToggle.click();
        } else {
          menu.hidden = true;
        }
      });

      head.append(copy, avatar, closeBtn);
      menu.insertBefore(head, menu.firstChild);

      const dockObs = new MutationObserver(() => {
        if (!menu.hidden) {
          refreshMenuProfile();
          applyOneUiGrouping(menu, "daGlassMenuClose");
        }
      });
      dockObs.observe(menu, { attributes: true, attributeFilter: ["hidden"], childList: true });
      observers.push(dockObs);
      applyOneUiGrouping(menu, "daGlassMenuClose");
    }

    ensureWorkspaceGlassHead();
    const wsMenuInit = document.getElementById("menu");
    if (wsMenuInit) applyOneUiGrouping(wsMenuInit, "daWorkspaceGlassClose");

    // Keep Workspace glass head pinned at top whenever crm.js re-renders #menu items
    const wsMenu = document.getElementById("menu");
    if (wsMenu && !wsMenu.dataset.daFxWsObs) {
      wsMenu.dataset.daFxWsObs = "1";
      let returnToWs = false;
      let wsReturnPos = null;
      let wsSavedScroll = 0;

      let wsQueued = false;
      const wsObs = new MutationObserver(() => {
        if (wsQueued) return;
        wsQueued = true;
        queueMicrotask(() => {
          wsQueued = false;
          const existing = document.getElementById("daWorkspaceGlassHead");
          if (!existing) { ensureWorkspaceGlassHead(); }
          else if (wsMenu.firstChild !== existing) wsMenu.insertBefore(existing, wsMenu.firstChild);
          applyOneUiGrouping(wsMenu, "daWorkspaceGlassClose");
        });
      });
      wsObs.observe(wsMenu, { childList: true });
      observers.push(wsObs);

      // Remember that the user navigated from the full-screen Workspace menu
      wsMenu.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        if (btn.id === "daWorkspaceGlassClose") {
          returnToWs = false;
          wsReturnPos = null;
          return;
        }
        if (!document.body.classList.contains("mobile-menu-open")) return;
        const label = (btn.textContent || "").trim().toLowerCase();
        if (label === "dashboard") {
          returnToWs = false;
          wsReturnPos = null;
          return;
        }
        returnToWs = true;
        wsReturnPos = (window.history.state && typeof window.history.state.position === "number")
          ? window.history.state.position
          : 0;
        wsSavedScroll = wsMenu.scrollTop || 0;
      }, { capture: true, signal: controller.signal });

      const maybeReopenWs = (nextPos) => {
        if (document.getElementById("v117ModuleChrome")) return;
        if (!returnToWs) return;
        if (nextPos !== null && wsReturnPos !== null && nextPos > wsReturnPos) return;
        returnToWs = false;
        wsReturnPos = null;
        if (document.body.classList.contains("mobile-menu-open")) return;
        const toggle = document.getElementById("menuToggle");
        if (toggle && !toggle.hidden) {
          setTimeout(() => {
            if (!controller.signal.aborted && !document.body.classList.contains("mobile-menu-open")) {
              toggle.click();
              requestAnimationFrame(() => { wsMenu.scrollTop = wsSavedScroll; });
            }
          }, 80);
        }
      };

      window.addEventListener("popstate", (ev) => {
        const pos = (ev.state && typeof ev.state.position === "number") ? ev.state.position : 0;
        maybeReopenWs(pos);
      }, { signal: controller.signal });
    }

    // The desktop enhancement must not leak into the original phone popup
    // when a device changes layout or the user signs out.
    return () => {
      controller.abort();
      observers.forEach(observer => observer.disconnect());
      document.getElementById("daGlassMenuHead")?.remove();
      document.getElementById("daWorkspaceGlassHead")?.remove();
      if (wsMenu) delete wsMenu.dataset.daFxWsObs;
      for (const container of [menu, wsMenu]) {
        if (!container) continue;
        for (const btn of container.querySelectorAll(":scope > button")) {
          if (btn.hasAttribute("data-da-tone") || btn.hasAttribute("data-da-pos")) {
            delete btn.dataset.daTone;
            delete btn.dataset.daPos;
            btn.style.removeProperty("order");
          }
          btn.classList.remove("da-ws-filtered-out");
        }
      }
    };
  }

  function syncDesktopGlassMenu() {
    let dispose = null;
    const sync = () => {
      const desktop = document.body.classList.contains("r539-desktop");
      if (desktop && !dispose) dispose = enhanceGlassMenu();
      else if (!desktop && dispose) { dispose(); dispose = null; }
    };
    // crm.js is the single authority for desktop vs mobile device eligibility.
    new MutationObserver(sync).observe(document.body, {
      attributes: true, attributeFilter: ["class"]
    });
    sync();
  }

  function init() {
    ensureBurst();
    bindMessageObserver();
    enhanceDeadlineCard();
    syncDesktopGlassMenu();
    tuneRefreshRate();
    initObservers();
    setInterval(tickClock, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
