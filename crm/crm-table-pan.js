/* Opt-in read-only table panning. No network, writes, or global render hooks. */
(() => {
  'use strict';
  const instances = new WeakMap();
  const excluded = 'a,button,input,select,textarea,label,summary,[contenteditable],[role="button"],[role="link"],[role="checkbox"],[role="switch"],[tabindex]:not([tabindex="-1"]),[data-no-pan],[draggable="true"]';
  function mount(wrap, options = {}) {
    if (!(wrap instanceof HTMLElement) || !wrap.parentElement) return null;
    if (instances.has(wrap)) { const old = instances.get(wrap); old.refresh(); return old; }
    const life = new AbortController();
    const on = (node, name, fn, opts = {}) => node.addEventListener(name, fn, {...opts, signal: life.signal});
    const bar = document.createElement('div'); bar.className = 'da-pan-controls'; bar.hidden = true;
    const left = document.createElement('span'); left.textContent = '←'; left.setAttribute('aria-hidden','true');
    const range = document.createElement('input'); range.type = 'range'; range.disabled = true; range.min = '0'; range.max = '0'; range.step = '1'; range.value = '0';
    range.setAttribute('aria-label', options.label || 'Scroll table horizontally');
    const right = document.createElement('span'); right.textContent = '→'; right.setAttribute('aria-hidden','true');
    bar.append(left, range, right); if (options.range !== false) wrap.after(bar);
    wrap.classList.add('da-pan-scroll');
    if (options.drag !== false) wrap.classList.add('da-pan-draggable');
    let gesture = null, frame = 0, refreshFrame = 0, syncFrame = 0, suppress = false, suppressTimer = 0, disposed = false;
    const maxScroll = () => Math.max(0, wrap.scrollWidth - wrap.clientWidth);
    const sync = () => { if (!bar.hidden) { range.value = String(Math.round(wrap.scrollLeft)); } };
    const queueSync = () => { if (!syncFrame) syncFrame = requestAnimationFrame(() => { syncFrame = 0; sync(); }); };
    function refresh() {
      if (disposed) return;
      // Measure actual overflow; responsive cards have no slider. Avoid forcing overflow on card mode.
      const limit = maxScroll();
      const css = limit > 1 ? getComputedStyle(wrap) : null;
      const enabled = css?.direction === 'ltr' && /^(auto|scroll|overlay)$/.test(css.overflowX);
      if (!enabled && gesture) finish(false);
      wrap.classList.toggle('da-pan-overflow', enabled);
      const show = enabled && options.range !== false;
      if (bar.hidden === show) {
        bar.hidden = !show;
        range.disabled = !show;
        wrap.classList.toggle('da-pan-has-range', show);
      }
      const maximum = String(limit);
      if (range.max !== maximum) range.max = maximum;
      sync();
    }
    function queueRefresh() { if (!refreshFrame) refreshFrame = requestAnimationFrame(() => { refreshFrame = 0; refresh(); }); }
    function apply() { frame = 0; if (gesture?.active) wrap.scrollLeft = gesture.startScroll - (gesture.x - gesture.startX); }
    function clearSuppress() { suppress = false; clearTimeout(suppressTimer); }
    function finish(commit) {
      if (!gesture) return;
      const g = gesture;
      if (frame) { cancelAnimationFrame(frame); frame = 0; if (commit) apply(); }
      gesture = null; g.events.abort(); wrap.classList.remove('da-pan-active');
      if (wrap.hasPointerCapture?.(g.id)) { try { wrap.releasePointerCapture(g.id); } catch (_) {} }
      if (g.active) { suppress = true; clearTimeout(suppressTimer); suppressTimer = setTimeout(clearSuppress, 400); }
    }
    function start(e) {
      if (gesture || !e.isPrimary || e.pointerType !== 'mouse' || e.button !== 0) return;
      clearSuppress();
      if (!wrap.classList.contains('da-pan-overflow') || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (!(e.target instanceof Element) || !e.target.closest('table')) return;
      const control=e.target.closest(excluded);
      if (control && control !== wrap && wrap.contains(control)) return;
      if (e.target.closest('.da-pan-scroll') !== wrap) return;
      const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
      const g = {id:e.pointerId, startX:e.clientX, startY:e.clientY, x:e.clientX, startScroll:wrap.scrollLeft, active:false, events:new AbortController()};
      gesture = g;
      const listen = (node, event, fn, opts = {}) => node.addEventListener(event, fn, {...opts, signal:g.events.signal});
      listen(window,'pointermove',ev => {
        if (gesture !== g || ev.pointerId !== g.id) return;
        if (!(ev.buttons & 1)) { finish(false); return; }
        const dx = ev.clientX-g.startX, dy = ev.clientY-g.startY;
        if (!g.active) {
          if (Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)) { finish(false); return; }
          if (Math.abs(dx)<7 || Math.abs(dx)<=Math.abs(dy)) return;
          g.active = true; wrap.classList.add('da-pan-active');
          try { wrap.setPointerCapture(g.id); } catch (_) {}
        }
        ev.preventDefault(); g.x = ev.clientX;
        if (!frame) frame = requestAnimationFrame(apply);
      }, {passive:false});
      listen(window,'pointerup',ev => { if (ev.pointerId===g.id) { g.x=ev.clientX; if (g.active && !frame) apply(); finish(true); } });
      listen(window,'pointercancel',ev => { if (ev.pointerId===g.id) finish(false); });
      listen(window,'blur',() => finish(false));
      listen(wrap,'lostpointercapture',ev => { if (ev.pointerId===g.id) finish(false); });
    }
    if (options.drag !== false) {
      on(wrap,'pointerdown',start);
      on(wrap,'selectstart',e => { if (gesture) e.preventDefault(); });
      on(wrap,'dragstart',e => { if (gesture) e.preventDefault(); });
      on(wrap,'click',e => { if (suppress && e.detail !== 0) { e.preventDefault(); e.stopImmediatePropagation(); clearSuppress(); } },{capture:true});
    }
    on(wrap,'scroll',queueSync,{passive:true});
    on(range,'input',() => { wrap.scrollLeft = Number(range.value); });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(queueRefresh) : null;
    if (ro) ro.observe(wrap); else on(window,'resize',queueRefresh,{passive:true}); const table = wrap.querySelector('table'); if (table) ro?.observe(table);
    const api = {refresh, destroy() { if (disposed) return; finish(false); disposed = true; life.abort(); ro?.disconnect(); cancelAnimationFrame(refreshFrame); cancelAnimationFrame(syncFrame); clearSuppress(); bar.remove(); wrap.classList.remove('da-pan-scroll','da-pan-overflow','da-pan-has-range','da-pan-active','da-pan-draggable'); instances.delete(wrap); }};
    instances.set(wrap,api); queueRefresh(); return api;
  }
  window.daTablePan = Object.freeze({mount, unmount(wrap) { instances.get(wrap)?.destroy(); }});
})();
