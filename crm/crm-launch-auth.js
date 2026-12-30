/* Digital Adbird CRM — Launch Splash (Zoom-Through) + Mecha AI Visor & Fingerprint WebAuthn
   CSP-safe external script. Zero auth bypass; real WebAuthn cryptographic verification via /api/crm.
   - Login screen offers Password + Face ID + Fingerprint options.
   - Account Menu (More ...) offers Biometric Setup to register/manage Face ID & Fingerprint. */
(function () {
  "use strict";

  if (window.__daLaunchAuthLoaded) return;
  window.__daLaunchAuthLoaded = true;

  const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function faceIconSvg() {
    const s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    s.append(
      svgEl("path", { d: "M4 8V6a2 2 0 0 1 2-2h2" }),
      svgEl("path", { d: "M16 4h2a2 2 0 0 1 2 2v2" }),
      svgEl("path", { d: "M20 16v2a2 2 0 0 1-2 2h-2" }),
      svgEl("path", { d: "M8 20H6a2 2 0 0 1-2-2v-2" }),
      svgEl("path", { d: "M9 10v1" }),
      svgEl("path", { d: "M15 10v1" }),
      svgEl("path", { d: "M12 10v3.5h-1" }),
      svgEl("path", { d: "M9 16.2a4 4 0 0 0 6 0" })
    );
    return s;
  }
  function fpIconSvg() {
    const s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    s.append(
      svgEl("path", { d: "M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" }),
      svgEl("path", { d: "M14 13.12c0 2.38 0 6.38-1 8.88" }),
      svgEl("path", { d: "M17.29 21.02c.12-.6.43-2.3.5-3.02" }),
      svgEl("path", { d: "M2 12a10 10 0 0 1 18-6" }),
      svgEl("path", { d: "M2 16h.01" }),
      svgEl("path", { d: "M21.8 16c.2-2 .131-5.354 0-6" }),
      svgEl("path", { d: "M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" }),
      svgEl("path", { d: "M8.65 22c.21-.66.45-1.32.57-2" }),
      svgEl("path", { d: "M9 6.8a6 6 0 0 1 9 5.2v2" })
    );
    return s;
  }

  /* ================= BASE64URL & API HELPERS ================= */
  function bufToB64u(buf) {
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function b64uToBuf(str) {
    const pad = str.length % 4 ? "=".repeat(4 - (str.length % 4)) : "";
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  async function crmPost(body) {
    const res = await fetch("/api/crm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(body)
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data.error || "Request failed");
      err.status = res.status;
      throw err;
    }
    return data;
  }
  function defaultDeviceLabel(kind) {
    const ua = navigator.userAgent || "";
    const os = /iPhone/i.test(ua) ? "iPhone"
      : /iPad/i.test(ua) ? "iPad"
      : /Android/i.test(ua) ? "Android"
      : /Windows/i.test(ua) ? "Windows PC"
      : /Macintosh|Mac OS/i.test(ua) ? "Mac"
      : "This Device";
    const typeLabel = kind === "face" ? "Face ID" : kind === "fingerprint" ? "Fingerprint" : "Passkey";
    return os + " · " + typeLabel;
  }
  function nativeBioPlugin() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.DABiometric ? window.Capacitor.Plugins.DABiometric : null;
  }
  function webAuthnSupported() {
    return !!(nativeBioPlugin() || (window.isSecureContext && window.PublicKeyCredential && navigator.credentials && typeof navigator.credentials.get === "function"));
  }
  function friendlyBioError(err, action) {
    if (!err) return "Biometric " + action + " failed.";
    if (err.name === "NotAllowedError" || err.name === "AbortError") {
      return "Biometric " + action + " cancelled or not recognized. You can use password login.";
    }
    if (err.name === "InvalidStateError") {
      return "This biometric is already registered on this device.";
    }
    if (err.name === "NotSupportedError" || err.name === "SecurityError") {
      return "Biometric authentication is not supported in this app/browser view. Try Chrome, Safari, or installed PWA.";
    }
    return err.message || "Biometric " + action + " failed.";
  }

  /* ================= 1. C · ZOOM-THROUGH APP OPENING SPLASH ================= */
  let splash = null;
  let splashDismissed = false;
  let splashMinElapsed = false;

  function buildLogoSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" });
    svg.appendChild(svgEl("path", { fill: "#ffffff", d: "M0 0H22C36.4 0 48 10.5 48 24S36.4 48 22 48H0Z" }));
    svg.appendChild(svgEl("path", {
      fill: "#d946ef", "fill-rule": "evenodd",
      d: "M12 12H23C32 12 36 17 36 25V36H29V29H19V36H12ZM19 19V23H29C28.7 20.5 27 19 23 19Z"
    }));
    return svg;
  }

  function daBuildNetwork(prefix){
   const svg=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;};
   const art=svg('svg',{class:'da-network',viewBox:'0 0 600 450','aria-hidden':'true',focusable:'false'});
   const defs=svg('defs',{}), glow=svg('radialGradient',{id:prefix+'Glow'});
   glow.append(svg('stop',{offset:'0%','stop-color':'#60dfff','stop-opacity':'.62'}),svg('stop',{offset:'100%','stop-color':'#3188ff','stop-opacity':'0'}));
   defs.append(glow);art.append(defs);
   const points=[[55,285],[155,115],[274,228],[376,65],[513,150],[452,319],[246,385],[94,370],[561,348],[315,128],[187,279],[394,208]];
   const links=svg('g',{class:'da-net-links'});
   for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const [x,y]=points[i],[u,v]=points[j];
    if(Math.hypot(x-u,y-v)>=195)continue;
    const start=x<u?points[i]:points[j],end=x<u?points[j]:points[i];
    links.append(svg('path',{d:'M'+start.join(' ')+' L'+end.join(' '),pathLength:'1',fill:'none',stroke:'#86cdff','stroke-opacity':'.48','stroke-width':'2.8','stroke-linecap':'round'}));
   }
   art.append(links);
   const nodes=svg('g',{class:'da-net-nodes'});
   points.forEach(([x,y],i)=>{
    const group=svg('g',{class:'da-net-node',style:'--node-delay:'+ (i%5)*35 +'ms'});
    if(i===2)for(const r of [34,56,79])group.append(svg('circle',{class:'da-net-ring',cx:x,cy:y,r,fill:'none',stroke:'#88dcff','stroke-opacity':'.42','stroke-width':'2'}));
    group.append(svg('circle',{cx:x,cy:y,r:i===2?46:32,fill:'url(#'+prefix+'Glow)'}),svg('circle',{cx:x,cy:y,r:i===2?15:6,fill:'#b1dfff'}),svg('circle',{cx:x,cy:y,r:i===2?9.3:3.72,fill:'#fff'}));
    nodes.append(group);
   });
   art.append(nodes);
   return art;
  }

  function startFlight(layer) {
    const sky = el("div","flight-sky");
    const brand = el("div","flight-name");
    const name = el("span","","Digital");
    name.append(el("span","flight-ad","Ad"),document.createTextNode("Bird"));
    brand.append(buildLogoSvg(),name);
    const chart=el('div','flight-chart');
    chart.append(daBuildNetwork('daLaunchNet'));
    layer.append(sky,chart,brand);
    const mark=brand.children[0];
    if(mark.animate && layer.clientWidth){
      const b=mark.getBoundingClientRect();
      const dx=layer.clientWidth/2-b.left-b.width/2,dy=layer.clientHeight/2-b.top-b.height/2;
      mark.animate([{transform:"translate("+dx+"px,"+dy+"px) scale("+(96/Math.max(1,b.width))+")"},{transform:"none"}],{duration:440,easing:"cubic-bezier(.3,0,.2,1)"});
    }
    name.animate([{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{delay:240,duration:280,fill:"backwards"});
  }

  function finishFlight(layer) {
    const clear=()=>{layer.remove();if(splash===layer)splash=null;};
    setTimeout(clear,680);
    const chart=layer.querySelector(".flight-chart");
    const brand=layer.querySelector(".flight-name");
    const hero=document.querySelector(".da-shell-home #daShellHeader");
    const target=hero?.querySelector("#daShellGrowth:not([hidden]) .da-network");
    const logo=hero?.querySelector(".r-brand");
    if(!target?.getBoundingClientRect().width || !logo?.getBoundingClientRect().width ||
       document.querySelector("#login:not([hidden]),#sessionRetry:not([hidden])") || document.hidden){
      layer.animate([{opacity:1},{opacity:0}],180).onfinish=clear;
      return;
    }
    target.closest("#daShellGrowth").classList.remove("da-growth-enter");
    layer.classList.add("da-flight-landing");
    const timing={duration:520,easing:"cubic-bezier(.65,0,.18,1)",fill:"forwards"};
    function move(from,to,scale){
      const a=from.getBoundingClientRect(), b=to.getBoundingClientRect();
      const x=b.left+b.width/2-a.left-a.width/2, y=b.top+b.height/2-a.top-a.height/2;
      from.animate([{transform:"none"},{transform:"translate("+x+"px,"+y+"px) scale("+scale+")"}],timing);
    }
    const b=target.getBoundingClientRect(), a=chart.getBoundingClientRect();
    move(chart,target,Math.min(b.width/600,b.height/450)/Math.min(a.width/600,a.height/450));
    move(brand,logo,logo.getBoundingClientRect().width/brand.getBoundingClientRect().width);
    const cut=Math.max(0,layer.clientHeight-hero.getBoundingClientRect().bottom);
    layer.querySelector(".flight-sky").animate([{clipPath:"inset(0px round 0px)"},{clipPath:"inset(0px 0px "+cut+"px 0px round 0px 0px 24px 24px)"}],timing);
    layer.querySelector(".flight-sky").animate([{opacity:1,offset:0},{opacity:1,offset:.8},{opacity:0}],{duration:520,fill:"forwards"}).onfinish=clear;
  }

  function createSplash() {
    if (REDUCED || splash || document.hidden || (navigator.deviceMemory && navigator.deviceMemory<=2)) return;
    if (window.innerWidth <= 768) {
      if(!Element.prototype.animate || !CSS.supports("translate","-50% -50%")) return;
      splash=el("div");
      splash.id="daFlightIntro";
      splash.setAttribute("aria-hidden","true");
      document.body.appendChild(splash);
      try { startFlight(splash); }
      catch { splash.remove(); splash=null; }
      return;
    }
    splash = el("div");
    splash.id = "daLaunchSplash";
    splash.setAttribute("aria-hidden", "true");

    const stage = el("div", "da-splash-stage");
    const tile = el("div", "da-splash-tile");
    tile.append(el("span", "da-splash-ring"), buildLogoSvg());

    const wordWrap = el("div", "da-splash-word");
    wordWrap.append(document.createTextNode("DIGITAL "), el("span", "", "AD"), document.createTextNode(" BIRD"));
    wordWrap.appendChild(el("div", "da-splash-sub", "Opening workspace…"));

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
    if(splash.id==="daFlightIntro"){finishFlight(splash);return;}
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
      const dash = document.getElementById("dashboard");
      if (!dash || dash.hidden) return true;
      return !!document.querySelector(".da1573-verified, .ref-tabs, #dashboardBody .v2-kpis, #dashboardBody .da-home-v1");
    }
    return false;
  }

  function watchSplashReady() {
    if (!splash) return;
    setTimeout(() => {
      splashMinElapsed = true;
      if (isAppReady()) dismissSplash();
    }, splash.id==="daFlightIntro" ? 520 : 680);

    const poll = setInterval(() => {
      if (splashDismissed) { clearInterval(poll); return; }
      if (splashMinElapsed && isAppReady()) {
        clearInterval(poll);
        dismissSplash();
      }
    }, 100);

    setTimeout(() => {
      clearInterval(poll);
      dismissSplash();
    }, 2400);
  }

  // An app backgrounded mid-splash can resume with a stale compositor layer.
  // Only remove the splash once the authorized login/workspace is actually ready.
  function resumeSplash() {
    if(document.hidden && splash?.id==='daFlightIntro'){
      splashDismissed=true;splash.remove();splash=null;return;
    }
    if (document.hidden || !splash || !isAppReady()) return;
    splashDismissed = true;
    splash.remove();
    splash = null;
  }
  document.addEventListener('visibilitychange', resumeSplash);
  document.addEventListener('resume', resumeSplash);
  window.addEventListener('pageshow', event => { if (event.persisted) resumeSplash(); });

  /* ================= 2. F2 · MECHA AI VISOR & FINGERPRINT SCAN MODAL ================= */
  let backdrop = null;
  let statusEl = null;
  let cancelBtn = null;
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

  function ensureScanModal() {
    if (backdrop && backdrop.isConnected) return backdrop;
    backdrop = el("div");
    backdrop.id = "daFaceScanBackdrop";
    backdrop.dataset.mode = "face";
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

    const fpWrap = el("div", "da-fp-wrap");
    const fpSvg = fpIconSvg();
    fpSvg.setAttribute("class", "da-fp-svg");
    fpWrap.append(fpSvg, el("span", "da-fp-laser"));

    const ring = svgEl("svg", { viewBox: "0 0 112 112", class: "da-face-ring", "aria-hidden": "true" });
    ring.appendChild(svgEl("circle", { cx: "56", cy: "56", r: "48", fill: "none", stroke: "rgba(74,222,128,0.16)", "stroke-width": "4" }));
    ring.appendChild(svgEl("circle", { cx: "56", cy: "56", r: "48", class: "da-rfg", transform: "rotate(-90 56 56)" }));
    ring.appendChild(svgEl("path", { d: "M38 57 L50 69 L75 44", class: "da-chk" }));

    stage.append(canvas, fpWrap, ring);
    statusEl = el("div", "", "Scanning");
    statusEl.id = "daFaceScanStatus";

    cancelBtn = el("button", "", "Cancel");
    cancelBtn.id = "daFaceScanCancel";
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", () => {
      loginInFlight = false;
      closeScanModal(false);
    });

    modal.append(stage, statusEl, cancelBtn);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openScanModal(mode, label, showCancel) {
    if (REDUCED) return;
    clearLoginTimers();
    const bd = ensureScanModal();
    bd.dataset.mode = mode === "fingerprint" ? "fingerprint" : "face";
    bd.classList.remove("unlocked", "expand");
    statusEl.textContent = label || (mode === "fingerprint" ? "Scan fingerprint" : "Scanning");
    cancelBtn.hidden = !showCancel;
    bd.classList.add("open");
    if (bd.dataset.mode === "face") {
      meshRunning = true;
      meshStart = performance.now();
      cancelAnimationFrame(meshRAF);
      meshRAF = requestAnimationFrame(drawMecha);
    } else {
      meshRunning = false;
      cancelAnimationFrame(meshRAF);
    }
  }

  function finishScanSuccess(label, onDone) {
    if (!backdrop || !backdrop.classList.contains("open")) {
      if (typeof onDone === "function") onDone();
      return;
    }
    clearLoginTimers();
    meshRunning = false;
    cancelAnimationFrame(meshRAF);
    statusEl.textContent = label || "Unlocked";
    backdrop.classList.add("unlocked");

    loginTimers.push(setTimeout(() => {
      backdrop.classList.add("expand");
    }, 640));
    loginTimers.push(setTimeout(() => {
      backdrop.classList.remove("open", "unlocked", "expand");
      if (typeof onDone === "function") onDone();
    }, 980));
  }

  function closeScanModal(shakeLogin) {
    clearLoginTimers();
    meshRunning = false;
    cancelAnimationFrame(meshRAF);
    if (backdrop) backdrop.classList.remove("open", "unlocked", "expand");
    if (shakeLogin) {
      const login = document.getElementById("login");
      if (login && !login.hidden) {
        login.classList.remove("da-login-shake");
        requestAnimationFrame(() => login.classList.add("da-login-shake"));
      }
    }
  }

  /* ================= 3. LOGIN SCREEN: PASSWORD + FACE ID + FINGERPRINT ================= */
  let loginHintEl = null;

  function setLoginHint(text, isError) {
    if (loginHintEl) {
      loginHintEl.textContent = text;
      loginHintEl.classList.toggle("da-bio-err", !!isError);
    }
    const msgEl = document.getElementById("message");
    if (msgEl && isError) msgEl.textContent = text;
  }

  async function performBiometricLogin(kind, btn) {
    const faceBtn = document.getElementById("daFaceLoginBtn");
    const fpBtn = document.getElementById("daFpLoginBtn");
    const nativeBio = nativeBioPlugin();
    if (!nativeBio && !webAuthnSupported()) {
      setLoginHint("Update the Android app to enable native Face ID / Fingerprint, or open CRM in Chrome/PWA.", true);
      return;
    }
    const uidInput = document.querySelector('#loginForm input[name="loginId"]');
    const enteredId = uidInput ? uidInput.value.trim() : "";

    if (faceBtn) faceBtn.disabled = true;
    if (fpBtn) fpBtn.disabled = true;
    setLoginHint(kind === "face" ? "Opening Face ID…" : "Opening Fingerprint…", false);
    openScanModal(kind, kind === "face" ? "Verifying Face ID" : "Scan fingerprint", true);

    try {
      const opts = await crmPost({ action: "passkey_login_options", loginId: enteredId });
      if (nativeBio) {
        const res = await nativeBio.authenticate({
          rpId: opts.rpId,
          challenge: opts.challenge,
          title: kind === "face" ? "Face ID Sign In" : "Fingerprint Sign In",
          subtitle: "Verify to open Digital Adbird CRM"
        });
        await crmPost({
          action: "passkey_login_verify",
          mode: "native_android",
          credentialId: res.credentialId,
          challenge: opts.challenge,
          signature: res.signature
        });
      } else {
        const pubKeyOpts = {
          challenge: b64uToBuf(opts.challenge),
          rpId: opts.rpId,
          userVerification: "required",
          timeout: 60000
        };
        if (Array.isArray(opts.allowCredentials) && opts.allowCredentials.length > 0) {
          pubKeyOpts.allowCredentials = opts.allowCredentials.map(id => ({ type: "public-key", id: b64uToBuf(id) }));
        }
        const cred = await navigator.credentials.get({ publicKey: pubKeyOpts });
        if (!cred || !cred.response) throw new Error("No biometric credential returned.");
        await crmPost({
          action: "passkey_login_verify",
          credentialId: bufToB64u(cred.rawId),
          clientDataJSON: bufToB64u(cred.response.clientDataJSON),
          authenticatorData: bufToB64u(cred.response.authenticatorData),
          signature: bufToB64u(cred.response.signature)
        });
      }
      setLoginHint("Verified — opening workspace…", false);
      // Kick off session mount immediately UNDERNEATH the Unlocked ring so dashboard loads before fade-out
      document.body.classList.add("da-bio-unlocking");
      const retryBtn = document.getElementById("sessionRetry");
      if (retryBtn) retryBtn.click();
      // Wait briefly until #workspace is visible (max 1.2s), then smoothly reveal the ready dashboard
      const waitWorkspace = () => new Promise(resolve => {
        const ws = document.getElementById("workspace");
        const dash = document.getElementById("dashboard");
        if (ws && !ws.hidden && (!dash || dash.hidden || document.querySelector(".da1573-verified, .ref-tabs, #dashboardBody .v2-kpis, #dashboardBody .da-home-v1"))) {
          resolve();
          return;
        }
        const started = performance.now();
        const t = setInterval(() => {
          const ready = ws && !ws.hidden && (!dash || dash.hidden || document.querySelector(".da1573-verified, .ref-tabs, #dashboardBody .v2-kpis, #dashboardBody .da-home-v1"));
          if (ready || performance.now() - started > 1200) {
            clearInterval(t);
            resolve();
          }
        }, 50);
      });
      await waitWorkspace();
      finishScanSuccess("Unlocked", () => {
        document.body.classList.remove("da-bio-unlocking");
      });
    } catch (err) {
      document.body.classList.remove("da-bio-unlocking");
      closeScanModal(true);
      setLoginHint(friendlyBioError(err, "sign-in"), true);
    } finally {
      if (faceBtn) faceBtn.disabled = false;
      if (fpBtn) fpBtn.disabled = false;
    }
  }

  function injectLoginOptions() {
    const loginSection = document.getElementById("login");
    if (!loginSection || loginSection.querySelector(".da-bio-login-wrap")) return;

    const wrap = el("div", "da-bio-login-wrap");
    const div = el("div", "da-bio-divider", "or sign in with");
    const row = el("div", "da-bio-btn-row");

    const faceBtn = el("button", "da-bio-btn");
    faceBtn.id = "daFaceLoginBtn";
    faceBtn.type = "button";
    faceBtn.append(faceIconSvg(), document.createTextNode("Face ID"));
    faceBtn.addEventListener("click", () => performBiometricLogin("face", faceBtn));

    const fpBtn = el("button", "da-bio-btn");
    fpBtn.id = "daFpLoginBtn";
    fpBtn.type = "button";
    fpBtn.append(fpIconSvg(), document.createTextNode("Fingerprint"));
    fpBtn.addEventListener("click", () => performBiometricLogin("fingerprint", fpBtn));

    row.append(faceBtn, fpBtn);

    loginHintEl = el("p", "da-bio-hint",
      webAuthnSupported()
        ? "First time? Sign in with password, then open Menu (…) → Biometric Setup."
        : "Biometric login requires Chrome, Safari, or installed PWA over HTTPS. Use password login here."
    );

    wrap.append(div, row, loginHintEl);
    loginSection.appendChild(wrap);
  }

  function bindPasswordLoginFlow() {
    const form = document.getElementById("loginForm");
    const workspace = document.getElementById("workspace");
    const msgEl = document.getElementById("message");
    if (!form) return;

    form.addEventListener("submit", () => {
      loginInFlight = true;
      openScanModal("face", "Scanning", false);
      loginTimers.push(setTimeout(() => {
        if (loginInFlight) { loginInFlight = false; closeScanModal(true); }
      }, 10000));
    }, true);

    if (workspace) {
      const wsObs = new MutationObserver(() => {
        if (loginInFlight && !workspace.hidden) {
          loginInFlight = false;
          finishScanSuccess("Unlocked");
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
          closeScanModal(true);
        }
      });
      errObs.observe(msgEl, { childList: true, characterData: true });
    }
  }

  /* ================= 4. ACCOUNT MENU: BIOMETRIC SETUP DIALOG ================= */
  let bioDialog = null;
  let bioMsgEl = null;
  let bioListEl = null;
  let bioLabelInput = null;
  let bioSetupFaceBtn = null;
  let bioSetupFpBtn = null;

  function setDialogMsg(text, tone) {
    if (!bioMsgEl) return;
    bioMsgEl.textContent = text;
    bioMsgEl.className = "da-biod-msg" + (tone ? " " + tone : "");
    bioMsgEl.hidden = !text;
  }

  function isAuditModeActive() {
    const bar = document.getElementById("auditModeBar");
    return !!(bar && !bar.hidden);
  }

  function renderPasskeyList(items, readOnly) {
    if (!bioListEl) return;
    bioListEl.replaceChildren();
    if (!Array.isArray(items) || !items.length) {
      bioListEl.appendChild(el("p", "da-biod-empty", "No Face ID or Fingerprint saved yet."));
      return;
    }
    items.forEach(item => {
      const row = el("div", "da-biod-item");
      const info = el("div", "da-biod-item-info");
      const title = item.label || (item.kind === "face" ? "Face ID" : item.kind === "fingerprint" ? "Fingerprint" : "Passkey");
      info.appendChild(el("div", "da-biod-item-name", (item.kind === "face" ? "Face ID · " : item.kind === "fingerprint" ? "Fingerprint · " : "Passkey · ") + title));
      const dt = item.last_used_at ? "Last used " + new Date(item.last_used_at).toLocaleDateString("en-IN") : "Added " + new Date(item.created_at).toLocaleDateString("en-IN");
      info.appendChild(el("div", "da-biod-item-meta", dt));
      row.appendChild(info);

      if (!readOnly) {
        const rm = el("button", "da-biod-rm", "Remove");
        rm.type = "button";
        rm.addEventListener("click", async () => {
          rm.disabled = true;
          try {
            await crmPost({ action: "passkey_remove", id: item.id });
            setDialogMsg("Biometric removed.", "ok");
            await loadBiometricStatus();
          } catch (e) {
            setDialogMsg(e.message || "Could not remove biometric.", "err");
            rm.disabled = false;
          }
        });
        row.appendChild(rm);
      }
      bioListEl.appendChild(row);
    });
  }

  async function loadBiometricStatus() {
    const readOnly = isAuditModeActive();
    const nativeBio = nativeBioPlugin();
    const supported = webAuthnSupported();
    let platformAvail = false;
    if (nativeBio && typeof nativeBio.isAvailable === "function") {
      try {
        const st = await nativeBio.isAvailable();
        platformAvail = !!(st && st.available);
      } catch {}
    } else if (supported && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === "function") {
      try { platformAvail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch {}
    }

    if (bioSetupFaceBtn) bioSetupFaceBtn.disabled = true;
    if (bioSetupFpBtn) bioSetupFpBtn.disabled = true;
    if (bioListEl) bioListEl.replaceChildren(el("p", "da-biod-empty", "Loading saved devices…"));

    try {
      const data = await crmPost({ action: "passkey_status" });
      renderPasskeyList(data.passkeys || [], readOnly);
      if (readOnly) {
        setDialogMsg("Audit Mode is read-only. Exit Audit Mode to add or remove biometrics.", "warn");
      } else if (!supported) {
        setDialogMsg("This browser/WebView does not support WebAuthn Passkeys. Open the CRM in Chrome, Safari, or installed PWA to register Face ID / Fingerprint.", "warn");
      } else if (!platformAvail) {
        setDialogMsg("No screen-lock Face ID / Fingerprint sensor detected on this device yet. Set up device lock first, then try again.", "warn");
      } else {
        setDialogMsg("Ready! Choose Face ID or Fingerprint below to link this device securely.", "ok");
        if (bioSetupFaceBtn) bioSetupFaceBtn.disabled = false;
        if (bioSetupFpBtn) bioSetupFpBtn.disabled = false;
      }
    } catch (err) {
      renderPasskeyList([], true);
      if (err.status === 503) {
        setDialogMsg("Database setup pending: run supabase/migrations/20261225231500_passkey_biometric_auth.sql in Supabase SQL Editor first.", "warn");
      } else {
        setDialogMsg(err.message || "Could not load biometric settings.", "err");
      }
    }
  }

  async function registerBiometric(kind) {
    const nativeBio = nativeBioPlugin();
    if (!nativeBio && !webAuthnSupported()) {
      setDialogMsg("Biometric setup isn't supported in this browser/WebView.", "warn");
      return;
    }
    if (bioSetupFaceBtn) bioSetupFaceBtn.disabled = true;
    if (bioSetupFpBtn) bioSetupFpBtn.disabled = true;

    const label = (bioLabelInput && bioLabelInput.value.trim()) || defaultDeviceLabel(kind);
    openScanModal(kind, kind === "face" ? "Register Face ID" : "Register Fingerprint", true);

    try {
      const opts = await crmPost({ action: "passkey_register_options", kind });
      if (nativeBio) {
        const reg = await nativeBio.register({
          rpId: opts.rpId,
          challenge: opts.challenge,
          title: kind === "face" ? "Setup Face ID" : "Setup Fingerprint",
          subtitle: "Link your device biometrics to Digital Adbird CRM"
        });
        await crmPost({
          action: "passkey_register_verify",
          mode: "native_android",
          credentialId: reg.credentialId,
          publicKeySpki: reg.publicKeySpki,
          alg: -7,
          challenge: opts.challenge,
          kind,
          label
        });
      } else {
        const cred = await navigator.credentials.create({
          publicKey: {
            challenge: b64uToBuf(opts.challenge),
            rp: { name: "Digital Adbird CRM", id: opts.rpId },
            user: {
              id: b64uToBuf(opts.user.id),
              name: opts.user.name,
              displayName: opts.user.displayName
            },
            pubKeyCredParams: [
              { type: "public-key", alg: -7 },
              { type: "public-key", alg: -257 }
            ],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              residentKey: "preferred",
              userVerification: "required"
            },
            timeout: 60000
          }
        });
        if (!cred || !cred.response || typeof cred.response.getPublicKey !== "function") {
          throw new Error("This browser does not expose passkey public keys. Update Chrome/Safari and retry.");
        }
        const spki = cred.response.getPublicKey();
        const alg = cred.response.getPublicKeyAlgorithm();
        const authData = cred.response.getAuthenticatorData();
        if (!spki || !authData) throw new Error("Incomplete biometric registration data.");

        await crmPost({
          action: "passkey_register_verify",
          credentialId: bufToB64u(cred.rawId),
          clientDataJSON: bufToB64u(cred.response.clientDataJSON),
          authenticatorData: bufToB64u(authData),
          publicKeySpki: bufToB64u(spki),
          alg,
          kind,
          label
        });
      }
      if (bioLabelInput) bioLabelInput.value = "";
      finishScanSuccess("Saved", () => {
        setDialogMsg((kind === "face" ? "Face ID" : "Fingerprint") + " registered! Next time you can sign in directly from the login screen.", "ok");
        void loadBiometricStatus();
      });
    } catch (err) {
      closeScanModal(false);
      setDialogMsg(friendlyBioError(err, "setup"), "err");
      if (bioSetupFaceBtn) bioSetupFaceBtn.disabled = false;
      if (bioSetupFpBtn) bioSetupFpBtn.disabled = false;
    }
  }

  function ensureBioDialog() {
    if (bioDialog && bioDialog.isConnected) return bioDialog;
    bioDialog = el("dialog");
    bioDialog.id = "daBiometricDialog";

    const head = el("div", "da-biod-head");
    head.appendChild(el("h2", "", "Biometric Setup"));
    const closeBtn = el("button", "da-biod-close", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.addEventListener("click", () => bioDialog.close());
    head.appendChild(closeBtn);

    const sub = el("p", "da-biod-sub", "Register your device Face ID or Fingerprint as a real encrypted Passkey. Your biometric data never leaves your device.");

    bioMsgEl = el("div", "da-biod-msg", "Checking device support…");

    const labelWrap = el("label", "da-biod-label-wrap");
    labelWrap.appendChild(el("span", "", "Device label (optional)"));
    bioLabelInput = el("input");
    bioLabelInput.type = "text";
    bioLabelInput.maxLength = 80;
    bioLabelInput.placeholder = defaultDeviceLabel("face").split(" · ")[0];
    labelWrap.appendChild(bioLabelInput);

    const actions = el("div", "da-biod-actions");
    bioSetupFaceBtn = el("button", "da-bio-btn");
    bioSetupFaceBtn.type = "button";
    bioSetupFaceBtn.append(faceIconSvg(), document.createTextNode("+ Setup Face ID"));
    bioSetupFaceBtn.addEventListener("click", () => registerBiometric("face"));

    bioSetupFpBtn = el("button", "da-bio-btn");
    bioSetupFpBtn.type = "button";
    bioSetupFpBtn.append(fpIconSvg(), document.createTextNode("+ Fingerprint"));
    bioSetupFpBtn.addEventListener("click", () => registerBiometric("fingerprint"));

    actions.append(bioSetupFaceBtn, bioSetupFpBtn);

    const listTitle = el("div", "da-biod-list-title", "Registered Biometrics");
    bioListEl = el("div", "da-biod-list");

    bioDialog.append(head, sub, bioMsgEl, labelWrap, actions, listTitle, bioListEl);
    bioDialog.addEventListener("click", e => {
      if (e.target === bioDialog) bioDialog.close();
    });
    document.body.appendChild(bioDialog);
    return bioDialog;
  }

  function injectAccountMenuOption() {
    const menu = document.getElementById("dockAccountActions");
    const logoutBtn = document.getElementById("logout");
    if (!menu || !logoutBtn || document.getElementById("daBiometricSetupBtn")) return;

    const btn = el("button");
    btn.id = "daBiometricSetupBtn";
    btn.type = "button";
    btn.hidden = logoutBtn.hidden;
    btn.append(fpIconSvg(), el("span", "r-label", "Biometric Setup"));
    btn.addEventListener("click", () => {
      const dockToggle = document.getElementById("dockAccount");
      if (dockToggle && dockToggle.getAttribute("aria-expanded") === "true") {
        dockToggle.click();
      }
      const d = ensureBioDialog();
      if (!d.open) d.showModal();
      void loadBiometricStatus();
    });

    menu.insertBefore(btn, logoutBtn);

    const syncVis = () => { btn.hidden = logoutBtn.hidden; };
    syncVis();
    const obs = new MutationObserver(syncVis);
    obs.observe(logoutBtn, { attributes: true, attributeFilter: ["hidden"] });
  }

  function init() {
    createSplash();
    watchSplashReady();
    injectLoginOptions();
    bindPasswordLoginFlow();
    injectAccountMenuOption();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
