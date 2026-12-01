document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches;
  const curtain = document.getElementById("pageTransition");

  function showPage() {
    requestAnimationFrame(() => {
      document.body.classList.add("page-ready");
      if (curtain) {
        curtain.classList.remove("entering");
        curtain.classList.add("hidden");
      }
    });
  }
  showPage();
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) showPage();
  });

  document.querySelectorAll('a[href$=".html"]').forEach(link => {
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduceMotion) return;
      const href = link.getAttribute("href");
      const current = window.location.pathname.split("/").pop() || "index.html";
      if (!href || href === current) return;
      e.preventDefault();
      if (curtain) {
        curtain.classList.remove("hidden");
        curtain.classList.add("entering");
      }
      document.body.classList.remove("page-ready");
      setTimeout(() => { window.location.href = href; }, isMobile ? 180 : 240);
    });
  });

  // Scroll Progress & Timeline Fill (Cached layout metrics, zero reflow on scroll)
  const header = document.querySelector(".top-header");
  const timeline = document.querySelector(".timeline");
  const timelineFill = document.querySelector(".timeline-fill");

  let vh = window.innerHeight;
  let tlTop = 0;
  let tlHeight = 1;
  let scrollTick = false;
  let lastHeaderState = null;
  let lastProgress = -1;
  let scrollEndTimer;
  let scrolling = false;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  function cacheMetrics() {
    vh = window.innerHeight;
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      tlTop = r.top + window.scrollY;
      tlHeight = Math.max(1, r.height);
    }
    requestScrollFrame();
  }
  function onScrollFrame() {
    const y = window.scrollY;
    const headerState = y > 16;
    if (header && headerState !== lastHeaderState) {
      header.classList.toggle("scrolled", headerState);
      lastHeaderState = headerState;
    }
    if (timeline && timelineFill) {
      const tp = Math.round(Math.max(0, Math.min(1, (y + vh * 0.65 - tlTop) / tlHeight)) * 1000) / 1000;
      if (tp !== lastProgress) {
        timelineFill.style.transform = `scaleY(${tp})`;
        lastProgress = tp;
      }
    }
    scrollTick = false;
  }
  function requestScrollFrame() {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(onScrollFrame);
    }
  }
  function finishScrolling() {
    scrolling = false;
    document.body.classList.remove("is-scrolling");
  }
  window.addEventListener("scroll", () => {
    if (finePointer.matches && !reduceMotion) {
      if (!scrolling) {
        scrolling = true;
        document.body.classList.add("is-scrolling");
      }
      clearTimeout(scrollEndTimer);
      scrollEndTimer = setTimeout(finishScrolling, 150);
    }
    requestScrollFrame();
  }, { passive: true });
  window.addEventListener("resize", cacheMetrics, { passive: true });
  window.addEventListener("load", cacheMetrics, { passive: true });
  if (document.fonts) document.fonts.ready.then(cacheMetrics);
  cacheMetrics();

  // Leave decorative marquee animation running only while it is visible.
  const marquees = document.querySelectorAll(".master-live-marquee,.progress-live-marquee,.mobile-live-ticker");
  if ("IntersectionObserver" in window) {
    const motionObserver = new IntersectionObserver(entries => {
      entries.forEach(({target, isIntersecting}) => target.classList.toggle("motion-offscreen", !isIntersecting));
    }, { rootMargin: "100px 0px" });
    marquees.forEach(el => motionObserver.observe(el));
  }
  function updateVisibility() {
    document.body.classList.toggle("motion-hidden", document.hidden);
    if (document.hidden) { clearTimeout(scrollEndTimer); finishScrolling(); }
  }
  document.addEventListener("visibilitychange", updateVisibility);
  updateVisibility();

  // Scroll Reveal Observer (Pre-triggers 140px before viewport so content never feels like it's loading late)
  const reveals = document.querySelectorAll(".reveal, .timeline-item");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          el.classList.add("in-view");
          el.querySelectorAll("[data-count]").forEach(animateCount);
          io.unobserve(el);
        }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px 140px 0px" });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add("in-view"));
    document.querySelectorAll("[data-count]").forEach(animateCount);
  }

  function animateCount(el) {
    if (el.dataset.done || reduceMotion) return;
    el.dataset.done = "1";
    const target = parseInt(el.getAttribute("data-count"), 10);
    const suffix = el.getAttribute("data-suffix") || "";
    const dur = 950;
    const t0 = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const value = (p < 1 ? Math.floor(ease * target) : target) + suffix;
      if (el.textContent !== value) el.textContent = value;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Typing Role Line (Home)
  const typingEl = document.getElementById("typing-role");
  if (typingEl && !reduceMotion) {
    const phrases = [
      "Agency Operations Manager",
      "Training & Operations Manager",
      "Business Operations & Process Automation"
    ];
    let pIdx = 0, cIdx = 0, erasing = false;
    let typingVisible = true;
    let typingTimer = null;
    function scheduleTyping(delay) {
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => { typingTimer = null; typeStep(); }, delay);
    }
    function updateTyping() {
      if (document.hidden || !typingVisible) {
        clearTimeout(typingTimer);
        typingTimer = null;
      } else if (typingTimer === null) scheduleTyping(55);
    }
    if ("IntersectionObserver" in window) {
      const typingObserver = new IntersectionObserver(([entry]) => {
        typingVisible = entry.isIntersecting;
        updateTyping();
      }, { rootMargin: "100px 0px" });
      typingObserver.observe(typingEl);
    }
    document.addEventListener("visibilitychange", updateTyping);
    function typeStep() {
      if (document.hidden || !typingVisible) return;
      const word = phrases[pIdx];
      if (!erasing) {
        typingEl.textContent = word.slice(0, ++cIdx);
        if (cIdx === word.length) {
          erasing = true;
          scheduleTyping(1900);
          return;
        }
        scheduleTyping(55);
      } else {
        typingEl.textContent = word.slice(0, --cIdx);
        if (cIdx === 0) {
          erasing = false;
          pIdx = (pIdx + 1) % phrases.length;
          scheduleTyping(300);
          return;
        }
        scheduleTyping(28);
      }
    }
    typeStep();
  }

  // Tabs (Work Page) + Live Auto-Shift Cycle (Tracker Systems -> Client Journey -> Meta Ads & Coaching)
  const workTabs = Array.from(document.querySelectorAll('.tab-btn[data-group="work"]'));
  const workCycleBtn = document.getElementById("workAutoCycleBtn");
  const workCycleLabel = document.getElementById("workAutoCycleLabel");
  let workAutoEnabled = false;
  let workCycleTimer = null;
  let workResumeTimer = null;

  function activateWorkTab(btn) {
    if (!btn) return;
    const group = btn.getAttribute("data-group");
    const target = btn.getAttribute("data-target");
    document.querySelectorAll(`.tab-btn[data-group="${group}"]`).forEach(b => b.classList.remove("active"));
    document.querySelectorAll(`.tab-panel[data-group="${group}"]`).forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    workTabs.forEach(tab => tab.setAttribute("aria-selected", String(tab === btn)));
    const panel = document.getElementById(target);
    if (panel) panel.classList.add("active");
    requestAnimationFrame(cacheMetrics);
  }

  function updateCyclePillUI() {
    if (!workCycleBtn || !workCycleLabel) return;
    workCycleBtn.setAttribute("aria-pressed", String(workAutoEnabled));
    workCycleBtn.classList.toggle("is-paused", !workAutoEnabled);
    workCycleLabel.textContent = workAutoEnabled ? "Live Auto-Shift: ON" : "Live Auto-Shift: PAUSED";
  }

  function stopWorkCycle() {
    clearInterval(workCycleTimer);
    workCycleTimer = null;
  }

  function startWorkCycle() {
    stopWorkCycle();
    if (!workAutoEnabled || workTabs.length < 2) return;
    workCycleTimer = setInterval(() => {
      const curIdx = Math.max(0, workTabs.findIndex(b => b.classList.contains("active")));
      const nextIdx = (curIdx + 1) % workTabs.length;
      activateWorkTab(workTabs[nextIdx]);
    }, 18000);
  }

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      activateWorkTab(btn);
      if (btn.getAttribute("data-group") === "work" && workAutoEnabled) {
        workAutoEnabled = false;
        stopWorkCycle();
        clearTimeout(workResumeTimer);
        updateCyclePillUI();
        toast("Auto-shift paused — manual tab selected");
      }
    });
  });

  if (workCycleBtn && workTabs.length > 0) {
    updateCyclePillUI();
    startWorkCycle();

    workCycleBtn.addEventListener("click", () => {
      workAutoEnabled = !workAutoEnabled;
      clearTimeout(workResumeTimer);
      updateCyclePillUI();
      if (workAutoEnabled) {
        const curIdx = Math.max(0, workTabs.findIndex(b => b.classList.contains("active")));
        activateWorkTab(workTabs[(curIdx + 1) % workTabs.length]);
        startWorkCycle();
        toast("Live tab auto-shift enabled");
      } else {
        stopWorkCycle();
        toast("Live tab auto-shift paused");
      }
    });
  }

  // Master Sheet Developer & Work Progress Sync Demo
  const devSel = document.getElementById("demoDevSelect");
  const progSel = document.getElementById("demoStatusSelect");
  const mgrDev = document.getElementById("managerDevBadge");
  const mgrProg = document.getElementById("managerStatusBadge");
  const mgrTs = document.getElementById("managerTimestamp");
  const logBox = document.getElementById("syncLog");

  function syncTracker(label) {
    const dev = devSel ? devSel.value : "Developer A";
    const prog = progSel ? progSel.value : "In Progress";
    if (mgrDev) mgrDev.textContent = dev;
    if (mgrProg) mgrProg.textContent = prog;

    const now = new Date();
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const ts = `${String(now.getDate()).padStart(2,"0")}-${months[now.getMonth()]} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;
    if (mgrTs) {
      mgrTs.textContent = ts;
      mgrTs.classList.remove("ts-flash");
      void mgrTs.offsetWidth;
      mgrTs.classList.add("ts-flash");
    }
    document.querySelectorAll('[data-master-sync="dev"]').forEach(el => { el.textContent = dev; });
    document.querySelectorAll('[data-master-sync="prog"]').forEach(el => { el.textContent = prog; });
    document.querySelectorAll('[data-master-sync="ts"]').forEach(el => { el.textContent = ts; });
    if (logBox) {
      const row = document.createElement("div");
      row.innerHTML = `<span style="color:#ffc107">[${ts}]</span> ${label} updated · Client_204 → <span style="color:#f8fafc">${dev}</span> · <span style="color:#34d399">${prog}</span>`;
      logBox.prepend(row);
    }
    toast(`Master Sheet synced: ${dev} · ${prog}`);
  }

  // Keep the simulation stable while the visitor interacts with it.
  [devSel, progSel].filter(Boolean).forEach(el => el.addEventListener("focus", () => {
    if (workAutoEnabled) { workAutoEnabled = false; stopWorkCycle(); updateCyclePillUI(); }
  }));
  if (devSel) devSel.addEventListener("change", () => syncTracker("Developer"));
  if (progSel) progSel.addEventListener("change", () => syncTracker("Work Progress"));

  // Contact Form
  const form = document.getElementById("quickContactForm");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("cfName").value.trim();
      const role = document.getElementById("cfRole").value.trim();
      const msg = document.getElementById("cfMsg").value.trim();
      const subj = encodeURIComponent(`Portfolio Enquiry from ${name} (${role || "Opportunity"})`);
      const body = encodeURIComponent(`Hi Shambhu,

${msg}

Regards,
${name}`);
      window.location.href = `mailto:shambhu.sv1999@gmail.com?subject=${subj}&body=${body}`;
      toast("Opening your email app...");
    });
  }

  // Glossy Light Ripple on Tap / Click (Desktop & Mobile)
  if (!reduceMotion) {
    document.querySelectorAll(".btn-primary, .btn-secondary, .btn-call, .btn-talk, .tab-btn, .nav-card").forEach(el => {
      el.addEventListener("pointerdown", (e) => {
        const rect = el.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 0.65;
        const rip = document.createElement("span");
        rip.className = "gloss-ripple";
        rip.style.width = `${size}px`;
        rip.style.height = `${size}px`;
        rip.style.left = `${e.clientX - rect.left}px`;
        rip.style.top = `${e.clientY - rect.top}px`;
        el.appendChild(rip);
        setTimeout(() => rip.remove(), 650);
      }, { passive: true });
    });
  }

  // Manual Scroll + Auto-Run Support on Mobile Live Box Tickers
  document.querySelectorAll(".mobile-live-ticker").forEach(ticker => {
    let resumeTimer = null;
    let isTouching = false;

    function pauseForManual() {
      ticker.classList.add("is-manual-paused");
      clearTimeout(resumeTimer);
    }

    function scheduleResume(delay = 1400) {
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        if (!isTouching && !ticker.contains(document.activeElement)) {
          ticker.classList.remove("is-manual-paused");
        }
      }, delay);
    }

    ticker.addEventListener("touchstart", () => {
      isTouching = true;
      pauseForManual();
    }, { passive: true });

    ticker.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") {
        isTouching = true;
        pauseForManual();
      }
    }, { passive: true });

    ticker.addEventListener("scroll", () => {
      // Keep seamless infinite loop when user manually swipes near edges
      const half = ticker.scrollWidth / 2;
      if (half > 0) {
        if (ticker.scrollLeft >= half) {
          ticker.scrollLeft -= half;
        } else if (ticker.scrollLeft <= 1 && isTouching) {
          ticker.scrollLeft += half - 2;
        }
      }
      if (isTouching) {
        pauseForManual();
        scheduleResume(1600);
      }
    }, { passive: true });

    const endTouch = () => {
      isTouching = false;
      scheduleResume(1200);
    };

    ticker.addEventListener("touchend", endTouch, { passive: true });
    ticker.addEventListener("touchcancel", endTouch, { passive: true });
    ticker.addEventListener("pointerup", (e) => {
      if (e.pointerType === "touch") endTouch();
    }, { passive: true });

    ticker.addEventListener("focusin", pauseForManual);
    ticker.addEventListener("focusout", () => scheduleResume(1200));
  });

});


function toast(msg) {
  let el = document.getElementById("toastBox");
  if (!el) {
    el = document.createElement("div");
    el.id = "toastBox";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastT);
  window.__toastT = setTimeout(() => el.classList.remove("show"), 2200);
}
