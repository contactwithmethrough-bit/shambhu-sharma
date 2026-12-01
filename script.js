document.addEventListener("DOMContentLoaded", () => {
  const isMobile = window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches;
  const transitionCurtain = document.getElementById("pageTransition");

  // 0. Smooth Page Entrance (normal load & browser back/forward cache)
  function revealPage() {
    requestAnimationFrame(() => {
      document.body.classList.add("page-ready");
      if (transitionCurtain) {
        transitionCurtain.classList.remove("entering");
        transitionCurtain.classList.add("hidden");
      }
    });
  }
  revealPage();
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) revealPage();
  });

  // Smooth Page-to-Page Exit Transition
  document.querySelectorAll('a[href$=".html"]').forEach(link => {
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = link.getAttribute("href");
      const currentFile = window.location.pathname.split("/").pop() || "index.html";
      if (!href || href === currentFile) return;
      e.preventDefault();
      if (transitionCurtain) {
        transitionCurtain.classList.remove("hidden");
        transitionCurtain.classList.add("entering");
      }
      document.body.classList.remove("page-ready");
      setTimeout(() => {
        window.location.href = href;
      }, isMobile ? 220 : 320);
    });
  });

  // 1. Scroll Progress Bar, Header State & Timeline Beam
  const progressBar = document.getElementById("scrollProgress");
  const header = document.querySelector(".top-header");
  const orbs = document.querySelectorAll(".blur-orb");
  const timeline = document.querySelector(".timeline");
  const timelineFill = document.querySelector(".timeline-fill");

  if (isMobile) {
    // Lightweight single-pass rAF on mobile (never fights native touch momentum)
    let mobileTick = false;
    function updateMobileScroll() {
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar && docHeight > 0) {
        const p = Math.max(0, Math.min(1, scrollY / docHeight));
        progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      if (header) {
        header.classList.toggle("scrolled", scrollY > 18);
      }
      if (timeline && timelineFill) {
        const rect = timeline.getBoundingClientRect();
        const vh = window.innerHeight;
        const tp = Math.max(0, Math.min(1, (vh * 0.65 - rect.top) / rect.height));
        timelineFill.style.transform = `scaleY(${tp.toFixed(4)})`;
      }
      mobileTick = false;
    }
    window.addEventListener("scroll", () => {
      if (!mobileTick) {
        mobileTick = true;
        requestAnimationFrame(updateMobileScroll);
      }
    }, { passive: true });
    updateMobileScroll();
  } else {
    // Desktop inertial lerp smoothing
    let targetScroll = window.scrollY;
    let currentScroll = window.scrollY;
    let targetProgress = 0;
    let currentProgress = 0;
    let targetTimeline = 0;
    let currentTimeline = 0;
    let rafId = null;

    function computeScrollTargets() {
      targetScroll = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      targetProgress = docHeight > 0 ? Math.max(0, Math.min(1, targetScroll / docHeight)) : 0;
      if (header) header.classList.toggle("scrolled", targetScroll > 18);
      if (timeline) {
        const rect = timeline.getBoundingClientRect();
        const vh = window.innerHeight;
        targetTimeline = Math.max(0, Math.min(1, (vh * 0.65 - rect.top) / rect.height));
      }
      if (!rafId) rafId = requestAnimationFrame(smoothScrollLoop);
    }

    function smoothScrollLoop() {
      const ease = 0.12;
      currentScroll += (targetScroll - currentScroll) * ease;
      currentProgress += (targetProgress - currentProgress) * ease;
      currentTimeline += (targetTimeline - currentTimeline) * ease;

      if (progressBar) progressBar.style.transform = `scaleX(${currentProgress.toFixed(4)})`;
      orbs.forEach((orb, i) => {
        orb.style.setProperty("--py", `${(currentScroll * (i + 1) * 0.045).toFixed(2)}px`);
      });
      if (timelineFill) timelineFill.style.transform = `scaleY(${currentTimeline.toFixed(4)})`;

      const stillMoving =
        Math.abs(targetScroll - currentScroll) > 0.15 ||
        Math.abs(targetProgress - currentProgress) > 0.0005 ||
        Math.abs(targetTimeline - currentTimeline) > 0.0005;

      rafId = stillMoving ? requestAnimationFrame(smoothScrollLoop) : null;
    }

    window.addEventListener("scroll", computeScrollTargets, { passive: true });
    window.addEventListener("resize", computeScrollTargets, { passive: true });
    computeScrollTargets();
  }

  // 2. Scroll Reveal Observer
  const revealEls = document.querySelectorAll(".reveal, .reveal-left, .reveal-right, .reveal-scale, .timeline-item");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          entry.target.querySelectorAll("[data-count]").forEach(startCounter);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -15px 0px" });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add("in-view"));
    document.querySelectorAll("[data-count]").forEach(startCounter);
  }

  function startCounter(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = "1";
    const target = parseInt(el.getAttribute("data-count"), 10);
    const suffix = el.getAttribute("data-suffix") || "";
    const duration = 1100;
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.floor(eased * target) + suffix;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target + suffix;
    }
    requestAnimationFrame(step);
  }

  // 3. Cursor Spotlight on Glass Cards (Desktop Only)
  if (!isMobile && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll(".glass-card").forEach(card => {
      let mx = 0, my = 0, pending = false;
      card.addEventListener("mousemove", (e) => {
        const rect = card.getBoundingClientRect();
        mx = e.clientX - rect.left;
        my = e.clientY - rect.top;
        if (!pending) {
          pending = true;
          requestAnimationFrame(() => {
            card.style.setProperty("--mouse-x", mx + "px");
            card.style.setProperty("--mouse-y", my + "px");
            pending = false;
          });
        }
      }, { passive: true });
    });
  }

  // 4. Ambient Particle Canvas (Desktop Only — disabled on mobile for 120fps touch scrolling)
  const canvas = document.getElementById("bg-canvas");
  if (canvas && !isMobile && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const ctx = canvas.getContext("2d");
    let w, h, dots = [];
    const count = 34;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    for (let i = 0; i < count; i++) {
      dots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.6
      });
    }

    function draw() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < dots.length; i++) {
          const p = dots[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > w) p.vx *= -1;
          if (p.y < 0 || p.y > h) p.vy *= -1;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
          ctx.fill();

          for (let j = i + 1; j < dots.length; j++) {
            const p2 = dots[j];
            const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
            if (dist < 125) {
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - dist / 125) * 0.12})`;
              ctx.lineWidth = 0.7;
              ctx.stroke();
            }
          }
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // 5. Typing Animation (Home Page)
  const typingTarget = document.getElementById("typing-role");
  if (typingTarget) {
    const roles = [
      "Agency Operations Manager",
      "Training & Operations Manager",
      "Meta Ads & Apps Script Systems"
    ];
    let rIdx = 0, cIdx = 0, del = false;
    function typeLoop() {
      const str = roles[rIdx];
      if (!del) {
        typingTarget.textContent = str.slice(0, ++cIdx);
        if (cIdx === str.length) { del = true; setTimeout(typeLoop, 1850); return; }
        setTimeout(typeLoop, 58);
      } else {
        typingTarget.textContent = str.slice(0, --cIdx);
        if (cIdx === 0) { del = false; rIdx = (rIdx + 1) % roles.length; setTimeout(typeLoop, 320); return; }
        setTimeout(typeLoop, 30);
      }
    }
    typeLoop();
  }

  // 6. Category Tabs (Work Page)
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const grp = btn.getAttribute("data-group");
      const tgt = btn.getAttribute("data-target");
      document.querySelectorAll(`.tab-btn[data-group="${grp}"]`).forEach(b => b.classList.remove("active"));
      document.querySelectorAll(`.tab-panel[data-group="${grp}"]`).forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      const panel = document.getElementById(tgt);
      if (panel) panel.classList.add("active");
    });
  });

  // 7. Interactive Apps Script Sync Demo
  const statusSelect = document.getElementById("demoStatusSelect");
  const managerStatus = document.getElementById("managerStatusBadge");
  const managerTimestamp = document.getElementById("managerTimestamp");
  const syncLog = document.getElementById("syncLog");
  if (statusSelect && managerStatus && managerTimestamp) {
    statusSelect.addEventListener("change", () => {
      const val = statusSelect.value;
      managerStatus.textContent = val;
      const now = new Date();
      const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      const ts = `${String(now.getDate()).padStart(2,"0")}-${months[now.getMonth()]} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;
      managerTimestamp.textContent = ts;
      managerTimestamp.classList.remove("ts-flash");
      void managerTimestamp.offsetWidth;
      managerTimestamp.classList.add("ts-flash");
      if (syncLog) {
        const entry = document.createElement("div");
        entry.innerHTML = `<span style="color:#22d3ee">[${ts}]</span> onEdit() synced Client_204 → <span style="color:#34d399">${val}</span>`;
        syncLog.prepend(entry);
      }
      showToast(`Synced to Manager Sheet: "${val}"`);
    });
  }

  // 8. Auto-save Editable Fields
  document.querySelectorAll(".editable-box[data-key]").forEach(box => {
    const key = "shambhu_v4_" + box.getAttribute("data-key");
    const saved = localStorage.getItem(key);
    if (saved) box.textContent = saved;
    box.addEventListener("blur", () => {
      localStorage.setItem(key, box.textContent.trim());
      showToast("Saved in browser");
    });
  });

  // 9. Quick Contact Form
  const contactForm = document.getElementById("quickContactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("cfName").value.trim();
      const role = document.getElementById("cfRole").value.trim();
      const msg = document.getElementById("cfMsg").value.trim();
      const subject = encodeURIComponent(`Portfolio Enquiry from ${name} (${role || "Opportunity"})`);
      const body = encodeURIComponent(`Hi Shambhu,\n\n${msg}\n\nRegards,\n${name}`);
      window.location.href = `mailto:shambhu.sv1999@gmail.com?subject=${subject}&body=${body}`;
      showToast("Opening your email app...");
    });
  }
});

function showToast(message) {
  let toast = document.getElementById("globalToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "globalToast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
}
