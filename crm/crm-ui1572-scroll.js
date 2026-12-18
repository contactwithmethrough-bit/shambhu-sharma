/* Presentation helpers. No API calls, observers over all CRM content, or writes.
   Import/load once; keep existing navigation history and scroll restoration. */
(function (global) {
  'use strict';
  let pending = 0, keyboardRAF = 0, interaction = null;
  const viewport = () => document.getElementById('workspaceContent');
  function cancelReveal() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    interaction?.abort();
    interaction = null;
  }
  function reveal(target, {isCurrent = () => true, focus = false} = {}) {
    cancelReveal();
    function go() {
      pending = 0;
      interaction?.abort();
      interaction = null;
      const scroller = viewport();
      if (!target?.isConnected || !scroller?.contains(target) ||
          !isCurrent() || target.closest('[hidden]') || !scroller.clientHeight) return;
      // Never scroll window/header/footer or trigger page-wide scrollIntoView.
      const editing = document.activeElement?.matches('input,select,textarea,[contenteditable=true]');
      if (editing) return;
      if (focus) {
        const heading = target.querySelector('h1,h2,h3') || target;
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({preventScroll:true});
      }
      const pos = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollTop = Math.min(max, Math.max(0, scroller.scrollTop + pos - 12));
    }
    // One frame after the real render/expand is complete, not an arbitrary delay.
    interaction = new AbortController();
    for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
      document.addEventListener(type, cancelReveal, {capture:true, passive:true, signal:interaction.signal});
    }
    pending = requestAnimationFrame(go);
  }
  function setMobileMenu(open) {
    if (open) document.body.dataset.daMobileMenu = 'open';
    else delete document.body.dataset.daMobileMenu;
  }
  function installKeyboardViewport() {
    const vv = global.visualViewport;
    if (!vv) return () => {};
    const update = () => {
      cancelAnimationFrame(keyboardRAF);
      keyboardRAF = requestAnimationFrame(() => {
        const active = document.activeElement;
        const editing = active?.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]),textarea,[contenteditable=true]');
        const shrunk = global.innerHeight - vv.height > 100;
        // Only keyboard fallback; never override the normal dynamic viewport
        // while zooming, switching routes, or using desktop.
        if (document.body.classList.contains('workspace-active') &&
            matchMedia('(max-width:800px), (pointer:coarse)').matches && editing && shrunk &&
            Math.abs(vv.scale - 1) < 0.01) {
          document.body.style.setProperty('--da-keyboard-height', Math.floor(vv.height) + 'px');
        } else document.body.style.removeProperty('--da-keyboard-height');
      });
    };
    vv.addEventListener('resize', update, {passive:true});
    global.addEventListener('resize', update, {passive:true});
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    update();
    return () => {
      cancelAnimationFrame(keyboardRAF);
      vv.removeEventListener('resize',update);
      global.removeEventListener('resize',update);
      document.removeEventListener('focusin',update);
      document.removeEventListener('focusout',update);
      document.body.style.removeProperty('--da-keyboard-height');
    };
  }
  global.da1572Layout = Object.freeze({reveal,cancelReveal,setMobileMenu,installKeyboardViewport});
})(window);
