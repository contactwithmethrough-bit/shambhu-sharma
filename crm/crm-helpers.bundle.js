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
/* UI.15.7 presentation helpers. No network, storage, auth, routing or mutation logic. */
(function(global){'use strict';
const tones=new Set(['gold','silver','mint','rose','violet','sapphire','neutral']);
const states=new Set(['green','orange','red','blue','grey','purple']);
const svgNS='http://www.w3.org/2000/svg';
const icons={customer:['M2 21v-3a7 7 0 0 1 14 0v3M17 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 4 5','M12 7a3 3 0 1 0-6 0 3 3 0 0 0 6 0'],business:['M4 21V6h16v15zM8 6V3h8v3M8 10h2m4 0h2m-8 4h2m4 0h2M10 21v-4h4v4'],primary:['m12 3 10 5-10 5L2 8 12 3ZM2 12l10 5 10-5M2 16l10 5 10-5'],major:['M3 3h18v13H3zM12 16v5m-5 0h10'],campaign:['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11v2'],check:['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m-4 9 3 3 5-6'],report:['M5 3h10l4 4v14H5zM9 16v-3m3 3V9m3 7v-5']};
const text=v=>v===null||v===undefined||v===''?'—':String(v);
function node(tag,cls='',value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)append(n,value);return n}
function append(parent,value){if(value instanceof Node)parent.append(value);else if(Array.isArray(value))value.forEach(v=>append(parent,v));else parent.append(document.createTextNode(text(value)));return parent}
function tone(t){return 'd-'+(tones.has(t)?t:'neutral')}
function icon(k){const wrap=node('span','d-icon');wrap.setAttribute('aria-hidden','true');const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 24 24');for(const d of icons[k]||icons.primary){const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);svg.append(path)}wrap.append(svg);return wrap}
function identity(label,value,t='neutral',k='primary'){const n=node('div','d-id '+tone(t));const copy=node('div','d-copy');copy.append(node('span','d-label',label),node('div','d-value',value??'—'));n.append(icon(k),copy,node('span','d-spacer'));return n}
function metric(label,value){const n=node('div','d-metric');n.append(node('span','d-label',label),node('div','d-value',value??'—'));return n}
// Tone is chosen by caller using the existing authoritative status, never guessed from display text.
function badge(value,state){const n=node('span','d-chip d-'+(states.has(state)?state:'grey'));if(state==='green')n.append(icon('check'));append(n,value);return n}
function grid(cls,children){return append(node('div',cls),children)}
function strip(children,t='neutral',cols=2,extra=''){const n=grid('d-strip '+tone(t)+' '+extra,children);n.style.setProperty('--cols',String(Math.max(1,Math.min(6,Number(cols)||2))));return n}
function identities(customer,business,unified=false){const a=[identity('Customer Name',customer,'gold','customer'),identity('Business Name',business,'silver','business')];return unified?strip(a,'neutral',2):grid('d-ids',a)}
function team(members,unified=false){const a=members.map(m=>identity(m.label,m.value,m.tone,m.icon));const n=unified?strip(a,'neutral',a.length,'d-team'):grid('d-team',a);n.style.setProperty('--team-cols',String(Math.max(1,a.length)));return n}
function disclosure(title,content,open=false){const n=node('details','d-details d-violet');n.open=open;n.append(node('summary','',title),node('div','d-detailbody',content));return n}
function action(existing){if(!(existing instanceof HTMLElement))throw new TypeError('Pass existing authorized action node');existing.classList.add('d-open');return existing}
function card(children,cls=''){return append(node('article','d-card '+cls),children)}
function panel(title,t,children){const n=node('section','d-panel '+tone(t)+' da1573-surface');n.append(node('h2','d-title',title));return append(n,children)}
function group(title,t,children,open=true){const n=node('details','d-panel d-group '+tone(t)+' da1573-surface');n.open=open;n.append(node('summary','',title),node('div','d-groupbody',children));return n}
// Move original DOM nodes (not clones): event listeners, forms, values and authorization remain intact.
function fieldRow({label,current,timestamp,form,notice}){const n=node('div','d-row');const h=node('div');h.append(node('div','d-fieldname',label));if(timestamp!==undefined)h.append(node('div','d-time',timestamp));if(notice!==undefined)h.append(node('div','d-time',notice));n.append(h,node('div','d-current',current));if(form){form.classList.add('d-form');n.append(form)}return n}
function platformMetric(name,status,mark){const n=metric(name,status);n.prepend(node('span','d-platformmark'+(mark==='G'?' d-google-mark':''),mark));return n}
function reportRecord({customer,business,projectId,metaStatus,googleStatus,open}){return card([identities(customer,business),strip([platformMetric('Meta Ads',metaStatus,'∞'),platformMetric('Google Ads',googleStatus,'G')],'neutral',2,'d-report-platforms'),grid('d-actions',[disclosure('Project ID',projectId),action(open)])],'d-report')}
function directoryRecord({customer,business,services,members,metrics,open,extra,header}){return card([header||[],identities(customer,business,true),grid('d-service',[node('strong','d-title','Assigned Services'),node('div','',services)]),node('div','d-sectionlabel','PROJECT TEAM'),team(members,true),node('div','d-sectionlabel','ADVERTISING STATUS & DURATION'),strip(metrics,'neutral',metrics.length,'d-metrics'),extra||[],action(open)],'d-directory')}
function continuityRecord({customer,business,members,duration,firstLive,status,contact,campaigns,open}){return card([identities(customer,business,true),team(members,true),strip(duration,'mint',3,'d-duration'),grid('d-firstlive',[metric('First LIVE',firstLive),status]),grid('d-actions',[disclosure('Project & Contact',contact),campaigns]),action(open)],'d-continuity')}
function campaignRecord({customer,business,members,total,live,projectId,open,extra}){return card([identities(customer,business),team(members),strip([metric('Total Campaigns',total),metric('Live Campaigns',live)],'mint',2,'d-duration'),grid('d-actions',[disclosure('Project ID',projectId),action(open)]),extra||[]],'d-campaign-record')}
function teamCard(member){const n=node('article','d-teamcard '+tone(member.tone));n.append(identity(member.label,member.value,member.tone,member.icon),...member.details);return n}
function mintDetails(fields){return strip(fields,'mint',2,'d-mint-details')}
function tableWrap(existing,minWidth=680){existing.classList.add('d-table');existing.style.setProperty('--table-min',Math.max(320,Number(minWidth)||680)+'px');return existing}
global.da157=Object.freeze({node,append,identity,metric,badge,grid,strip,identities,team,disclosure,action,card,panel,group,fieldRow,reportRecord,directoryRecord,continuityRecord,campaignRecord,teamCard,mintDetails,tableWrap,icon});
})(window);
/* Exact preview SVG geometry. Presentation only; retain existing handlers on real buttons. */
(function(g){'use strict';const ns='http://www.w3.org/2000/svg';const paths={search:[['circle',{cx:10.5,cy:10.5,r:6.5}],['path',{d:'m16 16 4 4'}]],audit:[['path',{d:'m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z'}],['path',{d:'m9 12 2 2 4-4'}]],more:[5,12,19].map(cx=>['circle',{cx,cy:12,r:1.3,class:'r-dot'}]),menu:[['path',{d:'M4 6h16M4 12h16M4 18h16'}]],back:[['path',{d:'m12 5-7 7 7 7M5 12h15'}]],logout:[['path',{d:'M10 4H4v16h6m5-12 5 4-5 4m-7-4h12'}]]};
function icon(name){if(!paths[name])throw new Error('Unknown Royal icon');const s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','r-icon');s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');for(const [tag,attrs] of paths[name]){const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));s.append(n)}return s}
function decorate(button,name,label){button.classList.add('r-control');button.setAttribute('aria-label',label);const t=document.createElement('span');t.className='r-label';t.textContent=label;button.replaceChildren(icon(name),t);return button}
g.da1571Royal=Object.freeze({icon,decorate});})(window);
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
/* Optional explicit renderer helpers for UI.15.7.3. Pure presentation.
   All nodes passed must be real existing CRM nodes or created from real
   renderer data. Never creates sample data, calls an API, or scans the DOM.
   Use only once at construction of each rendered component. */
