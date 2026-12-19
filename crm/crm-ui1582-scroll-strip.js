/* UI.15.8.2 — observe vertical workspace movement only, including inertial scroll.
   Never intercept gestures, set scroll positions, or alter navigation. */
(() => {
  'use strict';
  const root = document.documentElement;
  const viewport = matchMedia('(max-width:800px), (pointer:coarse) and (max-height:500px)');
  const previous = new WeakMap();
  let timer;
  function clear() {
    clearTimeout(timer);
    timer = undefined;
    if (root.dataset.da1582Scrolling) delete root.dataset.da1582Scrolling;
  }
  function scrollTarget(target) {
    return target === document || target === window ? document.scrollingElement : target;
  }
  for (const el of [document.scrollingElement, document.querySelector('main'), document.getElementById('workspaceContent')]) {
    if (el) previous.set(el, el.scrollTop);
  }
  function observe(event) {
    const target = scrollTarget(event.target);
    if (!target || (target !== document.scrollingElement &&
        target !== document.getElementById('workspaceContent') &&
        target !== document.querySelector('main'))) return;
    const y = target.scrollTop;
    const old = previous.get(target);
    previous.set(target, y);
    if (y === old || (old === undefined && y === 0)) return;
    if (!viewport.matches || !document.body.classList.contains('workspace-active') || document.hidden) {
      clear();
      return;
    }
    if (!root.dataset.da1582Scrolling) root.dataset.da1582Scrolling = 'true';
    clearTimeout(timer);
    timer = setTimeout(clear, 170);
  }
  document.addEventListener('scroll', observe, {capture:true,passive:true});
  document.addEventListener('visibilitychange', clear);
  window.addEventListener('pagehide', clear);
  if (viewport.addEventListener) viewport.addEventListener('change', clear);
  else if (viewport.addListener) viewport.addListener(clear);
})();