(function (g) {
  'use strict';
  const doc = () => g.document;
  const isEl = node => node?.nodeType === 1;
  function cls(node, ...names) { if (isEl(node)) node.classList.add(...names); return node; }
  function el(tag, ...names) { return cls(doc().createElement(tag), ...names); }
  const tones = Object.freeze({
    pending:'blue', overdue:'red', completed_on_time:'green', completed_late:'orange',
    zero_on_time:'green', zero_late:'orange', unassigned:'grey', all:'blue'
  });
  function dailyTone(state) { return tones[state] || 'grey'; }
  function statusTone(node, tone) {
    if (!isEl(node)) return;
    if (!['green','orange','red','purple','blue','grey'].includes(tone)) throw Error('Unknown UI tone');
    cls(node,'da1573-status');node.dataset.tone=tone;
  }
  function surface(node, tone) {
    if (!['gold','sky','mint','green','rose','violet','silver'].includes(tone)) throw Error('Unknown surface tone');
    return cls(node,'da1573-surface','da1573-tone-'+tone);
  }
  /* Pair parent contains the actual existing two hero children only (trend/
     other authorised controls can remain as siblings outside it). */
  function overviewPair({parent,verified,deadline,verifiedLabel,verifiedValue,verifiedMeta,deadlineLabel,deadlineValue,deadlineMeta}) {
    if (!isEl(parent)) throw Error('Actual overview pair root required');
    for (const child of [verified,deadline]) {
      if (child && child.parentElement !== parent) throw Error('Pair children must belong to actual parent');
    }
    cls(parent,'da1573-overview-pair');
    cls(verified,'da1573-verified');cls(deadline,'da1573-deadline');
    cls(verifiedLabel,'da1573-overview-label');cls(verifiedValue,'da1573-overview-value');cls(verifiedMeta,'da1573-overview-meta');
    cls(deadlineLabel,'da1573-overview-label');cls(deadlineValue,'da1573-overview-value');cls(deadlineMeta,'da1573-overview-meta');
  }
  function overviewKpis(parent, items) {
    cls(parent,'da1573-overview-kpis');
    for (const {node,label,value,meta,tone} of items) {
      if (!['gold','sky','mint','rose'].includes(tone)) throw Error('Unexpected overview KPI tone');
      if (node?.parentElement!==parent) throw Error('Overview KPI must use real grid child');
      cls(node,'da1573-kpi','da1573-tone-'+tone);cls(label,'da1573-label');cls(value,'da1573-value');cls(meta,'da1573-kpi-meta');
    }
  }
  /* Open layout: use a real summary wrapper built by the caller, before real
     list content. Existing head/controls/metrics must be moved intact during
     renderer construction, not recreated or detached from ongoing updates.
     cardList applies grid only for actual individual-card layout, never
     to an existing desktop table or its horizontal scroll container. */
  function campaignOpen({root,summary,list,cardList=false,items=[]}) {
    if (!isEl(root)||!isEl(summary)||!isEl(list)||summary.parentElement!==root||list.parentElement!==root)
      throw Error('Expected real sibling summary and campaign list');
    cls(root,'da1573-campaign-open');cls(summary,'da1573-campaign-summary');cls(list,'da1573-campaign-list');
    if (cardList) cls(list,'da1573-card-list');
    for (const item of items) cls(item,'da1573-campaign-item');
  }
  /* During openDailyEntry's real renderer, supply the existing six metric
     nodes in exact original order. Each metric object has node,label,value
     and optional trusted icon node from existing icon system, plus optional
     concise display label. Full labels remain accessible via aria-label;
     values (including async nodes) and actions are preserved/moved, not cloned.
     No semantic label changes unless caller explicitly provides shortLabel. */
  function compactDaily({card,head,identity,campaign,customer,platformDeveloper,status,taskState,fields,metrics,actions,openSheet}) {
    if (![card,head,identity,status,fields,actions].every(isEl) || !Array.isArray(metrics) || metrics.length!==6 ||
        metrics.some(m=>![m.node,m.label,m.value].every(isEl)||m.node.parentElement!==fields||
          !m.node.contains(m.label)||!m.node.contains(m.value))) {
      throw Error('Compact monitoring needs six actual metric nodes, existing identity/status/action nodes');
    }
    if (fields.querySelector('.da1573-monitor-group')) throw Error('Daily card already decorated');
    if (campaign?.parentElement===identity) identity.prepend(campaign);
    cls(card,'da1573-monitor-card');cls(head,'da1573-monitor-head');cls(identity,'da1573-monitor-identity');
    cls(campaign,'da1573-campaign-name');cls(customer,'da1573-customer-name');cls(platformDeveloper,'da1573-platform-developer');
    cls(status,'da1573-monitor-badge');status.dataset.tone=dailyTone(taskState);
    const counts=el('div','da1573-monitor-group','da1573-monitor-counts');
    const times=el('div','da1573-monitor-group','da1573-monitor-times');
    metrics.forEach((m,i)=>{
      cls(m.node,'da1573-monitor-metric');cls(m.label,'da1573-metric-label');cls(m.value,'da1573-metric-value');
      if (m.shortLabel) { const original=m.label.textContent; m.label.textContent=m.shortLabel;
        m.label.setAttribute('aria-label',original); }
      if (isEl(m.icon)) m.label.prepend(m.icon);
      (i<3?counts:times).append(m.node);
    });
    if (taskState==='overdue') cls(metrics[5].node,'da1573-delay-red');
    else if (taskState==='completed_late'||taskState==='zero_late') cls(metrics[5].node,'da1573-delay-orange');
    // Keep any real additional fields in original fields; do not silently discard.
    // Existing info-grid class no longer represents six separate outlined cards.
    fields.classList.remove('info-grid');
    cls(fields,'da1573-monitor-fields');
    fields.prepend(counts,times);
    cls(actions,'da1573-monitor-actions');cls(openSheet,'da1573-open-sheet');
  }
  function dailyList(list, cards) {cls(list,'da1573-monitor-list');for(const node of cards)cls(node,'da1573-monitor-card')}
  function dailySummary(grid, items) {
    cls(grid,'da1573-monitor-summary');
    for(const {node,state} of items){cls(node,'da1573-monitor-counter');node.dataset.tone=dailyTone(state)}
  }
  g.da1573UI=Object.freeze({dailyTone,statusTone,surface,overviewPair,overviewKpis,campaignOpen,compactDaily,dailyList,dailySummary});
})(typeof window!=='undefined'?window:globalThis);
/* Android WebView only: ordinary browser chrome needs no fallback inset. */
(() => {
  'use strict';
  const ua = navigator.userAgent || '';
  const bridge = window.Capacitor;
  let nativeAndroid = false;
  try {
    nativeAndroid = !!bridge && typeof bridge.getPlatform === 'function' && bridge.getPlatform() === 'android';
  } catch (_) { /* use WebView UA fallback */ }
  if (nativeAndroid || (/Android/i.test(ua) && /;\s*wv\b/i.test(ua))) {
    document.documentElement.dataset.da1583Native = 'true';
  }
})();
