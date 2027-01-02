/* Digital Adbird CRM — Unified Payment History & Customer Service-Wise Billing
 * Reusable read-only view layer over the unified payment backend.
 * ZERO hardcoded financial values, ZERO write operations, ZERO secret/cookie reads.
 */
(() => {
  'use strict';

  const fmtINR = v => {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };
  const fmtDate = d => (!d ? '—' : /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? String(d).slice(8, 10) + '-' + String(d).slice(5, 7) + '-' + String(d).slice(0, 4) : String(d));
  const fmtStamp = ts => (!ts ? '—' : new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }));
  const textOrDash = v => (v === null || v === undefined || v === '' ? '—' : String(v));

  function el(tag, text = '', cls = '') {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== '' && text !== null && text !== undefined) n.textContent = String(text);
    return n;
  }
  function badge(label, tone = 'grey') { return el('span', label, 'r4c3-badge ' + tone); }
  function btn(label, onClick, cls = 'r4c3-btn') {
    const b = el('button', label, cls);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function metric(label, value) {
    const d = el('div', '', 'r4c3-metric');
    d.append(el('small', label), el('strong', value));
    return d;
  }
  function idPair(customerName, businessName) {
    const wrap = el('div', '', 'r4c3-id-pair');
    const c = el('div', '', 'r4c3-id-box');
    c.append(el('small', 'Customer Name'), el('strong', textOrDash(customerName)));
    const b = el('div', '', 'r4c3-id-box');
    b.append(el('small', 'Business Name'), el('strong', textOrDash(businessName)));
    wrap.append(c, b);
    return wrap;
  }

  function buildTable(headers, rows) {
    const wrap = el('div', '', 'r4c3-table-wrap');
    const tbl = document.createElement('table');
    tbl.className = 'r4c3-table';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    headers.forEach(h => hr.append(el('th', h)));
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const cells of rows) {
      const tr = document.createElement('tr');
      for (const cell of cells) {
        const td = document.createElement('td');
        td.dataset.label = cell.label || '';
        if (cell.cls) td.classList.add(...cell.cls.split(' '));
        if (cell.span) td.classList.add('span-2');
        if (cell.node) td.append(cell.node);
        else td.textContent = textOrDash(cell.val);
        tr.append(td);
      }
      tbody.append(tr);
    }
    tbl.append(thead, tbody);
    wrap.append(tbl);
    return wrap;
  }

  const modalStack = [];
  function stopMediaIn(root) {
    if (!root) return;
    for (const f of root.querySelectorAll('iframe[data-r5-video], iframe')) {
      try { f.src = 'about:blank'; } catch {}
    }
    for (const v of root.querySelectorAll('video, audio')) {
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    }
  }
  function hasDirtyInside(root) {
    if (!root) return null;
    return root.querySelector('form[data-r5-dirty="true"]');
  }
  function confirmDiscardOrSave(dirtyForm, onProceed) {
    if (!dirtyForm || !dirtyForm.isConnected) return onProceed();
    const box = el('div', '', 'r4u-form');
    box.append(el('p', 'You have unsaved changes. Save before closing, discard them, or continue editing?', 'r4c3-note warn'));
    const row = el('div', '', 'r4c3-actions');
    const closePrompt = () => {
      const top = modalStack.at(-1);
      if (top?.isPrompt) closeTopModal(true);
    };
    row.append(
      btn('Save', () => {
        closePrompt();
        try { dirtyForm.requestSubmit(); } catch {}
      }, 'r4c3-btn primary'),
      btn('Discard', () => {
        dirtyForm.dataset.r5Dirty = 'false';
        closePrompt();
        onProceed();
      }, 'r4c3-btn danger'),
      btn('Continue Editing', () => closePrompt(), 'r4c3-btn')
    );
    box.append(row);
    openModal('Unsaved Changes', box, { level: 4, isPrompt: true });
  }
  function closeTopModal(force = false) {
    const top = modalStack.at(-1);
    if (!top) return false;
    const dirty = !force && !top.isPrompt ? hasDirtyInside(top.dlg) : null;
    if (dirty) {
      confirmDiscardOrSave(dirty, () => closeTopModal(true));
      return true;
    }
    modalStack.pop();
    stopMediaIn(top.dlg);
    try { top.dlg.close(); } catch {}
    return true;
  }
  function openModal(title, contentNode, opts = {}) {
    const isNested = opts.level === 4 || modalStack.length > 0;
    const id = isNested ? 'r5NestedDialog' : 'r4c3Dialog';
    let dlg = document.getElementById(id);
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = id;
      dlg.className = 'r4c3-dialog' + (isNested ? ' r5-nested-dialog' : '');
      const head = el('div', '', 'r4c3-dialog-head');
      const h = el('h3', '', '');
      h.id = id + 'Title';
      const close = btn('✕', () => closeTopModal(false), 'r4c3-btn');
      close.setAttribute('aria-label', 'Close');
      head.append(h, close);
      const body = el('div', '', 'r4c3-dialog-body');
      body.id = id + 'Body';
      dlg.append(head, body);
      dlg.addEventListener('cancel', e => {
        e.preventDefault();
        closeTopModal(false);
      });
      dlg.addEventListener('close',()=>{if(dlg.open)return;const i=modalStack.findIndex(x=>x.dlg===dlg);if(i>=0){modalStack.splice(i,1);stopMediaIn(dlg);}});
      document.body.append(dlg);
    }
    document.getElementById(id + 'Title').textContent = title;
    if ((title === 'Add First Payment' || title === 'Add Payment') && contentNode.classList.contains('r4u-form')) {
      dlg.dataset.ap2Modal = title === 'Add First Payment' ? '3' : '4';
      const h=dlg.querySelector('.r4c3-dialog-head');h.classList.add('ap2-top');
      h.querySelector('h3').classList.add('ap2-heading');
      const close=h.querySelector('button');close.classList.add('ap2-close');
      h.querySelector('.ap2-topmark')?.remove();
      const wallet=window.daReferenceIcons?.create('wallet'),x=window.daReferenceIcons?.create('x');
      if(wallet){const mark=el('span','','ap2-topmark');mark.append(wallet);h.prepend(mark);}
      if(x)close.replaceChildren(x);
      dlg.querySelector('.r4c3-dialog-body').classList.add('ap2-body');
    } else if(dlg.dataset.ap2Modal){
      delete dlg.dataset.ap2Modal;
      const h=dlg.querySelector('.r4c3-dialog-head');h?.querySelector('.ap2-topmark')?.remove();
      h?.classList.remove('ap2-top');h?.querySelector('h3')?.classList.remove('ap2-heading');
      const close=h?.querySelector('button');if(close){close.classList.remove('ap2-close');close.textContent='✕';}
      dlg.querySelector('.r4c3-dialog-body')?.classList.remove('ap2-body');
    }
    document.getElementById(id + 'Body').replaceChildren(contentNode);
    const entry = { dlg, isPrompt: !!opts.isPrompt, level: isNested ? 4 : 3 };
    if (!modalStack.some(x => x.dlg === dlg)) {
      modalStack.push(entry);
      try { history.pushState({ daR5Modal: entry.level }, ''); } catch {}
    } else {
      const idx = modalStack.findIndex(x => x.dlg === dlg);
      if (idx >= 0) modalStack[idx] = entry;
    }
    if (!dlg.open) dlg.showModal();
    return dlg;
  }
  function trackDirty(form) {
    if (!form) return form;
    form.dataset.r5Dirty = 'false';
    const mark = () => { form.dataset.r5Dirty = 'true'; };
    form.addEventListener('input', mark);
    form.addEventListener('change', mark);
    form.addEventListener('submit', () => { form.dataset.r5Dirty = 'false'; });
    return form;
  }
  function handleBack() {
    if (modalStack.length) {
      closeTopModal(false);
      return true;
    }
    return false;
  }
  function handlePopstate(event) {
    if (modalStack.length) {
      closeTopModal(false);
      return true;
    }
    return false;
  }
  function hasDirtyPage(){return !!document.querySelector('#coreBody form[data-r5-dirty="true"]');}
  let dirtyDecision=null;
  function confirmLeaveDirty(onProceed) {
    const dirty = document.querySelector('#coreBody form[data-r5-dirty="true"]');
    if (!dirty) return true;
    if (dirtyDecision) return false;
    const actor=host.getUser()?.id;
    dirtyDecision=r53Confirm('You have unsaved changes. Leave without saving?','Unsaved changes','Discard');
    dirtyDecision.then(ok=>{
      dirtyDecision=null;
      if(!ok||!dirty.isConnected||host.getUser()?.id!==actor)return;
      dirty.dataset.r5Dirty='false';onProceed?.();
    },()=>{dirtyDecision=null;});
    return false;
  }

  function drawChart(points, label) {
    const wrap = el('div', '', 'r4c3-chart');
    if (!Array.isArray(points) || !points.length) {
      wrap.append(el('div', 'No verified receipts in the selected date range.', 'r4c3-empty'));
      return wrap;
    }
    let acc = 0;
    const cum = points.map(p => ({ date: p.date, val: (acc += Number(p.verified_amount || 0)) }));
    const maxV = Math.max(acc, 1);
    const W = 440, H = 155, ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const mk = (t, a, txt) => {
      const n = document.createElementNS(ns, t);
      Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v)));
      if (txt) n.textContent = txt;
      svg.append(n);
    };
    const x = i => 56 + (cum.length > 1 ? (i / (cum.length - 1)) * 366 : 183);
    const y = v => 126 - (v / maxV) * 102;
    for (const f of [0, 0.5, 1]) {
      const yy = y(maxV * f);
      mk('line', { x1: 56, x2: 422, y1: yy, y2: yy, stroke: 'rgba(180,198,255,0.22)', 'stroke-width': 1 });
      mk('text', { x: 48, y: yy + 4, 'text-anchor': 'end', fill: 'currentColor', 'font-size': 10 }, new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(maxV * f));
    }
    const pts = cum.map((p, i) => `${x(i).toFixed(1)},${y(p.val).toFixed(1)}`).join(' ');
    mk('polygon', { points: `56,126 ${pts} ${x(cum.length - 1).toFixed(1)},126`, fill: '#35c28d', 'fill-opacity': 0.22 });
    mk('polyline', { points: pts, fill: 'none', stroke: '#62ebb2', 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
    mk('circle', { cx: x(cum.length - 1).toFixed(1), cy: y(acc).toFixed(1), r: 3.5, fill: '#b8ffda' });
    mk('text', { x: 56, y: 146, 'text-anchor': 'start', fill: 'currentColor', 'font-size': 10 }, fmtDate(cum[0].date).slice(0, 5));
    mk('text', { x: 422, y: 146, 'text-anchor': 'end', fill: 'currentColor', 'font-size': 10 }, fmtDate(cum[cum.length - 1].date).slice(0, 5));
    wrap.append(svg);
    return wrap;
  }

  function istToday() {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  function shiftDate(iso, days) {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function roleInfo(user) {
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('ADMIN');
    const isRM = !isAdmin && roles.includes('RM');
    const isDev = !isAdmin && !isRM && (roles.includes('PRIMARY_DEV') || roles.includes('MAJOR_DEV'));
    return { roles, isAdmin, isRM, isDev, isSuperEdit:roles.includes('SUPER_ADMIN')&&user?.superEditMode===true, isAudit: user?.auditMode === true };
  }

  // ---------------------------------------------------------------------------
  // Host Bridge
  // ---------------------------------------------------------------------------
  let host = null;
  let seq = 0;

  function configure(h) { host = h; }

  const viewsCall = (op, data = {}, signal) => host.api('r4_payment_views', { op, data }, signal).then(x => x.result);
  const payCall = (op, data = {}, signal) => host.api('r4_payments', { op, data }, signal).then(x => x.result);
  const foundCall = (op, data = {}, signal) => host.api('r4_foundation', { op, data }, signal).then(x => x.result);
  const r5Call = (op, data = {}, signal) => host.api('r5', { op, data }, signal).then(x => x.result);

  // Attach horizontal mouse-drag scrolling (desktop) without accidental text selection
  function bindTabScroll(strip) {
    let down = false, startX = 0, startScroll = 0, moved = false;
    strip.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startScroll = strip.scrollLeft;
    });
    strip.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) {
        moved = true;
        strip.classList.add('dragging');
      }
      if (moved) strip.scrollLeft = startScroll - dx;
    });
    const end = () => {
      down = false;
      strip.classList.remove('dragging');
    };
    strip.addEventListener('pointerup', end);
    strip.addEventListener('pointercancel', end);
    strip.addEventListener('pointerleave', end);
    strip.addEventListener('click', e => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    }, true);
  }

  // ---------------------------------------------------------------------------
  // Reusable Payment History & Service-Wise Billing Views
  // ---------------------------------------------------------------------------
  function open(tab = null, params = {}) {
    if (!host) return;
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin && !r.isRM && !r.isDev) {
      host.showMessage('Payment details are unavailable for this account.');
      return;
    }
    const defaultTab = r.isAdmin ? 'overview' : r.isRM ? 'overdue' : 'dev_services';
    const activeTab = tab || defaultTab;

    const tabs = r.isAdmin
      ? [['overview', 'Overview'], ['billing', 'Customer Billing'], ['overdue', 'Amount Due'], ['renewals', 'Renewals'], ['promises', 'Promises'], ['history', 'Payment History']]
      : r.isRM
        ? [['overdue', 'Assigned Overdue'], ['renewals', 'Renewals'], ['promises', 'Promises']]
        : [['dev_services', 'Assigned Services']];

    if(!tab&&host.renderSectionMenu&&tabs.length>1){
      ++seq;host.enterRoute('r4-menu',()=>open(null,params));host.showCore();
      host.getCoreBody().replaceChildren(host.renderSectionMenu('Payment History',tabs.map(([k,label])=>({label,open:()=>open(k,params),icon:'wallet'}))));
      return;
    }
    if (activeTab !== 'customer_detail' && !tabs.some(([k]) => k === activeTab)) {
      return open(defaultTab, params);
    }

    const visitId = ++seq;
    const isAlive = () => visitId === seq && container.isConnected;

    host.enterRoute('r4-' + activeTab + (params.customerId ? ':' + params.customerId : ''), () => open(activeTab, params));
    host.showCore();
    const root = host.getCoreBody();
    const container = el('div', '', 'r4c3-root');
    root.replaceChildren(container);

    const head = el('div', '', 'r4c3-head');
    const titleBox = el('div');
    titleBox.append(
      el('h1', r.isDev ? 'Assigned Services Status' : 'Payment History', 'r4c3-title'),
      el('p', r.isAudit ? 'Read-only Audit Mode' : r.isDev ? 'Work eligibility status only' : r.isRM ? 'Assigned customers only · Receipt details restricted' : 'Service-wise billing & payment records', 'r4c3-sub')
    );
    const hActs = el('div', '', 'r4c3-actions');
    hActs.append(btn('Refresh', () => open(activeTab, params), 'r4c3-btn r4c3-refresh'));
    head.append(titleBox, hActs);
    container.append(head);

    if (tabs.length > 1 && !host.renderSectionMenu) {
      const strip = el('div', '', 'r4c3-tabs');
      strip.setAttribute('role', 'navigation');
      strip.setAttribute('aria-label', 'Payment History sections');
      let activeBtn = null;
      for (const [k, label] of tabs) {
        const tb = btn(label, () => open(k), 'r4c3-tab');
        if (k === activeTab) {
          tb.setAttribute('aria-current', 'page');
          activeBtn = tb;
        }
        strip.append(tb);
      }
      bindTabScroll(strip);
      container.append(strip);
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ inline: 'center', block: 'nearest' });
      }
    }

    const body = el('div', '', 'r4c3-root');
    body.append(el('div', 'Loading payment records…', 'r4c3-empty'));
    container.append(body);

    const showError = err => {
      if (!isAlive()) return;
      body.replaceChildren(
        el('div', err?.message || 'Unable to load payment data.', 'r4c3-note err'),
        btn('Retry', () => open(activeTab, params), 'r4c3-btn primary')
      );
    };

    if (activeTab === 'overview') return loadOverview(body, isAlive, params).catch(showError);
    if (activeTab === 'billing') return loadBilling(body, isAlive, params).catch(showError);
    if (activeTab === 'overdue') return loadOverdue(body, isAlive, r).catch(showError);
    if (activeTab === 'renewals') return loadRenewals(body, isAlive, r).catch(showError);
    if (activeTab === 'promises') return loadPromises(body, isAlive, r).catch(showError);
    if (activeTab === 'history') return loadHistory(body, isAlive, params).catch(showError);
    if (activeTab === 'dev_services') return loadDevServices(body, isAlive).catch(showError);
    if (activeTab === 'customer_detail') return loadCustomerDetail(body, isAlive, params, r).catch(showError);
  }

  // ---------------------------------------------------------------------------
  // A. Overview
  // ---------------------------------------------------------------------------
  async function loadOverview(body, isAlive, params) {
    const days = Number(params.days || 30);
    const toDate = istToday();
    const fromDate = shiftDate(toDate, -(days - 1));
    const [ov, audit] = await Promise.all([
      viewsCall('overview_summary', { from_date: fromDate, to_date: toDate }),
      foundCall('audit_summary', {}).catch(() => null)
    ]);
    if (!isAlive()) return;
    body.replaceChildren();

    const controls = el('div', '', 'r4c3-toolbar');
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Collection period');
    for (const [v, l] of [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 365 days']]) {
      const o = el('option', l); o.value = String(v); if (v === days) o.selected = true; sel.append(o);
    }
    sel.addEventListener('change', () => open('overview', { days: Number(sel.value) }));
    controls.append(sel, badge(`Email Dispatch: ${ov.email_dispatch_enabled ? 'ON' : 'OFF'}`, ov.email_dispatch_enabled ? 'green' : 'grey'));
    body.append(controls);

    const kpis = el('div', '', 'r4c3-kpi-grid');
    const add = (label, val, sub, tone, target) => {
      const b = el('button', '', 'r4c3-kpi');
      b.type = 'button';
      b.dataset.tone = tone;
      b.append(el('span', label, 'r4c3-kpi-label'), el('strong', val, 'r4c3-kpi-val'), el('span', sub, 'r4c3-kpi-sub'));
      if (target) b.addEventListener('click', () => open(target));
      else b.disabled = true;
      kpis.append(b);
    };
    const pc = ov.period_collection || {};
    const cb = ov.current_balances || {};
    const pv = ov.pending_verification || {};
    const uv = ov.unallocated_verified || {};
    add('Verified Payment', fmtINR(pc.verified_received_total), `Last ${days}d (${pc.verified_receipt_count ?? 0} receipts)`, 'green', 'history');
    add('Total Pending Payment', fmtINR(cb.total_outstanding), 'Current balance due', 'violet', 'overdue');
    add('Overdue Payments', fmtINR(cb.overdue_total), 'Past original due date', 'red', 'overdue');
    add('Due Today', fmtINR(cb.due_today_total), fmtDate(ov.as_of_date), 'sky', 'overdue');
    add('Pending Verification', fmtINR(pv.total), `${pv.count ?? 0} awaiting bank check`, 'orange', 'history');
    add('Payments Awaiting Allocation', fmtINR(uv.total), `${uv.count ?? 0} ready to allocate`, 'mint', 'history');
    body.append(kpis);

    // Total Payment Summary (no double-counting)
    const gc = ov.canonical_cash_global || {};
    const leg = gc.legacy_and_intake || audit?.canonical_cash || {};
    const recon = el('section', '', 'r4c3-card');
    recon.append(el('h3', 'Total Payment Summary'));
    const rm = el('div', '', 'r4c3-metrics');
    rm.append(
      metric('Existing Recorded', fmtINR(leg.unlinked_legacy_total)),
      metric('Advance Verified', fmtINR(leg.intake_verified_total)),
      metric('Excluded Linked', fmtINR(leg.linked_intake_tx_excluded_total)),
      metric('New Direct Verified', fmtINR(gc.r4_direct_verified_total)),
      metric('Total Verified Collection', fmtINR(gc.combined_non_double_counted_total))
    );
    recon.append(rm, el('p', 'Period collections are separate from live balances. Pending verification, cancelled entries, and allocations are never double-counted.', 'r4c3-sub'));
    body.append(recon);

    const chartCard = el('section', '', 'r4c3-card');
    chartCard.append(el('h3', 'Verified Collection Trend'), drawChart(ov.collection_trend, 'Cumulative verified collection trend'));
    body.append(chartCard);
  }

  // ---------------------------------------------------------------------------
  // B. Customer Billing List
  // ---------------------------------------------------------------------------
  async function loadBilling(body, isAlive, params) {
    const status = params.status || 'all';
    const search = params.search || '';
    const offset = Number(params.offset || 0);
    const res = await viewsCall('customers_billing_list', { status, search, limit: 50, offset });
    if (!isAlive()) return;
    body.replaceChildren();

    const bar = el('div', '', 'r4c3-toolbar');
    const inp = document.createElement('input');
    inp.type = 'search'; inp.placeholder = 'Search customer or business…'; inp.value = search;
    const go = btn('Search', () => open('billing', { status, search: inp.value.trim(), offset: 0 }), 'r4c3-btn primary');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    bar.append(inp, go);
    body.append(bar);

    const chips = el('div', '', 'r4c3-chips');
    for (const [k, l] of [['all', 'All'], ['paid', 'Paid'], ['partial', 'Partial'], ['unpaid', 'Unpaid'], ['overdue', 'Overdue'], ['pending_verify', 'Pending Verify']]) {
      const c = btn(l, () => open('billing', { status: k, search: inp.value.trim(), offset: 0 }), 'r4c3-chip');
      c.setAttribute('aria-pressed', String(k === status));
      chips.append(c);
    }
    body.append(chips);

    const rows = res.rows || [];
    if (!rows.length) {
      body.append(el('div', 'No service-wise billing records match this filter yet.', 'r4c3-empty'));
      return;
    }

    body.append(buildTable(['Customer', 'Business', 'Billed', 'Verified Rcvd', 'Allocated', 'Amount Due', 'Overdue', 'Services', 'Status', 'Action'], rows.map(row => [
      { label: 'Customer', val: row.display_name, span: true },
      { label: 'Business', val: row.business_name },
      { label: 'Billed', val: fmtINR(row.billed), cls: 'num' },
      { label: 'Verified Rcvd', val: fmtINR(row.verified_received), cls: 'num' },
      { label: 'Allocated', val: fmtINR(row.allocated), cls: 'num' },
      { label: 'Amount Due', val: fmtINR(row.outstanding), cls: 'num' },
      { label: 'Overdue', val: fmtINR(row.overdue), cls: 'num' },
      { label: 'Services', val: `${row.active_services} / ${row.total_services}` },
      { label: 'Status', node: badge(String(row.payment_status || '').toUpperCase(), row.payment_status === 'paid' ? 'green' : row.payment_status === 'overdue' ? 'red' : row.payment_status === 'partial' ? 'orange' : 'sky') },
      { label: 'Action', node: btn('Service Billing', () => open('customer_detail', { customerId: row.customer_id, displayName: row.display_name, businessName: row.business_name }), 'r4c3-btn primary'), span: true }
    ])));

    const pager = el('div', '', 'r4c3-actions');
    if (offset > 0) pager.append(btn('Previous', () => open('billing', { status, search, offset: Math.max(0, offset - 50) })));
    if (offset + rows.length < Number(res.total || 0)) pager.append(btn('Next', () => open('billing', { status, search, offset: offset + 50 })));
    if (pager.childElementCount) body.append(pager);
  }

  // ---------------------------------------------------------------------------
  // C. Outstanding & Overdue (Admin & Assigned RM)
  // ---------------------------------------------------------------------------
  async function loadOverdue(body, isAlive, r) {
    const rows = await payCall('list_overdue', {});
    if (!isAlive()) return;
    body.replaceChildren();
    if (r.isRM) body.append(el('div', 'RM scope: assigned customers only. Receipt metadata, bank details, and UTRs are redacted server-side.', 'r4c3-note'));
    if (!Array.isArray(rows) || !rows.length) {
      body.append(el('div', 'No overdue billing periods found.', 'r4c3-empty'));
      return;
    }
    body.append(buildTable(['Service', 'Period', 'Due Date', 'Remaining', 'Active Promise', 'Action'], rows.map(row => [
      { label: 'Service', val: row.short_code, span: true },
      { label: 'Period', val: row.sequence_no === 0 ? 'One-Time' : 'Month ' + row.sequence_no },
      { label: 'Due Date', val: fmtDate(row.due_date) },
      { label: 'Remaining', val: fmtINR(row.remaining), cls: 'num' },
      { label: 'Active Promise', val: fmtDate(row.active_promise) },
      { label: 'Action', node: btn('Customer Billing', () => open('customer_detail', { customerId: row.customer_id }), 'r4c3-btn'), span: true }
    ])));
  }

  // ---------------------------------------------------------------------------
  // D. Upcoming Renewals
  // ---------------------------------------------------------------------------
  async function loadRenewals(body, isAlive, r) {
    const res = await viewsCall('list_upcoming_renewals', { days_ahead: 30, include_overdue: true, limit: 50, offset: 0 });
    if (!isAlive()) return;
    body.replaceChildren();
    if (r.isRM) body.append(el('div', 'RM scope: assigned customers only.', 'r4c3-note'));
    const rows = res.rows || [];
    if (!rows.length) {
      body.append(el('div', 'No upcoming monthly renewals in the next 30 days.', 'r4c3-empty'));
      return;
    }
    body.append(buildTable(['Customer', 'Service', 'Package', 'Current Fee', 'Next Fee', 'Next Due', 'Promise', 'Status', 'Action'], rows.map(row => [
      { label: 'Customer', val: row.customer_name, span: true },
      { label: 'Service', val: `${row.short_code} · ${row.instance_label}` },
      { label: 'Package', node: badge(`${row.package_code || '—'} · ${row.package_mode || '—'}`, row.package_mode === 'COMBINED' ? 'violet' : 'sky') },
      { label: 'Current Fee', val: fmtINR(row.agreed_amount), cls: 'num' },
      { label: 'Next Fee', val: row.next_month_amount ? `${fmtINR(row.next_month_amount)} (M${row.fee_effective_month})` : 'Same' },
      { label: 'Next Due', val: row.held ? 'On Hold' : fmtDate(row.next_due_date) },
      { label: 'Promise', val: fmtDate(row.active_promise_date) },
      { label: 'Status', node: badge(row.held ? 'HELD' : row.service_state, row.held ? 'violet' : row.service_state === 'ACTIVE' ? 'green' : 'grey') },
      { label: 'Action', node: btn('View', () => open('customer_detail', { customerId: row.customer_id, displayName: row.customer_name, businessName: row.business_name }), 'r4c3-btn'), span: true }
    ])));
  }

  // ---------------------------------------------------------------------------
  // E. Payment Promises
  // ---------------------------------------------------------------------------
  async function loadPromises(body, isAlive, r) {
    const res = await viewsCall('promises_list', { limit: 50, offset: 0 });
    if (!isAlive()) return;
    body.replaceChildren();
    if (r.isRM) body.append(el('div', 'RM scope: assigned customers only.', 'r4c3-note'));
    const rows = res.rows || [];
    if (!rows.length) {
      body.append(el('div', 'No payment promises recorded.', 'r4c3-empty'));
      return;
    }
    body.append(buildTable(['Customer', 'Service', 'Remaining', 'Promise Date', 'Original Due', 'Kind', 'Status', 'Remarks'], rows.map(row => [
      { label: 'Customer', val: row.customer_name, span: true },
      { label: 'Service', val: `${row.short_code} · ${row.instance_label}` },
      { label: 'Remaining', val: fmtINR(row.remaining_balance), cls: 'num' },
      { label: 'Promise Date', val: fmtDate(row.promise_date) },
      { label: 'Original Due', val: fmtDate(row.original_due_date) },
      { label: 'Kind', val: String(row.promise_kind || '').replaceAll('_', ' ') },
      { label: 'Status', node: badge(row.status, row.status === 'FULFILLED' ? 'green' : row.status === 'BROKEN' ? 'red' : row.status === 'ACTIVE' ? 'orange' : 'grey') },
      { label: 'Remarks', val: `${row.reason} (${textOrDash(row.created_by_name)})`, span: true }
    ])));
  }

  // ---------------------------------------------------------------------------
  // F. Read-Only Payment History
  // ---------------------------------------------------------------------------
  async function loadHistory(body, isAlive, params) {
    const search = params.search || '';
    const ver = params.ver || '';
    const unalloc = params.unalloc === true;
    const offset = Number(params.offset || 0);
    const res = await viewsCall('receipts_list', {
      search,
      ...(ver ? { verification_state: ver } : {}),
      unallocated_only: unalloc,
      limit: 50,
      offset
    });
    if (!isAlive()) return;
    body.replaceChildren();

    const bar = el('div', '', 'r4c3-toolbar');
    const inp = document.createElement('input');
    inp.type = 'search'; inp.placeholder = 'Search customer, business, or UTR…'; inp.value = search;
    const vSel = document.createElement('select');
    vSel.setAttribute('aria-label', 'Payment status');
    for (const [k, l] of [['', 'All Payment Status'], ['VERIFIED', 'Verified Payment'], ['PENDING', 'Pending Verification'], ['VOID', 'Cancelled Entry']]) {
      const o = el('option', l); o.value = k; if (k === ver) o.selected = true; vSel.append(o);
    }
    const go = btn('Apply', () => open('history', { search: inp.value.trim(), ver: vSel.value, unalloc, offset: 0 }), 'r4c3-btn primary');
    const uBtn = btn(unalloc ? 'Unassigned Payments Only ✓' : 'Unassigned Payments Only', () => open('history', { search: inp.value.trim(), ver: vSel.value, unalloc: !unalloc, offset: 0 }), 'r4c3-chip');
    uBtn.setAttribute('aria-pressed', String(unalloc));
    bar.append(inp, vSel, uBtn, go);
    body.append(bar);

    const rows = res.rows || [];
    if (!rows.length) {
      body.append(el('div', 'No service-wise payment receipts match the selected filters yet.', 'r4c3-empty'));
      return;
    }

    const verLabel = v => v === 'VERIFIED' ? 'Verified Payment' : v === 'PENDING' ? 'Pending Verification' : v === 'VOID' ? 'Cancelled Entry' : textOrDash(v);
    body.append(buildTable(['Customer', 'Amount', 'Mode / Account', 'Reference', 'Status', 'Allocated', 'Date', 'Flags', 'Action'], rows.map(row => {
      const b = row.balance || {};
      const flags = el('div', '', 'r4c3-actions');
      if (row.has_pending_correction) flags.append(badge('CORRECTION PENDING', 'orange'));
      if (row.has_proof) flags.append(badge('PROOF', 'sky'));
      if (!flags.childElementCount) flags.append(el('span', '—'));
      return [
        { label: 'Customer', val: `${row.customer_name} (${textOrDash(row.business_name)})`, span: true },
        { label: 'Amount', val: fmtINR(row.canonical_amount), cls: 'num' },
        { label: 'Mode / Account', val: `${textOrDash(row.payment_method)} · ${textOrDash(row.receiving_account_label || row.receiving_account_code)}` },
        { label: 'Ref', val: row.transaction_ref },
        { label: 'Status', node: badge(verLabel(row.verification_state), row.verification_state === 'VERIFIED' ? 'green' : row.verification_state === 'PENDING' ? 'orange' : 'red') },
        { label: 'Allocated', val: row.verification_state === 'VERIFIED' ? `${fmtINR(b.allocated)} / ${fmtINR(row.canonical_amount)}` : '—' },
        { label: 'Date', val: fmtDate(row.received_date) },
        { label: 'Flags', node: flags },
        { label: 'Action', node: btn('Details', () => openReceiptDetail(row.canonical_receipt_id)), span: true }
      ];
    })));
  }

  async function openReceiptDetail(receiptId) {
    const snap = await payCall('receipt_detail', { canonical_receipt_id: receiptId });
    const box = el('div', '', 'r4c3-detail-list');
    const c = snap.canonical || {}, d = snap.details || {}, b = snap.balance || {};
    const statusText = c.verification_state === 'VERIFIED' ? 'Verified Payment' : c.verification_state === 'PENDING' ? 'Pending Verification' : c.verification_state === 'VOID' ? 'Cancelled Entry' : textOrDash(c.verification_state);
    const m = el('div', '', 'r4c3-metrics');
    m.append(
      metric('Receipt Amount', fmtINR(c.canonical_amount)),
      metric('Allocated', fmtINR(b.allocated)),
      metric('Awaiting Allocation', fmtINR(b.remaining)),
      metric('Status', statusText)
    );
    box.append(
      m,
      el('p', `Date: ${fmtDate(c.received_date)} · Mode: ${textOrDash(d.payment_method)} · Ref: ${textOrDash(d.transaction_ref)}`),
      el('p', `GST: ${textOrDash(d.gst_type)} · Taxable: ${d.taxable_amount != null ? fmtINR(d.taxable_amount) : '—'} · Tax: ${d.gst_amount != null ? fmtINR(d.gst_amount) : '—'}`),
      el('h4', 'Service Allocations')
    );
    const allocs = snap.allocations || [];
    if (!allocs.length) box.append(el('div', 'No allocations recorded yet.', 'r4c3-empty'));
    else for (const a of allocs) {
      box.append(el('div', `${a.is_reversal ? 'REVERSAL ' : ''}${fmtINR(a.amount)} · ${textOrDash(a.reason)} · ${fmtStamp(a.allocated_at)}`, 'r4c3-card'));
    }
    openModal('Receipt Details (Read-Only)', box);
  }

  // ---------------------------------------------------------------------------
  // G. Developer Assigned Services (Zero Financial Exposure)
  // ---------------------------------------------------------------------------
  async function loadDevServices(body, isAlive) {
    const res = await viewsCall('developer_services_list', { limit: 50, offset: 0 });
    if (!isAlive()) return;
    body.replaceChildren();
    const rows = res.rows || [];
    if (!rows.length) {
      body.append(el('div', 'No active services assigned to your developer login.', 'r4c3-empty'));
      return;
    }
    const grid = el('div', '', 'r4c3-grid-2');
    for (const s of rows) {
      const card = el('article', '', 'r4c3-svc');
      card.append(
        idPair(s.customer_name, s.business_name),
        el('div', `${s.short_code} · ${s.instance_label}`, 'r4c3-svc-title')
      );
      const flags = el('div', '', 'r4c3-actions');
      flags.append(
        badge(`Advance Verified: ${s.advance_verified ? 'YES' : 'NO'}`, s.advance_verified ? 'green' : 'red'),
        badge(`Full First Paid: ${s.full_first_paid ? 'YES' : 'NO'}`, s.full_first_paid ? 'green' : 'orange'),
        badge(`Live: ${s.original_live ? fmtDate(s.original_live) : 'Not Live'}`, s.original_live ? 'green' : 'sky'),
        badge(`Held: ${s.held ? 'YES' : 'NO'}`, s.held ? 'violet' : 'grey')
      );
      card.append(flags);
      grid.append(card);
    }
    body.append(grid);
  }

  // ---------------------------------------------------------------------------
  // Shared Customer Service-Wise Billing Renderer
  // ---------------------------------------------------------------------------
  async function loadCustomerDetail(body, isAlive, params, r) {
    if (!params.customerId) {
      body.replaceChildren(el('div', 'Missing customer identifier.', 'r4c3-note err'));
      return;
    }
    const ledger = await payCall('customer_ledger', { customer_id: params.customerId });
    if (!isAlive()) return;
    body.replaceChildren();
    body.append(renderLedgerView(ledger, params, r));
  }

  function renderLedgerView(ledger, meta, r) {
    const wrap = el('div', '', 'r4c3-root');
    if (meta.displayName || meta.businessName) {
      wrap.append(idPair(meta.displayName, meta.businessName));
    }
    if (ledger.common_rm?.name) {
      wrap.append(el('div', `Assigned RM: ${ledger.common_rm.name}`, 'r4c3-sub'));
    }
    if (r.isRM) {
      wrap.append(el('div', 'RM view: service fees and balances shown; receipt records are redacted server-side.', 'r4c3-note'));
    }

    const services = Array.isArray(ledger.services) ? ledger.services : [];
    const packages = Array.isArray(ledger.packages) ? ledger.packages : [];
    const receipts = Array.isArray(ledger.receipts) ? ledger.receipts : [];

    // Do NOT show misleading ₹0 balances when service-wise billing is not yet initialized.
    if (!services.length && !receipts.length) {
      wrap.append(
        el('div', 'Service-wise billing setup is pending for this customer. Existing services, assignments, and payment records remain intact above. No zero balance or paid status is implied.', 'r4c3-note warn')
      );
      return wrap;
    }

    // Summary KPIs from verified service-wise billing data only
    const totalFee = services.reduce((s, x) => s + Number(x.first_balance?.fee || x.agreed_amount || 0), 0);
    const totalRcvd = services.reduce((s, x) => s + Number(x.first_balance?.received || 0), 0);
    const totalRem = services.reduce((s, x) => s + Number(x.first_balance?.remaining || 0), 0);
    const verifiedCash = receipts.filter(x => x.canonical?.verification_state === 'VERIFIED').reduce((s, x) => s + Number(x.canonical?.canonical_amount || 0), 0);
    const unalloc = receipts.filter(x => x.canonical?.verification_state === 'VERIFIED').reduce((s, x) => s + Number(x.balance?.remaining || 0), 0);

    const kpis = el('div', '', 'r4c3-kpi-grid');
    const stat = (lbl, val, sub, tone) => {
      const k = el('div', '', 'r4c3-kpi static');
      k.dataset.tone = tone;
      k.append(el('span', lbl, 'r4c3-kpi-label'), el('strong', val, 'r4c3-kpi-val'), el('span', sub, 'r4c3-kpi-sub'));
      kpis.append(k);
    };
    stat('First-Period Fee', fmtINR(totalFee), `${services.length} service instance(s)`, 'sky');
    stat('Verified Allocated', fmtINR(totalRcvd), 'Allocated to services', 'green');
    stat('First Balance Due', fmtINR(totalRem), 'Independent per service', 'violet');
    if (r.isAdmin) {
      stat('Verified Receipts', fmtINR(verifiedCash), `${receipts.length} receipt(s)`, 'mint');
      stat('Awaiting Allocation', fmtINR(unalloc), 'Not double-counted', 'orange');
    }
    wrap.append(kpis);

    if (!services.length) {
      wrap.append(el('div', 'No service instances configured for this customer yet.', 'r4c3-empty'));
    } else {
      const grid = el('div', '', 'r4c3-grid-2');
      for (const s of services) {
        const fb = s.first_balance || {};
        const fee = Number(fb.fee || s.agreed_amount || 0);
        const rcvd = Number(fb.received || 0);
        const rem = Number(fb.remaining || 0);
        const payTone = s.held ? 'HELD' : fee > 0 && rem === 0 ? 'PAID' : rcvd > 0 ? 'PARTIAL' : 'UNPAID';
        const card = el('article', '', 'r4c3-svc');
        card.dataset.pay = payTone;

        const sh = el('div', '', 'r4c3-svc-head');
        const st = el('div');
        st.append(el('div', `${s.short_code} · ${s.instance_label}`, 'r4c3-svc-title'), el('div', `${s.category} · ${String(s.billing_type || '').replaceAll('_', ' ')}`, 'r4c3-sub'));
        const bg = el('div', '', 'r4c3-actions');
        bg.append(badge(payTone, payTone === 'PAID' ? 'green' : payTone === 'PARTIAL' ? 'orange' : payTone === 'HELD' ? 'violet' : 'sky'), badge(s.state, s.state === 'ACTIVE' ? 'green' : 'grey'));
        sh.append(st, bg);
        card.append(sh);

        const m = el('div', '', 'r4c3-metrics');
        m.append(
          metric('Agreed Fee', fmtINR(s.agreed_amount)),
          metric('Allocated Paid', fmtINR(rcvd)),
          metric('First Balance', fmtINR(rem)),
          metric('Next Due', s.held ? 'On Hold' : fmtDate(s.next_due_date))
        );
        card.append(m);

        const prog = document.createElement('progress');
        prog.className = 'r4c3-progress';
        prog.max = 100;
        prog.value = fee > 0 ? Math.min(100, Math.round((rcvd / fee) * 100)) : 0;
        card.append(prog);

        if (s.next_month_amount) {
          card.append(el('div', `Scheduled future fee: ${fmtINR(s.next_month_amount)} effective Month ${s.fee_effective_month} (frozen period unchanged).`, 'r4c3-note'));
        }
        card.append(el('div', '', 'r4c3-actions'));
        card.lastChild.append(btn('Service Details', () => openServiceDetailModal(s.id, r)));
        grid.append(card);
      }
      wrap.append(grid);
    }

    if (packages.length) {
      const pc = el('section', '', 'r4c3-card');
      pc.append(el('h3', 'Billing Packages'));
      pc.append(buildTable(['Package', 'Mode', 'Kind', 'Month', 'Next Due'], packages.map(p => [
        { label: 'Package', val: p.package_code },
        { label: 'Mode', node: badge(p.mode, p.mode === 'COMBINED' ? 'violet' : 'sky') },
        { label: 'Kind', val: p.billing_kind },
        { label: 'Month', val: p.billing_kind === 'ONE_TIME' ? 'One-Time' : 'M' + p.current_month },
        { label: 'Next Due', val: fmtDate(p.next_due) }
      ])));
      wrap.append(pc);
    }

    if (r.isAdmin && receipts.length) {
      const rc = el('section', '', 'r4c3-card');
      rc.append(el('h3', 'Payment Receipts'));
      const vLbl = v => v === 'VERIFIED' ? 'Verified Payment' : v === 'PENDING' ? 'Pending Verification' : v === 'VOID' ? 'Cancelled Entry' : textOrDash(v);
      rc.append(buildTable(['Amount', 'Allocated', 'Awaiting Allocation', 'Status', 'Date', 'Action'], receipts.map(x => [
        { label: 'Amount', val: fmtINR(x.canonical?.canonical_amount), cls: 'num' },
        { label: 'Allocated', val: fmtINR(x.balance?.allocated), cls: 'num' },
        { label: 'Awaiting Allocation', val: fmtINR(x.balance?.remaining), cls: 'num' },
        { label: 'Status', node: badge(vLbl(x.canonical?.verification_state), x.canonical?.verification_state === 'VERIFIED' ? 'green' : x.canonical?.verification_state === 'PENDING' ? 'orange' : 'red') },
        { label: 'Date', val: fmtDate(x.canonical?.received_date) },
        { label: 'Action', node: btn('Details', () => openReceiptDetail(x.canonical?.id)), span: true }
      ])));
      wrap.append(rc);
    }
    return wrap;
  }

  async function openServiceDetailModal(serviceId, r) {
    const mode = r.isAdmin ? 'admin' : r.isRM ? 'rm' : 'primary';
    const d = await payCall('service_detail', { r4_service_id: serviceId, view: mode });
    const box = el('div', '', 'r4c3-detail-list');
    if (r.isDev) {
      box.append(
        el('div', `${d.short_code} · ${d.instance_label}`, 'r4c3-svc-title'),
        el('p', `Advance Verified: ${d.advance_verified ? 'YES' : 'NO'} · Full First Paid: ${d.full_first_paid ? 'YES' : 'NO'} · Live: ${d.original_live ? fmtDate(d.original_live) : 'Not Live'} · Held: ${d.held ? 'YES' : 'NO'}`)
      );
      return openModal(`Service Status — ${d.short_code}`, box);
    }
    const s = d.service || {};
    box.append(el('div', `${s.short_code} · ${s.instance_label} (${s.state})`, 'r4c3-svc-title'));
    const periods = d.periods || [];
    if (periods.length) {
      box.append(el('h4', 'Frozen Billing Periods'));
      box.append(buildTable(['Period', 'Fee', 'Received', 'Remaining', 'Due'], periods.map(p => [
        { label: 'Period', val: p.sequence_no === 0 ? 'One-Time' : 'Month ' + p.sequence_no },
        { label: 'Fee', val: fmtINR(p.fee), cls: 'num' },
        { label: 'Received', val: fmtINR(p.received), cls: 'num' },
        { label: 'Remaining', val: fmtINR(p.remaining), cls: 'num' },
        { label: 'Due', val: fmtDate(p.due_date) }
      ])));
    }
    const insts = d.installments || [];
    if (insts.length) {
      box.append(el('h4', 'One-Time Installments'));
      box.append(buildTable(['#', 'Label', 'Expected', 'Received', 'Due'], insts.map(i => [
        { label: '#', val: i.installment_no },
        { label: 'Label', val: i.label },
        { label: 'Expected', val: fmtINR(i.expected_amount), cls: 'num' },
        { label: 'Received', val: fmtINR(i.received), cls: 'num' },
        { label: 'Due', val: fmtDate(i.due_date) }
      ])));
    }
    const prms = d.promises || [];
    if (prms.length) {
      box.append(el('h4', 'Promises'));
      for (const p of prms) {
        box.append(el('div', `${fmtDate(p.promise_date)} · ${p.promise_kind} · ${p.status} — ${p.reason}`, 'r4c3-sub'));
      }
    }
    openModal(`Service Details — ${s.short_code}`, box);
  }

  // Inline Customer Details section (non-intrusive mount inside existing drawDetail)
  function mountCustomerSection(slot, project, onOpenPaymentHistory) {
    if (!host || !slot || !project?.customer?.id) return;
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin && !r.isRM) return; // Developers see eligibility flags in their existing project work screens

    const sec = el('section', '', 'r4c3-section');
    const head = el('div', '', 'r4c3-head');
    head.append(
      el('h3', 'Service-Wise Billing'),
      btn('Open Payment History', () => {
        if (typeof onOpenPaymentHistory === 'function') return onOpenPaymentHistory(project);
        if (host.openPaymentHistory) return host.openPaymentHistory(project.customer.display_name || project.customer.business_name || '');
      }, 'r4c3-btn')
    );
    const body = el('div', '', 'r4c3-root');
    body.append(el('div', 'Loading service-wise billing…', 'r4c3-empty'));
    sec.append(head, body);
    slot.append(sec);

    payCall('customer_ledger', { customer_id: project.customer.id })
      .then(ledger => {
        if (!body.isConnected) return;
        body.replaceChildren(renderLedgerView(ledger, {
          displayName: project.customer.display_name,
          businessName: project.customer.business_name
        }, r));
      })
      .catch(err => {
        if (!body.isConnected) return;
        body.replaceChildren(el('div', err?.message || 'Service-wise billing unavailable.', 'r4c3-note warn'));
      });
  }

  // Render an upgraded section in place inside the existing Payment History screen
  // Allowed keys: 'billing' (Admin only), 'overdue', 'renewals', 'promises', 'customer_detail'
  function renderInlineSection(slot, sectionKey, params = {}) {
    if (!host || !slot) return Promise.resolve();
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin && !r.isRM) {
      slot.replaceChildren(el('div', 'Payment details are unavailable for this account.', 'r4c3-note warn'));
      return Promise.resolve();
    }
    if (sectionKey === 'billing' && !r.isAdmin) {
      slot.replaceChildren(el('div', 'Customer Billing is restricted to Admin and Super Admin.', 'r4c3-note warn'));
      return Promise.resolve();
    }

    const visitId = ++seq;
    const body = el('div', '', 'r4c3-root');
    body.append(el('div', 'Loading payment records…', 'r4c3-empty'));
    slot.replaceChildren(body);
    const isAlive = () => visitId === seq && body.isConnected;
    const showError = err => {
      if (!isAlive()) return;
      body.replaceChildren(
        el('div', err?.message || 'Unable to load payment data.', 'r4c3-note err'),
        btn('Retry', () => renderInlineSection(slot, sectionKey, params), 'r4c3-btn primary')
      );
    };

    if (sectionKey === 'billing') return loadBilling(body, isAlive, params).catch(showError);
    if (sectionKey === 'overdue') return loadOverdue(body, isAlive, r).catch(showError);
    if (sectionKey === 'renewals') return loadRenewals(body, isAlive, r).catch(showError);
    if (sectionKey === 'promises') return loadPromises(body, isAlive, r).catch(showError);
    if (sectionKey === 'customer_detail') return loadCustomerDetail(body, isAlive, params, r).catch(showError);
    slot.replaceChildren();
    return Promise.resolve();
  }

  // Non-financial developer eligibility card mounted inside existing Primary/Major Project screens
  function mountDeveloperEligibility(slot) {
    if (!host || !slot) return Promise.resolve();
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isDev) return Promise.resolve();

    const sec = el('section', '', 'r4c3-section');
    const head = el('div', '', 'r4c3-head');
    head.append(el('h3', 'Assigned Service Eligibility'));
    const body = el('div', '', 'r4c3-root');
    body.append(el('div', 'Loading assigned service eligibility…', 'r4c3-empty'));
    sec.append(head, body);
    slot.replaceChildren(sec);

    return viewsCall('developer_services_list', { limit: 50, offset: 0 })
      .then(res => {
        if (!body.isConnected) return;
        const rows = res?.rows || [];
        if (!rows.length) {
          body.replaceChildren(el('div', 'No service-wise eligibility records configured yet. Existing project work access remains unchanged.', 'r4c3-note'));
          return;
        }
        const grid = el('div', '', 'r4c3-grid-2');
        for (const s of rows) {
          const card = el('article', '', 'r4c3-svc');
          card.append(
            idPair(s.customer_name, s.business_name),
            el('div', `${s.short_code} · ${s.instance_label}`, 'r4c3-svc-title')
          );
          const flags = el('div', '', 'r4c3-actions');
          flags.append(
            badge(`Advance Verified: ${s.advance_verified ? 'YES' : 'NO'}`, s.advance_verified ? 'green' : 'red'),
            badge(`Full First Paid: ${s.full_first_paid ? 'YES' : 'NO'}`, s.full_first_paid ? 'green' : 'orange'),
            badge(`Live: ${s.original_live ? fmtDate(s.original_live) : 'Not Live'}`, s.original_live ? 'green' : 'sky'),
                badge(`Held: ${s.held ? 'YES' : 'NO'}`, s.held ? 'violet' : 'grey')
          );
          card.append(flags);
          if (!r.isAudit && (!s.original_live && s.full_first_paid === true && s.advance_verified === true)) {
            const actRow = el('div', '', 'r4c3-actions');
            actRow.append(btn('Mark Live', async () => {
              if (!await r53Confirm(`Mark ${s.short_code} as Live?`)) return;
              try {
                await payCall('service_mark_live', { r4_service_id: s.r4_service_id || s.id, version: s.version, idempotency_key: newIdemKey('live') });
                host.showMessage?.('Service marked Live.');
                mountDeveloperEligibility(slot);
              } catch (e) { host.showMessage?.(e?.message || 'Unable to mark Live.'); }
            }, 'r4c3-btn primary'));
            card.append(actRow);
          } else if (!r.isAudit && s.held && s.resume_authorized) {
            const actRow = el('div', '', 'r4c3-actions');
            actRow.append(btn('Resume Live', async () => {
              if (!await r53Confirm(`Resume ${s.short_code} as Live?`)) return;
              try {
                await payCall('service_resume_live', { r4_service_id: s.r4_service_id || s.id, idempotency_key: newIdemKey('resume') });
                host.showMessage?.('Service resumed Live.');
                mountDeveloperEligibility(slot);
              } catch (e) { host.showMessage?.(e?.message || 'Unable to resume.'); }
            }, 'r4c3-btn primary'));
            card.append(actRow);
          }
          grid.append(card);
        }
        body.replaceChildren(grid);
      })
      .catch(err => {
        if (!body.isConnected) return;
        body.replaceChildren(el('div', err?.message || 'Unable to load service eligibility.', 'r4c3-note warn'));
      });
  }

  // ---------------------------------------------------------------------------
  // R5 Unified Customer Workspace Engine (In-Place Inside Existing Screens)
  // ---------------------------------------------------------------------------
  const wsCache = new Map();
  const WEBSITE_STAGES = ['Requirement Collected', 'Website Design', 'Development', 'Testing', 'Final Delivery'];
  const DESIGN_APPROVALS = [['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['CHANGES_REQUIRED', 'Changes Required']];

  function newIdemKey(prefix = 'r5') {
    const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    return `${prefix}-${rand}`.slice(0, 120);
  }
  function fieldWrap(label, control) {
    const l = el('label', label, 'r4u-field ap2-field');
    l.append(control);
    return l;
  }
  function verLabel(r) {
    const c = r?.canonical || r || {};
    const d = r?.details || {};
    const st = c.verification_state;
    if (st === 'VOID') return 'Cancelled Entry';
    if (st === 'PENDING') return 'Pending Verification';
    return d.bank_verified === false ? 'Recorded (Awaiting Bank Check)' : 'Bank Verified';
  }
  function verTone(r) {
    const c = r?.canonical || r || {};
    const d = r?.details || {};
    if (c.verification_state === 'VOID') return 'grey';
    if (c.verification_state === 'PENDING') return 'orange';
    return d.bank_verified === false ? 'sky' : 'green';
  }
  function svcStateBadge(s) {
    if (s.state === 'CLOSED') return badge('Permanently Closed', 'red');
    if (s.held || s.state === 'PAUSED') return badge('On Hold', 'orange');
    if (s.state === 'NEEDS_REVIEW') return badge('Needs Review', 'orange');
    return badge('Active', 'green');
  }
  function makeSelect(options, selected = '') {
    const s = document.createElement('select');
    for (const [val, lbl] of options) {
      const o = el('option', lbl);
      o.value = val;
      if (String(val) === String(selected)) o.selected = true;
      s.append(o);
    }
    return s;
  }
  function calcDaysFrom(iso) {
    if (!iso) return 0;
    const d1 = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    const d2 = new Date(istToday() + 'T00:00:00Z');
    return Math.max(0, Math.floor((d2 - d1) / 86400000));
  }
  function discountText(origAmt, agreedAmt) {
    if (origAmt === null || origAmt === undefined || origAmt === '') return { origLabel: 'Not Set', discLabel: 'Not Set', aboveOriginal: false };
    const orig = Number(origAmt), agr = Number(agreedAmt || 0);
    if (!Number.isFinite(orig) || orig <= 0) return { origLabel: 'Not Set', discLabel: 'Not Set', aboveOriginal: false };
    const diff = orig - agr;
    if (diff < 0) return { origLabel: fmtINR(orig), discLabel: `Agreed +${fmtINR(Math.abs(diff))} above original`, aboveOriginal: true };
    if (diff === 0) return { origLabel: fmtINR(orig), discLabel: 'None', aboveOriginal: false };
    const pct = Math.round((diff / orig) * 10000) / 100;
    return { origLabel: fmtINR(orig), discLabel: `${fmtINR(diff)} (${pct}%)`, aboveOriginal: false };
  }
  function createProofInput(customerId, labelText = 'Attach Screenshot (Gallery / Camera / PDF)') {
    const wrap = el('div', '', 'r5-proof-picker');
    const fileInp = document.createElement('input');
    fileInp.type = 'file';
    fileInp.accept = 'image/*,application/pdf';
    fileInp.className = 'r5-file-hidden';
    const preview = el('div', '', 'r5-proof-preview');
    preview.hidden = true;
    const pickBar = el('div', '', 'r5-proof-bar');
    const pickBtn = btn('Choose Screenshot / File', () => fileInp.click(), 'r4c3-btn');
    const pickHint = el('small', 'No file chosen (JPG, PNG, WebP, PDF <= 3 MB)', 'r4c3-sub');
    pickBar.append(pickBtn, pickHint);

    let selectedFile = null;
    const renderPreview = () => {
      preview.replaceChildren();
      selectedFile = fileInp.files?.[0] || null;
      if (!selectedFile) {
        preview.hidden = true;
        pickHint.textContent = 'No file chosen (JPG, PNG, WebP, PDF <= 3 MB)';
        return;
      }
      pickHint.textContent = selectedFile.name;
      preview.hidden = false;
      if (selectedFile.type?.startsWith('image/')) {
        const img = document.createElement('img');
        img.className = 'r5-proof-thumb';
        const url = URL.createObjectURL(selectedFile);
        img.src = url;
        img.onload = () => { try { URL.revokeObjectURL(url); } catch {} };
        preview.append(img);
      }
      const meta = el('span', `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`, 'r4c3-sub');
      const remBtn = btn('Remove Screenshot', () => {
        fileInp.value = '';
        selectedFile = null;
        preview.hidden = true;
        pickHint.textContent = 'No file chosen (JPG, PNG, WebP, PDF <= 3 MB)';
        preview.replaceChildren();
      }, 'r4c3-btn');
      preview.append(meta, remBtn);
    };
    fileInp.addEventListener('change', renderPreview);
    wrap.append(el('span', labelText, 'r4u-proof-note'), pickBar, fileInp, preview);
    return {
      node: wrap,
      hasFile: () => !!selectedFile,
      upload: async () => selectedFile ? uploadProofFile(customerId, selectedFile) : null
    };
  }
  function extractDriveId(url) {
    const u = String(url || '').trim();
    const m = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/.exec(u) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(u);
    return m ? m[1] : null;
  }
  async function uploadProofFile(customerId, file) {
    if (!file) return null;
    if (file.size > 3 * 1024 * 1024) throw Error('Proof file must be under 3 MB.');
    const mime = file.type || (file.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mime)) {
      throw Error('Upload JPG, PNG, WebP, or PDF proof only.');
    }
    const b64 = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(Error('Unable to read selected file.'));
      fr.readAsDataURL(file);
    });
    return r5Call('proof_upload', { customer_id: customerId, mime, content_base64: b64 });
  }
  function r62AssignmentSummary(ws,projectId) {
    if(!Array.isArray(ws?.services)||!projectId)return null;
    const open=ws.services.filter(x=>x.state!=='CLOSED');
    const active=open.filter(x=>String(x.project_id)===String(projectId));
    if(!active.length)return null;
    const rm=ws.common_rm;
    const label=(kind,a)=>a?.assignee_id||a?.rm_user_id?(a.name||'Assigned')+(a.account_state&&a.account_state!=='ACTIVE'?' ('+a.account_state.toLowerCase()+')':''):'Unassigned';
    const roles=[['RM',[label('RM',rm)]]];
    for(const cat of ['PRIMARY','MAJOR']){
      const rows=active.filter(x=>x.category===cat);if(rows.length)roles.push([cat==='PRIMARY'?'Primary':'Major',rows.map(x=>(x.instance_label||x.short_code||cat)+': '+label(cat,x.assigned_dev))]);
    }
    const assigned=Number(Boolean(rm?.rm_user_id))+active.filter(x=>x.assigned_dev?.assignee_id).length,total=active.length+1;
    const unknown=open.some(x=>!x.project_id)||active.some(x=>!['PRIMARY','MAJOR'].includes(x.category)||(!x.assigned_dev?.assignee_id&&typeof x.advance_verified!=='boolean')||(x.assigned_dev?.assignee_id&&(x.assigned_dev.account_state!=='ACTIVE'||(x.assigned_dev.role!=null&&x.assigned_dev.role!==(x.category==='MAJOR'?'MAJOR_DEV':'PRIMARY_DEV')))))||(rm?.rm_user_id&&rm.account_state!=='ACTIVE');
    const blocked=active.some(x=>!x.assigned_dev?.assignee_id&&x.advance_verified===false);
    const status=unknown?'Unavailable':blocked?'Blocked':assigned===total?'Assigned':assigned===0?'Unassigned':'Partial';
    const counts=Object.fromEntries(['PRIMARY','MAJOR'].flatMap(cat=>{
      const rows=active.filter(x=>x.category===cat);
      return rows.length?[[cat,{assigned:rows.filter(x=>Boolean(x.assigned_dev?.assignee_id)).length,total:rows.length}]]:[];
    }));
    return {roles,status,counts};
  }
  async function readAssignmentSummary(customerId, projectId, signal) {
    const r=roleInfo(host?.getUser());
    if(!r.isAdmin||r.isAudit||!customerId||!projectId)throw Error('Assignment summary not authorized');
    const ws=await r5Call('customer_workspace',{customer_id:customerId},signal);
    return r62AssignmentSummary(ws,projectId);
  }
  function prepareCustomerWorkspace(customerId, signal) {
    if (!host || !customerId || signal?.aborted) return null;
    const r = roleInfo(host.getUser());
    if (!r.isAdmin && !r.isRM && !r.isDev) return null;
    if (wsCache.has(customerId)) return null;
    // No cache insertion until the authorized project confirms the customer ID.
    // Resolve failures as an outcome to avoid unhandled rejections if navigation ends.
    return r5Call('customer_workspace', { customer_id: customerId }, signal)
      .then(value => ({ value }), error => ({ error }));
  }
  async function readWorkspace(customerId, force = false, earlyWorkspace = null) {
    if (!force && wsCache.has(customerId)) return wsCache.get(customerId);
    const request = !force && earlyWorkspace
      ? earlyWorkspace.then(outcome => {
        if (outcome.error) throw outcome.error;
        return outcome.value;
      })
      : r5Call('customer_workspace', { customer_id: customerId });
    const p = request.catch(err => {
      if (wsCache.get(customerId) === p) wsCache.delete(customerId);
      throw err;
    });
    wsCache.set(customerId, p);
    return p;
  }
  function invalidateWorkspace(customerId) {
    wsCache.delete(customerId);
    host?.clearReadCaches?.();
  }
  function clearCustomerCache(customerId = null) {
    if (customerId) wsCache.delete(customerId);
    else wsCache.clear();
  }

  // Shared R5 unified Add Payment / Add First Payment + Divide Payment + Private Proof Upload
  async function openUnifiedAddPayment(customerId, ledger, preselectServiceId, onDone, opts = {}) {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin || r.isAudit) {
      host.showMessage?.('Only Admin or Super Admin may record payments.');
      return;
    }
    const services = Array.isArray(ledger?.services) ? ledger.services.filter(s => s.state !== 'CLOSED') : [];
    // A service-card action is locked to that exact service; never fall back to
    // a general receipt or offer another service if the selection is stale.
    const serviceScoped = preselectServiceId != null;
    const directService = serviceScoped ? services.find(s => s.id === preselectServiceId) : null;
    if (serviceScoped && !directService) {
      host.showMessage?.('Selected service is unavailable or closed. Refresh the customer and try again.');
      return;
    }
    let accounts = [];
    try {
      const res = await r5Call('accounts_public', {});
      accounts = Array.isArray(res) ? res : [];
    } catch {
      try {
        const res2 = await payCall('accounts_list', {});
        accounts = (Array.isArray(res2) ? res2 : (res2?.rows || [])).filter(a => a.active !== false);
      } catch { accounts = []; }
    }

    const activeAccounts = accounts;
    const catalog = Array.isArray(opts.catalog) ? opts.catalog : [];
    const isFirstPayment = !serviceScoped && services.length === 0 && catalog.length > 0;

    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form ap2-payment-form';
    if (serviceScoped) form.dataset.r548PaymentScope = 'service';

    const firstSvcRows = [];
    if (isFirstPayment) {
      const svcWrap = el('div', '', 'r5-first-svc-box');
      svcWrap.append(el('h4', 'Add First Payment — Select Services'), el('small', 'Each selected service uses its own Monthly or One-Time billing configuration.', 'r4c3-sub'));

      for (const [groupCat, grpCls, grpLabel] of [['PRIMARY', 'tone-green', 'PRIMARY SERVICES — 4 Services'], ['MAJOR', 'tone-purple', 'MAJOR SERVICES — 5 Services']]) {
        const items = catalog.filter(c => (c.category || 'PRIMARY') === groupCat);
        if (!items.length) continue;
        const grpBox = el('div', '', 'r5-cat-box ap2-group '+(groupCat==='MAJOR'?'ap2-major ':'') + grpCls);
        const groupHeading=el('div','','r5-group-lbl ap2-ghead');
        const groupIcon=window.daReferenceIcons?.create(groupCat==='MAJOR'?'blocks':'layers');if(groupIcon)groupHeading.append(groupIcon);
        groupHeading.append(document.createTextNode(groupCat+' SERVICES'),el('span',items.length+' Services'));grpBox.append(groupHeading);
        for (const cat of items) {
          const row = el('div', '', 'r5-svc-pick ap2-service');
          const header = el('div', '', 'r5-svc-sum ap2-srow');
          const cb = document.createElement('input'); cb.type = 'checkbox';
          const lbl = el('span', cat.label, 'r5-svc-name');
          const arrow = el('span', '▾', 'r5-svc-arrow');
          const label=el('span','','ap2-service-label'),mark=el('span','','ap2-service-mark');
          const name=String(cat.label||'').toLowerCase();
          const branding=/meta ads|facebook ads|instagram ads/.test(name)?['meta','infinity']:/google ads/.test(name)?['google','chart-no-axes-combined']:/gmb|google/.test(name)?['googleSearch','search-check']:/whatsapp/.test(name)?['whatsapp','message-circle']:null;
          if(branding)window.daReferenceIcons?.appendBrand(mark,...branding);
          else {const i=window.daReferenceIcons?.create(/website|web design/.test(name)?'globe':/app/.test(name)?'smartphone':/seo/.test(name)?'search-check':/social/.test(name)?'share-2':/crm/.test(name)?'contact-round':'layers');if(i)mark.append(i);}
          const arrowIcon=window.daReferenceIcons?.create('chevron-down');if(arrowIcon)arrow.replaceChildren(arrowIcon);
          label.append(mark,lbl);header.append(cb,label,arrow);
          header.addEventListener('click', e => {
            if (e.target !== cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }
          });

          const billSel = makeSelect(groupCat === 'MAJOR' ? [['ONE_TIME', 'One-Time'], ['MONTHLY', 'Monthly']] : [['MONTHLY', 'Monthly'], ['ONE_TIME', 'One-Time']], groupCat === 'MAJOR' ? 'ONE_TIME' : 'MONTHLY');
          const origInp = document.createElement('input'); origInp.type = 'number'; origInp.min = '0'; origInp.step = '0.01'; origInp.placeholder = 'Optional (Not Set)';
          const agrInp = document.createElement('input'); agrInp.type = 'number'; agrInp.min = '0.01'; agrInp.step = '0.01'; agrInp.placeholder = 'Agreed Amount (₹)';
          const stSel = makeSelect([['ACTIVE', 'Active'], ['PAUSED', 'On Hold']], 'ACTIVE');
          const discLbl = el('small', 'Service Amount: Not Set · Discount: Not Set', 'r4c3-sub');
          const cfg = el('div', '', 'r5-svc-pick-cfg ap2-config ap2-fields');
          cfg.hidden = true;
          const recalcDisc = () => {
            const d = discountText(origInp.value, agrInp.value);
            discLbl.textContent = `Service Amount: ${d.origLabel} · Discount: ${d.discLabel}`;
          };
          origInp.addEventListener('input', recalcDisc);
          agrInp.addEventListener('input', recalcDisc);
          cb.addEventListener('change', () => {
            cfg.hidden = !cb.checked;
            agrInp.required = cb.checked;
            arrow.style.transform = cb.checked ? 'rotate(180deg)' : '';
            syncDivideRows();
          });
          cfg.append(fieldWrap('Billing Type', billSel), fieldWrap('Service Amount (Optional)', origInp), fieldWrap('Agreed Amount (₹)', agrInp), fieldWrap('Service Status', stSel), discLbl);
          row.append(header, cfg);
          grpBox.append(row);
          firstSvcRows.push({ cat, cb, billSel, origInp, agrInp, stSel });
        }
        svcWrap.append(grpBox);
      }
      form.append(svcWrap);
    }

    const grid = el('div', '', 'r4u-form-grid ap2-fields');
    const amountInp = document.createElement('input');
    amountInp.type = 'number'; amountInp.min = '0.01'; amountInp.step = '0.01'; amountInp.required = true;
    amountInp.placeholder = '0.00';

    const dateInp = document.createElement('input');
    dateInp.type = 'date'; dateInp.value = istToday(); dateInp.required = true;

    const modeSel = makeSelect([
      ['UPI', 'UPI'], ['BANK_TRANSFER', 'Bank transfer'], ['NEFT', 'NEFT'],
      ['RTGS', 'RTGS'], ['IMPS', 'IMPS'], ['CASH', 'Cash'],
      ['CHEQUE', 'Cheque'], ['CARD', 'Card'], ['OTHER', 'Other']
    ], 'UPI');

    const gstSel = makeSelect([
      ['WITH_GST', 'With GST'], ['WITHOUT_GST', 'Without GST'], ['UNCONFIRMED', 'Not confirmed']
    ], 'WITH_GST');

    const accOpts = activeAccounts.length
      ? activeAccounts.map(a => [a.id, a.label])
      : [['', 'Manual destination']];
    const accSel = makeSelect(accOpts, accOpts[0][0]);

    const destInp = document.createElement('input');
    destInp.placeholder = 'Receiving account name'; destInp.maxLength = 120;

    const refInp = document.createElement('input');
    refInp.placeholder = 'UTR / Transaction reference'; refInp.maxLength = 200;

    const bankCheckWrap = el('label', '', 'sw-bank-check');
    const bankCheck = document.createElement('input'); bankCheck.type = 'checkbox'; bankCheck.checked = false;
    bankCheckWrap.append(bankCheck, el('span', 'Bank statement verified right now (leave unchecked if only recorded by Admin)'));

    grid.append(
      fieldWrap('Total Actual Amount Received (₹)', amountInp),
      fieldWrap('Payment Date', dateInp),
      fieldWrap('Payment Mode', modeSel),
      fieldWrap('GST Treatment', gstSel),
      fieldWrap('Receiving Account', accSel),
      fieldWrap('UTR / Transaction Reference', refInp)
    );

    const proofPicker = createProofInput(customerId, 'Attach Payment Proof Screenshot (Gallery / Camera / PDF)');

    const divBox = el('div', '', 'r4u-alloc-box');
    const divInputs = [];
    function syncDivideRows() {
      if (serviceScoped) return;
      const previous = new Map(divInputs.map(x=>[x.key,x.inp.value]));
      divBox.replaceChildren(el('small', 'Optional — balances update when saved.', 'r4c3-sub'));
      divInputs.length = 0;
      const targets = isFirstPayment
        ? firstSvcRows.filter(x => x.cb.checked).map(x => ({ key: x.cat.id, isCatalog: true, label: x.cat.label, rem: Number(x.agrInp.value || 0) }))
        : services.map(s => ({ key: s.id, isCatalog: false, label: s.instance_label || s.short_code, rem: Number(s.remaining ?? 0) }));
      if (!targets.length) {
        divBox.append(el('small', 'Select services or leave undivided to hold as Undivided Customer Credit.', 'r4c3-sub'));
        return;
      }
      for (const t of targets) {
        const row = el('div', '', 'r4u-alloc-row ap2-allocation-item ap2-allocrow');
        row.append(r530ServiceTitle(t.label,'Amount Due: '+fmtINR(t.rem))); row.dataset.r530Tone=r530ServiceTone({label:t.label});
        const inp = document.createElement('input');
        inp.type = 'number'; inp.min = '0'; inp.step = '0.01';
        inp.value = previous.get(t.key) ?? '0'; inp.setAttribute('aria-label','Allocation for '+t.label);
        inp.classList.add('ap2-allocation-input');row.append(inp);
        divBox.append(row);
        divInputs.push({ key: t.key, isCatalog: t.isCatalog, inp });
      }
    }

    const remarksInp = document.createElement('textarea');
    remarksInp.rows = 2; remarksInp.maxLength = 500; remarksInp.placeholder = 'Optional remarks…';
    const errBox = el('div', '', 'r4u-err');
    const submitBtn = btn(isFirstPayment ? 'Save First Payment' : 'Save Payment', () => {}, 'r4c3-btn primary');
    submitBtn.type = 'submit';

    // Preserve each original input, handler and submit action; group the actual form into the approved sections.
    const panel = (title, cls, ...nodes) => {
      const box=el('section','','ap2-panel '+cls);
      const heading=el('div',title,'ap2-panelhead');
      const name=({'ap2-entry-panel':'receipt-text','ap2-verification-panel':'shield-check','ap2-divide-panel':'split','ap2-remarks-panel':'notebook-pen'})[cls];
      const icon=name&&window.daReferenceIcons?.create(name);if(icon)heading.prepend(icon);
      box.append(heading,...nodes);
      return box;
    };
    grid.firstElementChild?.classList.add('ap2-full'); accSel.parentElement?.classList.add('ap2-full'); refInp.parentElement?.classList.add('ap2-full');
    bankCheckWrap.classList.add('ap2-verify');
    proofPicker.node.classList.add('ap2-upload');
    divBox.classList.add('ap2-allocation-list');
    const summary=el('div','','ap2-summary');
    const updateAllocationSummary=()=>{
      const amount=Number(amountInp.value||0),sum=divInputs.reduce((n,x)=>n+Number(x.inp.value||0),0);
      summary.replaceChildren(r530Metrics([['Allocated',fmtINR(sum)],['Undivided',fmtINR(amount-sum)]]));
    };
    if (!serviceScoped) {
      form.addEventListener('input',updateAllocationSummary);
      form.addEventListener('change',()=>queueMicrotask(updateAllocationSummary));
    }
    submitBtn.classList.add('ap2-save');
    if (directService) {
      const direct = el('section', '', 'r548-direct-service');
      direct.dataset.r530Tone = r530ServiceTone(directService);
      direct.append(r530ServiceTitle(directService.instance_label || directService.short_code,
        'Amount Due: ' + fmtINR(directService.remaining ?? 0)),
        el('small', 'Full payment will be allocated to this service only.', 'r548-direct-note'));
      form.append(direct);
      const rem = Number(directService.remaining ?? 0);
      if (Number.isFinite(rem) && rem > 0) amountInp.value = String(rem);
    }
    form.append(
      panel('Payment entry','ap2-entry-panel',grid,...(activeAccounts.length ? [] : [fieldWrap('Receiving Account Name',destInp)])),
      panel('Verification & payment proof','ap2-verification-panel',bankCheckWrap,proofPicker.node)
    );
    if (!serviceScoped) {
      form.append(panel('Divide payment across services','ap2-divide-panel',divBox,summary));
      syncDivideRows();
      queueMicrotask(updateAllocationSummary);
    }
    form.append(panel('Remarks','ap2-remarks-panel',fieldWrap('Remarks',remarksInp)),
      el('div','Save updates customer payment summaries immediately while keeping bank check status accurate.','r4c3-note ap2-notice'));
    const advanceAfter=document.createElement('input');advanceAfter.type='checkbox';
    if(!serviceScoped)form.append(fieldWrap('Reserve remaining verified cash for future months after saving',advanceAfter));
    if (isFirstPayment) form.append(errBox,submitBtn);
    else {
      const footer = el('div', '', 'r548-payment-footer');
      footer.append(errBox, submitBtn);
      form.append(footer);
    }

    const idemKey = newIdemKey('r5pay');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errBox.textContent = '';
      const amt = Number(amountInp.value);
      if (!Number.isFinite(amt) || amt <= 0) { errBox.textContent = 'Enter a valid positive amount.'; return; }

      const svcPayload = isFirstPayment
        ? firstSvcRows.filter(x => x.cb.checked).map(x => ({
            catalog_service_id: x.cat.id,
            instance_label: x.cat.label,
            billing_type: x.billSel.value,
            state: x.stSel.value,
            original_service_amount: x.origInp.value !== '' ? Number(x.origInp.value) : null,
            agreed_amount: Number(x.agrInp.value)
          }))
        : [];
      if (isFirstPayment && !svcPayload.length) { errBox.textContent = 'Select at least one service.'; return; }
      if (svcPayload.some(x => !Number.isFinite(x.agreed_amount) || x.agreed_amount <= 0)) {
        errBox.textContent = 'Enter a positive Agreed Amount for every selected service.'; return;
      }

      if (serviceScoped && (!Number.isSafeInteger(Math.round(amt * 100)) || Math.abs(amt * 100 - Math.round(amt * 100)) > 0.000001)) {
        errBox.textContent = 'Enter a valid amount with up to two decimal places.'; return;
      }
      const allocations = directService
        ? [{ r4_service_id: directService.id, amount: amt }]
        : divInputs.map(x => x.isCatalog
          ? { catalog_service_id: x.key, amount: Number(x.inp.value || 0) }
          : { r4_service_id: x.key, amount: Number(x.inp.value || 0) })
        .filter(a => a.amount > 0);
      const allocSum = allocations.reduce((s, a) => s + a.amount, 0);
      if (allocSum > amt + 0.001) { errBox.textContent = 'Divided service total cannot exceed payment amount.'; return; }

      submitBtn.disabled = true;
      try {
        let proofMeta = {};
        if (proofPicker.hasFile()) proofMeta = (await proofPicker.upload()) || {};

        const payload = {
          customer_id: customerId,
          project_id: opts.projectId || null,
          amount: amt,
          received_date: dateInp.value,
          payment_method: modeSel.value,
          gst_type: gstSel.value,
          transaction_ref: refInp.value.trim() || null,
          notes: remarksInp.value.trim() || null,
          bank_verified: !!bankCheck.checked,
          ...proofMeta,
          ...(svcPayload.length ? { services: svcPayload } : {}),
          ...(allocations.length ? { allocations } : {}),
          idempotency_key: idemKey
        };
        if (accSel.value) payload.receiving_account_id = accSel.value;
        else payload.destination = destInp.value.trim() || 'Manual entry';

        const saved=await r5Call(isFirstPayment ? 'first_payment_save' : 'payment_save', payload);
        invalidateWorkspace(customerId);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.('Payment saved and summaries updated.');
        try{
         if (onDone) await onDone();
         if(advanceAfter.checked&&!serviceScoped){
          const fresh=await r5Call('customer_workspace',{customer_id:customerId});
          const rx=(fresh.receipts||[]).find(x=>x.canonical?.id===saved?.canonical?.id);
          if(rx?.canonical?.verification_state==='VERIFIED'&&Number(rx.balance?.remaining||0)>0)openR6AdvanceModal(rx,fresh,onDone);
          else host.showMessage?.('Payment saved. Verify bank and leave undivided cash before reserving advance from Payment History.');
         }
        }catch{host.showMessage?.('Payment saved. Open Payment History to continue advance reservation. Do not resubmit this payment.');}
      } catch (err) {
        const message = err?.message || 'Unable to save payment.';
        errBox.textContent = serviceScoped && /exceeds service balance for this period/i.test(message)
          ? 'Payment exceeds this service’s current billing balance. Use project-level Add Payment to record unallocated credit.'
          : message;
        submitBtn.disabled = false;
      }
    });

    openModal(isFirstPayment ? 'Add First Payment' : 'Add Payment', form);
  }

  const r6AdvanceCall = (op,data) => host.api('r6_advance',{op,data}).then(x=>x.result);
  function openR6AdvanceModal(rx,ws,onDone) {
    const role=roleInfo(host.getUser()),c=rx?.canonical||{},b=rx?.balance||{};
    if(!role.isAdmin||role.isAudit||c.verification_state!=='VERIFIED'||Number(b.remaining||0)<=0)return;
    const available=Number(b.remaining),services=(ws.services||[]).filter(s=>s.state==='ACTIVE'&&s.billing_type==='MONTHLY'&&Number(s.agreed_amount)>0);
    const form=trackDirty(document.createElement('form'));form.className='r4u-form';
    if(!services.length){form.append(el('p','No active monthly service available. Set up the first billing period before reserving advance.','r4c3-note'));openModal('Reserve Advance',form);return;}
    const select=document.createElement('select');
    for(const s of services){const o=el('option',s.instance_label);o.value=s.id;select.append(o);}
    const months=document.createElement('select');
    for(const n of [2,3,6,12,'custom']){const o=el('option',n==='custom'?'Custom':n+' future months');o.value=String(n);months.append(o);}
    const custom=document.createElement('input');custom.type='number';custom.min='1';custom.max='24';custom.step='1';custom.value='1';
    const fee=document.createElement('input');fee.type='number';fee.min='0.01';fee.step='0.01';fee.required=true;
    const reason=document.createElement('textarea');reason.required=true;reason.maxLength=1000;reason.placeholder='Advance plan / discount reason';
    const summary=el('p','','r4c3-note'),error=el('p','','r4c3-error'),customWrap=fieldWrap('Custom months (1–24)',custom);
    const save=btn('Reserve Advance',()=>{},'r4c3-btn primary');save.type='submit';const request_key=newIdemKey('r6advance');
    const svc=()=>services.find(s=>s.id===select.value),count=()=>Number(months.value==='custom'?custom.value:months.value);
    function update(){customWrap.hidden=months.value!=='custom';const total=count()*Number(fee.value),discount=count()*(Number(svc().agreed_amount)-Number(fee.value));summary.textContent='Available: '+fmtINR(available)+' · Reserve: '+fmtINR(total)+' · Package-only discount: '+fmtINR(discount);save.disabled=!(Number.isInteger(count())&&count()>=1&&count()<=24&&Number(fee.value)>0&&Number(fee.value)<=Number(svc().agreed_amount)&&total<=available+0.001);}
    function selectFee(){fee.value=String(svc().agreed_amount);update();}
    select.addEventListener('change',selectFee);form.addEventListener('input',update);form.addEventListener('change',update);
    form.append(el('p','Reserve verified undivided cash for future, not yet posted billing months. The current period and original service price stay unchanged.','r4c3-note'),fieldWrap('Monthly service',select),fieldWrap('Future months',months),customWrap,fieldWrap('Agreed advance fee per future month',fee),fieldWrap('Reason',reason),summary,error,save);
    selectFee();
    form.addEventListener('submit',async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;error.textContent='';try{
     await r6AdvanceCall('reserve',{receipt_id:c.id,r4_service_id:select.value,months:count(),monthly_fee:Number(fee.value),reason:reason.value.trim(),request_key});
    }catch(err){error.textContent=err.message||'Unable to reserve advance';update();return;}
    invalidateWorkspace(ws.customer_id);form.dataset.r5Dirty='false';closeTopModal(true);host.showMessage?.('Advance reserved. No extra receipt was created.');if(onDone)await onDone();
    });
    openModal('Reserve Advance',form);
  }
  async function openR6AdvanceHistory(ws,onDone){
   const role=roleInfo(host.getUser());if(!role.isAdmin)return;
   const rows=await r6AdvanceCall('list',{customer_id:ws.customer_id}),box=el('div','','r4u-form');
   const groups=new Map();for(const a of rows||[]){if(!groups.has(a.plan_id))groups.set(a.plan_id,[]);groups.get(a.plan_id).push(a);}
   if(!groups.size)box.append(el('p','No advance reservations yet.','r4c3-note'));
   for(const [id,items] of groups){
    const a=items[0],s=(ws.services||[]).find(x=>x.id===a.r4_service_id),card=el('section','','r4c3-card');
    card.append(el('h3',s?.instance_label||'Monthly service'),el('p',a.reason,'r4c3-note'));
    for(const x of items)card.append(el('p','Month '+x.sequence_no+' · '+fmtINR(x.amount)+' · '+x.state+(x.cancel_reason?' · '+x.cancel_reason:'')));
    if(!role.isAudit&&items.some(x=>x.state==='RESERVED'))card.append(btn('Release unused advance',async()=>{const reason=await r56Prompt('Reason for releasing unused advance to unallocated balance');if(!reason?.trim())return;await r6AdvanceCall('cancel',{plan_id:id,reason:reason.trim()});invalidateWorkspace(ws.customer_id);closeTopModal(true);if(onDone)await onDone();},'r4c3-btn'));
    box.append(card);
   }
   openModal('Advance History',box);
  }

  // Divide unallocated credit OR adjust existing receipt split across same-customer services
  function openDivideModal(receiptSnap, ledger, onDone, opts = {}) {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin || r.isAudit) return;
    const c = receiptSnap?.canonical || {};
    const redistribute = opts?.redistribute === true;
    const refunded = Number(receiptSnap?.refunded_total || 0);
    const avail = redistribute
      ? Math.max(0, Number(c.canonical_amount || 0) - refunded - Number(receiptSnap?.balance?.reserved_advance||0))
      : Math.max(0, Number(receiptSnap?.balance?.remaining || 0) - refunded);
    const services = Array.isArray(ledger?.services) ? ledger.services.filter(s => s.state !== 'CLOSED') : [];

    const existingMap = new Map();
    if (redistribute) {
      for (const a of receiptSnap?.allocations || []) {
        existingMap.set(a.r4_service_id, (existingMap.get(a.r4_service_id) || 0) + (a.is_reversal ? -Number(a.amount || 0) : Number(a.amount || 0)));
      }
    }

    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form';
    form.append(el('div', `Receipt: ${fmtINR(c.canonical_amount)} · Refunded: ${fmtINR(refunded)} · ${redistribute ? 'Total Distributable' : 'Undivided Available'}: ${fmtINR(avail)}`, 'r4c3-note'));

    const allocBox = el('div', '', 'r4u-alloc-box');
    const rows = [];
    for (const s of services) {
      const prevOnSvc = Math.max(0, existingMap.get(s.id) || 0);
      const maxForSvc = Number(s.remaining || 0) + prevOnSvc;
      if (!redistribute && Number(s.remaining || 0) <= 0) continue;
      if (redistribute && maxForSvc <= 0) continue;
      const row = el('div', '', 'r4u-alloc-row');
      row.append(el('span', `${s.instance_label || s.short_code} (Max: ${fmtINR(maxForSvc)})`));
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0'; inp.step = '0.01'; inp.max = String(Math.min(maxForSvc, avail));
      inp.value = redistribute ? String(prevOnSvc) : '0';
      row.append(inp);
      allocBox.append(row);
      rows.push({ serviceId: s.id, input: inp, rem: maxForSvc });
    }
    if (!rows.length) {
      form.append(el('div', 'No open service balances available to divide.', 'r4c3-empty'));
      return openModal(redistribute ? 'Adjust Distribution' : 'Divide Payment', form);
    }

    const sumEl = el('small', '', 'r4c3-sub');
    const errEl = el('div', '', 'r4u-err');
    const reasonInp = document.createElement('input');
    reasonInp.placeholder = 'Reason (optional)'; reasonInp.maxLength = 500;
    const recalc = () => {
      const total = rows.reduce((s, x) => s + Number(x.input.value || 0), 0);
      sumEl.textContent = `Dividing: ${fmtINR(total)} · Remaining Undivided: ${fmtINR(Math.max(0, avail - total))}`;
      errEl.textContent = total > avail + 0.001 ? 'Split exceeds available receipt funds.' : '';
    };
    rows.forEach(x => x.input.addEventListener('input', recalc));
    recalc();

    const submitBtn = btn(redistribute ? 'Save Adjusted Distribution' : 'Divide Payment', () => {}, 'r4c3-btn primary');
    submitBtn.type = 'submit';
    const idemKey = newIdemKey('div');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errEl.textContent = '';
      const allocations = rows
        .map(x => ({ r4_service_id: x.serviceId, amount: Number(x.input.value || 0) }))
        .filter(a => a.amount > 0);
      if (!allocations.length) { errEl.textContent = 'Enter at least one service amount.'; return; }
      const tot = allocations.reduce((s, a) => s + a.amount, 0);
      if (tot > avail + 0.001) { errEl.textContent = 'Cannot over-divide available receipt funds.'; return; }
      submitBtn.disabled = true;
      try {
        await r5Call(redistribute ? 'payment_redistribute' : 'payment_divide', {
          canonical_receipt_id: c.id,
          allocations,
          reason: reasonInp.value.trim() || (redistribute ? 'Adjusted service distribution' : 'Divided payment across services'),
          idempotency_key: idemKey
        });
        invalidateWorkspace(c.customer_id);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.(redistribute ? 'Distribution adjusted without duplicating receipts.' : 'Payment divided across selected services.');
        if (onDone) await onDone();
      } catch (err) {
        errEl.textContent = err?.message || 'Unable to divide payment.';
        submitBtn.disabled = false;
      }
    });

    allocBox.append(sumEl);
    form.append(allocBox, fieldWrap('Note', reasonInp), errEl, submitBtn);
    openModal(redistribute ? 'Adjust Distribution' : 'Divide Payment', form);
  }

  // Cancel Entry (audit-safe reversal of allocations + VOID)
  function openVoidReceiptModal(receiptId, customerId, onDone) {
    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form';
    const reasonInp = document.createElement('textarea');
    reasonInp.rows = 3; reasonInp.required = true; reasonInp.maxLength = 500;
    reasonInp.placeholder = 'Reason for cancelling this payment entry…';
    const errEl = el('div', '', 'r4u-err');
    const submitBtn = btn('Cancel Payment Entry', () => {}, 'r4c3-btn danger');
    submitBtn.type = 'submit';
    form.append(
      el('div', 'Reverses allocations cleanly and marks the entry Cancelled (full audit history preserved).', 'r4c3-note warn'),
      fieldWrap('Reason', reasonInp),
      errEl,
      submitBtn
    );
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!reasonInp.value.trim()) { errEl.textContent = 'Reason is required.'; return; }
      submitBtn.disabled = true;
      try {
        await r5Call('receipt_cancel', {
          canonical_receipt_id: receiptId,
          reason: reasonInp.value.trim(),
          idempotency_key: newIdemKey('cancel')
        });
        if (customerId) invalidateWorkspace(customerId);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.('Payment entry cancelled.');
        if (onDone) await onDone();
      } catch (err) {
        errEl.textContent = err?.message || 'Unable to cancel payment entry.';
        submitBtn.disabled = false;
      }
    });
    openModal('Cancel Payment Entry', form);
  }

  // Edit Payment modal
  function openReceiptEditModal(rx, onDone) {
    const c = rx.canonical || {}, d = rx.details || {};
    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form';
    const amtInp = document.createElement('input'); amtInp.type = 'number'; amtInp.min = '0.01'; amtInp.step = '0.01'; amtInp.required = true; amtInp.value = String(c.canonical_amount || '');
    const modeSel = makeSelect([['UPI', 'UPI'], ['BANK_TRANSFER', 'Bank transfer'], ['NEFT', 'NEFT'], ['RTGS', 'RTGS'], ['IMPS', 'IMPS'], ['CASH', 'Cash'], ['CHEQUE', 'Cheque'], ['CARD', 'Card'], ['OTHER', 'Other']], d.payment_method || 'UPI');
    const gstSel = makeSelect([['WITH_GST', 'With GST'], ['WITHOUT_GST', 'Without GST'], ['UNCONFIRMED', 'Not confirmed']], d.gst_type || 'UNCONFIRMED');
    const refInp = document.createElement('input'); refInp.value = d.transaction_ref || c.reference || ''; refInp.maxLength = 200;
    const notesInp = document.createElement('input'); notesInp.value = d.notes || ''; notesInp.maxLength = 500;
    const reasonInp = document.createElement('input'); reasonInp.required = true; reasonInp.placeholder = 'Reason for edit'; reasonInp.maxLength = 500;
    const errEl = el('div', '', 'r4u-err');
    const sb = btn('Save Changes', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
    form.append(
      fieldWrap('Amount (₹)', amtInp), fieldWrap('Payment mode', modeSel), fieldWrap('GST', gstSel),
      fieldWrap('Transaction Ref / UTR', refInp), fieldWrap('Notes', notesInp), fieldWrap('Reason', reasonInp),
      errEl, sb
    );
    form.addEventListener('submit', async e => {
      e.preventDefault();
      sb.disabled = true; errEl.textContent = '';
      try {
        await r5Call('receipt_edit', {
          canonical_receipt_id: c.id, amount: Number(amtInp.value),
          payment_method: modeSel.value, gst_type: gstSel.value,
          transaction_ref: refInp.value.trim() || null, notes: notesInp.value.trim() || null,
          reason: reasonInp.value.trim(), idempotency_key: newIdemKey('redit')
        });
        invalidateWorkspace(c.customer_id);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.('Payment entry updated.');
        if (onDone) await onDone();
      } catch (err) { errEl.textContent = err?.message || 'Unable to edit payment.'; sb.disabled = false; }
    });
    openModal('Edit Payment Entry', form);
  }

  // Audited Payment Corrections modal (request / confirm / reject + history)
  async function openUnifiedCorrections(customerId, onDone) {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin) return;
    let list = [];
    try {
      const res = await payCall('correction_history', { customer_id: customerId });
      list = Array.isArray(res) ? res : (res?.rows || []);
    } catch (e) {
      return openModal('Payment Corrections', el('div', e?.message || 'Unable to load corrections.', 'r4c3-note err'));
    }
    const box = el('div', '', 'r4c3-detail-list');
    if (!list.length) {
      box.append(el('div', 'No payment correction requests for this customer.', 'r4c3-empty'));
    } else {
      for (const c of list) {
        const card = el('div', '', 'r4c3-card');
        card.append(
          el('strong', `${c.operation} · ${c.status}`),
          el('p', c.reason || '—', 'r4c3-sub')
        );
        if (c.status === 'PENDING' && !r.isAudit) {
          const ctr = el('div', '', 'r4c3-actions');
          ctr.append(
            btn('Confirm & Apply', async () => {
              if (!await r53Confirm('Confirm applying this audited correction?')) return;
              try {
                await payCall('correction_confirm', { correction_id: c.id, confirmed: true, idempotency_key: newIdemKey('cconf') });
                document.getElementById('r4c3Dialog')?.close();
                host.showMessage?.('Correction confirmed and applied.');
                if (onDone) await onDone();
              } catch (e) { host.showMessage?.(e?.message || 'Unable to confirm correction.'); }
            }, 'r4c3-btn primary'),
            btn('Reject', async () => {
              const why = await r56Prompt('Rejection reason:');
              if (!why || !why.trim()) return;
              try {
                await payCall('correction_reject', { correction_id: c.id, reason: why.trim(), idempotency_key: newIdemKey('crej') });
                document.getElementById('r4c3Dialog')?.close();
                host.showMessage?.('Correction rejected.');
                if (onDone) await onDone();
              } catch (e) { host.showMessage?.(e?.message || 'Unable to reject correction.'); }
            })
          );
          card.append(ctr);
        }
        box.append(card);
      }
    }
    openModal('Payment Corrections', box);
  }

  // Receiving accounts modal (Admin/Super Admin)
  async function openAccountsModal() {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin) return;
    let rows = [];
    try {
      const res = await payCall('accounts_list', {});
      rows = Array.isArray(res) ? res : (res?.rows || []);
    } catch { rows = []; }
    const box = el('div', '', 'r4u-form');
    if (!rows.length) box.append(el('div', 'No receiving accounts configured yet.', 'r4c3-empty'));
    else for (const a of rows) {
      box.append(el('div', `${a.label} (${a.code}) · ${a.account_type} · ${a.gst_default || 'UNCONFIRMED'} · ${a.active === false ? 'INACTIVE' : 'ACTIVE'}`, 'r4c3-card'));
    }
    if (!r.isAudit) {
      const form = document.createElement('form');
      form.className = 'r4u-form';
      const codeInp = document.createElement('input'); codeInp.placeholder = 'e.g. DIGITAL_ADBIRD_BANK'; codeInp.required = true;
      const lblInp = document.createElement('input'); lblInp.placeholder = 'Display label'; lblInp.required = true;
      const typeSel = makeSelect([['BANK', 'Bank'], ['UPI', 'UPI'], ['CASH', 'Cash'], ['OTHER', 'Other']], 'BANK');
      const gstSel = makeSelect([['WITH_GST', 'With GST'], ['WITHOUT_GST', 'Without GST'], ['UNCONFIRMED', 'Unconfirmed']], 'WITH_GST');
      const errEl = el('div', '', 'r4u-err');
      const sb = btn('Add Receiving Account', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
      form.append(fieldWrap('Code', codeInp), fieldWrap('Label', lblInp), fieldWrap('Type', typeSel), fieldWrap('Default GST', gstSel), errEl, sb);
      form.addEventListener('submit', async e => {
        e.preventDefault();
        sb.disabled = true;
        try {
          await payCall('account_save', { code: codeInp.value.trim().toUpperCase(), label: lblInp.value.trim(), account_type: typeSel.value, gst_default: gstSel.value, idempotency_key: newIdemKey('acct') });
          document.getElementById('r4c3Dialog')?.close();
          host.showMessage?.('Receiving account saved.');
        } catch (err) { errEl.textContent = err?.message || 'Unable to save account.'; sb.disabled = false; }
      });
      box.append(el('h4', 'Add Account'), form);
    }
    openModal('Receiving Accounts', box);
  }

  // R113: promise changes use the exact unpaid billing period, not the first-balance
  // period for every renewal. Keep the existing authorized RPC and audit trail.
  function servicePromisePeriods(s) {
    const rows = Array.isArray(s.periods) ? s.periods : [];
    return rows.filter(p => p.period_id && p.remaining != null &&
      Number.isFinite(Number(p.remaining)) && Number(p.remaining) > 0);
  }
  function canEditServicePromise(s, r) {
    return !!(r.isAdmin || r.isRM) && !r.isAudit && s.state === 'ACTIVE' && !s.waived &&
      Number(s.remaining) > 0;
  }
  function currentServicePromise(s, periodId) {
    return (s.promises || []).filter(p => p.r4_period_id === periodId && p.status === 'ACTIVE')
      .sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0] || null;
  }
  function openServicePromise(s, r, onDone) {
    if (!canEditServicePromise(s,r)) return;
    const form = document.createElement('form'); form.className = 'r4u-form';
    const periods = servicePromisePeriods(s);
    if (!periods.length) {
      form.append(el('p','No confirmed unpaid billing period is available for this service. Refresh or review its billing history before entering a promise.','r4c3-note'));
      return openModal('Payment Promise — ' + s.instance_label, form);
    }
    const periodSelect = makeSelect(periods.map(p => [p.period_id,
      (Number(p.sequence_no) === 0 ? 'One-Time' : 'Month ' + p.sequence_no) +
      ' · ' + fmtINR(p.remaining) + ' · Due ' + fmtDate(p.due_date)]), periods[0].period_id);
    const dInp = document.createElement('input'); dInp.type = 'date'; dInp.required = true;
    const kSel = makeSelect([['FIRST_BALANCE','First balance'],['RENEWAL','Renewal'],['INSTALLMENT','Installment']], 'FIRST_BALANCE');
    const reason = document.createElement('input'); reason.placeholder = 'Reason'; reason.required = true; reason.maxLength = 1000;
    const current = el('p','','r4c3-note'), errEl = el('div','','r4u-err');
    const save = btn('Save Promise', () => {}, 'r4c3-btn primary'); save.type = 'submit';
    const sync = () => {
      const p = periods.find(x => x.period_id === periodSelect.value);
      const active = currentServicePromise(s,p.period_id);
      const today = istToday();
      dInp.min = today;
      dInp.value = active?.promise_date >= today ? active.promise_date : today;
      kSel.value = active?.promise_kind || (Number(p.sequence_no) > 1 ? 'RENEWAL' : 'FIRST_BALANCE');
      current.textContent = 'Original due: ' + fmtDate(p.due_date) +
        (active ? ' · Existing promise: ' + fmtDate(active.promise_date) : '');
      save.textContent = active ? 'Update Promise Date' : 'Save Promise';
      errEl.textContent = '';
    };
    periodSelect.addEventListener('change',sync); sync();
    form.append(el('div','Changing a promise date does not alter the original billing due date.','r4c3-note'),
      fieldWrap('Billing period',periodSelect), current, fieldWrap('Promised date',dInp),
      fieldWrap('Type',kSel), fieldWrap('Reason',reason), errEl, save);
    form.addEventListener('submit',async e => {
      e.preventDefault();
      const p = periods.find(x => x.period_id === periodSelect.value), active = currentServicePromise(s,periodSelect.value);
      if (!p || !reason.value.trim() || !dInp.value || dInp.value < istToday() || (active && dInp.value === active.promise_date)) {
        errEl.textContent = 'Choose a valid new promise date and enter a reason.'; return;
      }
      save.disabled = true;
      try {
        await payCall('service_promise_set',{r4_service_id:s.id,r4_period_id:p.period_id,promise_date:dInp.value,promise_kind:kSel.value,
          reason:reason.value.trim(),idempotency_key:newIdemKey('prm')});
        document.getElementById('r4c3Dialog')?.close(); host.showMessage?.('Promise date saved.'); if(onDone)await onDone();
      } catch(err){errEl.textContent=err?.message || 'Unable to save promise.';save.disabled=false;}
    });
    if ((s.promises || []).length) {
      const history = document.createElement('details'); history.append(el('summary','Promise History'));
      for(const p of s.promises) history.append(el('p',fmtDate(p.promise_date)+' · '+p.status+' · '+textOrDash(p.reason),'r4c3-sub'));
      form.append(history);
    }
    openModal('Payment Promise — '+s.instance_label,form);
  }

  // Three-dot menu lifecycle operations (promises, fee revision, hold/resume, early-start, installments, history)
  function openServiceLifecycleMenu(s, r, onDone) {
    const box = el('div', '', 'r4u-form');
    box.append(btn('Service Details & History', () => openServiceDetailModal(s.id, r)));
    if (canEditServicePromise(s, r)) {
      box.append(btn('Payment Promise Date', () => openServicePromise(s, r, onDone), 'pv2-action'));
    }
    if (r.isAdmin && !r.isAudit) {
      box.append(btn(s.held ? 'Authorize Service Resume' : 'Hold Service', async () => {
        const why = await r56Prompt(s.held ? 'Reason to authorize resume:' : 'Confirm ads are paused and enter hold reason:');
        if (!why || !why.trim()) return;
        try {
          await payCall(s.held ? 'service_resume_authorize' : 'service_hold', {
            r4_service_id: s.id, version: s.version || 1, reason: why.trim(),
            ...(s.held ? {} : { confirmed_pause: true }), idempotency_key: newIdemKey('hold')
          });
          document.getElementById('r4c3Dialog')?.close(); host.showMessage?.(s.held ? 'Resume authorized.' : 'Service placed on hold.'); if (onDone) await onDone();
        } catch (err) { host.showMessage?.(err?.message || 'Unable to update hold status.'); }
      }));
      if (s.billing_type === 'MONTHLY') {
        box.append(btn('Schedule Future Fee Change', () => {
          const form = document.createElement('form'); form.className = 'r4u-form';
          const amtInp = document.createElement('input'); amtInp.type = 'number'; amtInp.min = '0.01'; amtInp.step = '0.01'; amtInp.required = true;
          const mInp = document.createElement('input'); mInp.type = 'number'; mInp.min = '2'; mInp.step = '1'; mInp.value = '2'; mInp.required = true;
          const whyInp = document.createElement('input'); whyInp.placeholder = 'Reason'; whyInp.required = true;
          const errEl = el('div', '', 'r4u-err');
          const sb = btn('Schedule Fee', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
          form.append(el('div', 'Frozen current billing periods remain unchanged.', 'r4c3-note'), fieldWrap('New monthly fee (₹)', amtInp), fieldWrap('Effective month #', mInp), fieldWrap('Reason', whyInp), errEl, sb);
          form.addEventListener('submit', async e => {
            e.preventDefault(); sb.disabled = true;
            try {
              await payCall('service_schedule_fee_change', { r4_service_id: s.id, version: s.version || 1, next_month_amount: Number(amtInp.value), fee_effective_month: Number(mInp.value), reason: whyInp.value.trim(), idempotency_key: newIdemKey('fee') });
              document.getElementById('r4c3Dialog')?.close(); host.showMessage?.('Future fee change scheduled.'); if (onDone) await onDone();
            } catch (err) { errEl.textContent = err?.message || 'Unable to schedule fee change.'; sb.disabled = false; }
          });
          openModal(`Future Fee — ${s.short_code}`, form);
        }));
      }
      box.append(btn('Receiving Accounts', openAccountsModal));
    }
    openModal(`${s.instance_label || s.short_code} — Menu`, box);
  }

  // Private payment proof preview (Level 4 modal, Admin/Super Admin only)
  async function openPrivateProofModal(proofRef) {
    try {
      const res = await r5Call('proof_signed_url', { proof_ref: proofRef });
      const wrap = el('div', '', 'r4u-form');
      if (/\.pdf$/i.test(proofRef)) {
        const a = el('a', 'Open Private PDF Proof', 'r4c3-btn primary');
        a.href = res.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        wrap.append(el('p', 'Temporary 120-second signed link:', 'r4c3-sub'), a);
      } else {
        const img = document.createElement('img');
        img.src = res.url; img.alt = 'Private payment proof'; img.className = 'r5-proof-img';
        wrap.append(img);
      }
      openModal('Private Payment Proof', wrap, { level: 4 });
    } catch (e) { host.showMessage?.(e?.message || 'Unable to load payment proof.'); }
  }

  // Refund modal: Partial / Complete Service / Complete Customer + Refund Account + Proof + Post-Status Defaults
  async function openRefundModal(ws, preselectServiceId, onDone, preselectReceiptId = null) {
    const custId = ws.customer_id;
    const services = Array.isArray(ws.services) ? ws.services : [];
    const receipts = (ws.receipts || []).filter(x => x.canonical?.verification_state === 'VERIFIED');
    const totalGross = receipts.reduce((s, x) => s + Number(x.canonical.canonical_amount || 0), 0);
    const totalPrevRefund = (ws.refunds || []).reduce((s, x) => s + Number(x.refund_amount || 0), 0);
    const maxCustRefund = Math.max(0, totalGross - totalPrevRefund);

    let accounts = [];
    try { accounts = await r5Call('accounts_public', {}); } catch { accounts = []; }

    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form';
    const scopeSel = makeSelect([
      ['PARTIAL', 'Partial Refund'],
      ['COMPLETE_SERVICE', 'Complete Service Refund'],
      ['COMPLETE_CUSTOMER', 'Complete Customer Refund']
    ], preselectServiceId ? 'PARTIAL' : 'COMPLETE_CUSTOMER');
    const svcOpts = [['', 'All / Customer-wide Refund'], ...services.map(s => [s.id, `${s.instance_label || s.short_code} (Net Collected: ${fmtINR(s.net_collected)})`])];
    const svcSel = makeSelect(svcOpts, preselectServiceId || '');
    const rxOpts = [['', 'All Eligible Verified Receipts'], ...receipts.map(x => [x.canonical.id, `${fmtINR(x.canonical.canonical_amount)} · ${fmtDate(x.canonical.received_date)} (${x.account_label || x.canonical.destination || 'Account'})`])];
    const rxSel = makeSelect(rxOpts, preselectReceiptId || '');
    const amtInp = document.createElement('input'); amtInp.type = 'number'; amtInp.min = '0.01'; amtInp.step = '0.01'; amtInp.required = true;
    const dateInp = document.createElement('input'); dateInp.type = 'date'; dateInp.value = istToday(); dateInp.required = true;
    const modeSel = makeSelect([['BANK_TRANSFER', 'Bank transfer'], ['UPI', 'UPI'], ['NEFT', 'NEFT'], ['CASH', 'Cash'], ['OTHER', 'Other']], 'BANK_TRANSFER');
    const accSel = makeSelect(accounts.length ? accounts.map(a => [a.id, a.label]) : [['', 'Manual / Company Account']], accounts[0]?.id || '');
    const accLblInp = document.createElement('input'); accLblInp.placeholder = 'Refund account name'; accLblInp.maxLength = 120;
    const refInp = document.createElement('input'); refInp.placeholder = 'Refund UTR / Transaction Reference'; refInp.maxLength = 200;
    const refundProof = createProofInput(custId, 'Attach Refund Proof Screenshot (Optional)');

    const postSel = makeSelect([
      ['CONTINUE', 'Continue Service'],
      ['ON_HOLD', 'On Hold'],
      ['PERMANENTLY_CLOSED', 'Permanently Closed (Stop Work & Billing)']
    ], preselectServiceId ? 'CONTINUE' : 'PERMANENTLY_CLOSED');
    const waiveWrap = el('label', '', 'sw-bank-check');
    const waiveCb = document.createElement('input'); waiveCb.type = 'checkbox';
    waiveWrap.append(waiveCb, el('span', 'Waive eligible remaining outstanding dues (otherwise keep recoverable)'));
    const stopWrap = el('label', '', 'sw-bank-check');
    const stopCb = document.createElement('input'); stopCb.type = 'checkbox';
    stopWrap.append(stopCb, el('span', 'Confirm: Active campaigns, live ads, billing, reporting & reminders will stop permanently (manual campaign pause confirmed)'));
    const reasonInp = document.createElement('textarea'); reasonInp.rows = 2; reasonInp.required = true; reasonInp.maxLength = 500; reasonInp.placeholder = 'Refund reason…';

    const summaryEl = el('div', `Original Cash: ${fmtINR(totalGross)} · Already Refunded: ${fmtINR(totalPrevRefund)} · Available Refundable: ${fmtINR(maxCustRefund)}`, 'r4c3-note');
    let scopeTouched = false;
    const applyScopeDefaults = () => {
      const targetSvc = services.find(s => s.id === svcSel.value);
      if (scopeSel.value === 'COMPLETE_SERVICE') {
        if (targetSvc) amtInp.value = String(Number(targetSvc.net_collected || 0));
        if (!scopeTouched) postSel.value = 'PERMANENTLY_CLOSED';
      } else if (scopeSel.value === 'COMPLETE_CUSTOMER') {
        svcSel.value = '';
        amtInp.value = String(maxCustRefund);
        if (!scopeTouched) postSel.value = 'PERMANENTLY_CLOSED';
      } else {
        if (!scopeTouched) postSel.value = 'CONTINUE';
      }
      stopWrap.hidden = postSel.value !== 'PERMANENTLY_CLOSED';
      if (postSel.value === 'PERMANENTLY_CLOSED') waiveCb.checked = true;
    };
    scopeSel.addEventListener('change', () => { scopeTouched = false; applyScopeDefaults(); });
    svcSel.addEventListener('change', applyScopeDefaults);
    postSel.addEventListener('change', () => {
      scopeTouched = true;
      stopWrap.hidden = postSel.value !== 'PERMANENTLY_CLOSED';
      if (postSel.value === 'PERMANENTLY_CLOSED') waiveCb.checked = true;
    });
    applyScopeDefaults();

    const errEl = el('div', '', 'r4u-err');
    const sb = btn('Record Refund', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
    form.append(
      summaryEl,
      fieldWrap('Refund Type', scopeSel),
      fieldWrap('Original Payment Reference', rxSel),
      fieldWrap('Affected Service', svcSel),
      fieldWrap('Refund Amount (₹)', amtInp),
      fieldWrap('Refund Date', dateInp),
      fieldWrap('Refund Mode', modeSel),
      fieldWrap('Refund Account', accSel),
      ...(accounts.length ? [] : [fieldWrap('Refund Account Label', accLblInp)]),
      fieldWrap('Refund UTR / Reference', refInp),
      refundProof.node,
      fieldWrap('Service Status After Refund', postSel),
      waiveWrap,
      stopWrap,
      fieldWrap('Refund Reason', reasonInp),
      el('div', 'Recording a refund creates a linked financial event without altering or deleting original receipts.', 'r4c3-sub'),
      errEl,
      sb
    );
    form.addEventListener('submit', async e => {
      e.preventDefault(); errEl.textContent = '';
      if (postSel.value === 'PERMANENTLY_CLOSED' && !stopCb.checked) {
        errEl.textContent = 'Confirm operational stop before permanently closing.'; return;
      }
      sb.disabled = true;
      try {
        let rp = {};
        if (refundProof.hasFile()) {
          const up = await refundProof.upload();
          if (up) rp = { refund_proof_provider: up.proof_provider, refund_proof_ref: up.proof_ref, refund_proof_mime: up.proof_mime, refund_proof_sha256: up.proof_sha256 };
        }
        await r5Call('refund_save', {
          customer_id: custId,
          r4_service_id: svcSel.value || null,
          canonical_receipt_id: rxSel.value || null,
          refund_scope: scopeSel.value,
          refund_amount: Number(amtInp.value),
          refund_date: dateInp.value,
          refund_mode: modeSel.value,
          refund_account_id: accSel.value || null,
          refund_account_label: accLblInp.value.trim() || null,
          refund_reference: refInp.value.trim() || null,
          ...rp,
          reason: reasonInp.value.trim(),
          post_status: postSel.value,
          waive_remaining_due: !!waiveCb.checked,
          operational_stop_confirmed: !!stopCb.checked,
          idempotency_key: newIdemKey('refund')
        });
        invalidateWorkspace(custId);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.('Refund recorded cleanly.');
        if (onDone) await onDone();
      } catch (err) { errEl.textContent = err?.message || 'Unable to record refund.'; sb.disabled = false; }
    });
    openModal('Refund Payment', form);
  }

  // Permanent Service Closure modal
  function openServiceCloseModal(s, custId, onDone) {
    const form = trackDirty(document.createElement('form'));
    form.className = 'r4u-form';
    const waiveWrap = el('label', '', 'sw-bank-check');
    const waiveCb = document.createElement('input'); waiveCb.type = 'checkbox'; waiveCb.checked = true;
    waiveWrap.append(waiveCb, el('span', 'Waive remaining balance on permanently closed service'));
    const stopWrap = el('label', '', 'sw-bank-check');
    const stopCb = document.createElement('input'); stopCb.type = 'checkbox'; stopCb.required = true;
    stopWrap.append(stopCb, el('span', 'Confirm: Active work, live campaigns, recurring billing, reporting & reminders will stop. Customer & history stay intact.'));
    const reasonInp = document.createElement('textarea'); reasonInp.rows = 2; reasonInp.required = true; reasonInp.placeholder = 'Closure reason…';
    const errEl = el('div', '', 'r4u-err');
    const sb = btn('Confirm Permanent Closure', () => {}, 'r4c3-btn danger'); sb.type = 'submit';
    form.append(el('div', `Permanently closing ${s.instance_label || s.short_code}. Red Permanently Closed notification will be sent to RM & Developer.`, 'r4c3-note warn'), waiveWrap, stopWrap, fieldWrap('Closure Reason', reasonInp), errEl, sb);
    form.addEventListener('submit', async e => {
      e.preventDefault(); errEl.textContent = ''; sb.disabled = true;
      try {
        await r5Call('service_close', {
          r4_service_id: s.id, waive_remaining_due: !!waiveCb.checked,
          operational_stop_confirmed: !!stopCb.checked, reason: reasonInp.value.trim(),
          idempotency_key: newIdemKey('close')
        });
        invalidateWorkspace(custId);
        form.dataset.r5Dirty = 'false';
        closeTopModal(true);
        host.showMessage?.(`${s.instance_label || s.short_code} permanently closed.`);
        if (onDone) await onDone();
      } catch (err) { errEl.textContent = err?.message || 'Unable to close service.'; sb.disabled = false; }
    });
    openModal(`Permanently Close — ${s.instance_label || s.short_code}`, form, { level: 4 });
  }

  // In-CRM Google Drive Video / Creative Player Modal (Level 4, stops playback cleanly on close/Back)
  function openGDrivePlayerModal(creative, ctx = {}) {
    const fileId = creative.gdrive_file_id || extractDriveId(creative.gdrive_url);
    const wrap = el('div', '', 'r5-player-wrap');
    const hd = el('div', '', 'r5-player-head');
    hd.append(
      el('div', creative.title || 'Creative Preview', 'r4c3-svc-title'),
      el('small', `${textOrDash(ctx.customerName)} · ${textOrDash(ctx.projectCode)} · ${textOrDash(ctx.serviceLabel)}`, 'r4c3-sub')
    );
    wrap.append(hd);
    if (fileId) {
      const iframe = document.createElement('iframe');
      iframe.dataset.r5Video = 'true';
      iframe.src = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
      iframe.allow = 'autoplay; fullscreen';
      iframe.allowFullscreen = true;
      iframe.title = creative.title || 'Google Drive preview';
      iframe.className = 'r5-gdrive-frame';
      wrap.append(iframe);
    } else {
      wrap.append(el('div', 'Inline preview unavailable for this Drive URL format. Use Open in Google Drive below.', 'r4c3-note'));
    }
    wrap.append(el('small', `Uploaded by: ${textOrDash(creative.uploaded_by_name)} · Added: ${fmtStamp(creative.created_at)} · Approval: ${creative.approval_status || 'PENDING'}`, 'r4c3-sub'));
    const bar = el('div', '', 'r4c3-actions');
    const ext = el('a', 'Open in Google Drive', 'r4c3-btn primary');
    ext.href = creative.gdrive_url; ext.target = '_blank'; ext.rel = 'noopener noreferrer';
    bar.append(ext, btn('Close Player', () => closeTopModal(true), 'r4c3-btn'));
    wrap.append(bar);
    openModal(creative.title || 'Watch Video', wrap, { level: 4 });
  }

  // Notification Bell + In-App Drawer
  function renderNotificationBell(slot) {
    if (!host || !slot) return;
    const bell = el('button', '🔔', 'r5-bell-btn');
    bell.type = 'button'; bell.title = 'In-app Notifications';bell.setAttribute('aria-label','In-app Notifications');
    const bellIcon=window.daReferenceIcons?.create('bell');if(bellIcon)bell.replaceChildren(bellIcon);
    const badgeEl = el('span', '', 'r5-bell-count'); badgeEl.hidden = true;
    bell.append(badgeEl);
    slot.replaceChildren(bell);

    const refreshCount = async () => {
      try {
        const list = await r5Call('notifications_list', {});
        const unread = Array.isArray(list) ? list.filter(x => !x.read_at).length : 0;
        badgeEl.textContent = String(unread);
        badgeEl.hidden = unread === 0;
        return list || [];
      } catch { return []; }
    };
    void refreshCount();
    bell.onclick = async () => {
      const list = await refreshCount();
      const box = el('div', '', 'r4u-form');
      if (!list.length) {
        box.append(el('div', 'No in-app notifications yet.', 'r4c3-empty'));
      } else {
        box.append(btn('Mark all read', async () => {
          await r5Call('notifications_mark_read', {});
          await refreshCount();
          closeTopModal(true);
          host.showMessage?.('Notifications marked read.');
        }, 'r4c3-btn primary'));
        for (const n of list) {
          const item = el('div', '', 'r5-notif-item' + (n.read_at ? '' : ' unread'));
          item.append(el('strong', n.title), el('p', n.body), el('small', fmtStamp(n.created_at), 'r4c3-sub'));
          box.append(item);
        }
      }
      openModal('In-App Notifications', box);
    };
  }

  // Consolidated Filtered Payment History Modal (Primary / Major / Service / Customer)
  function openFilteredHistoryModal(ws, project, filter = { kind: 'ALL' }, onDone) {
    const r = roleInfo(host.getUser());
    const receipts = Array.isArray(ws?.receipts) ? ws.receipts : [];
    const refunds = Array.isArray(ws?.refunds) ? ws.refunds : [];
    const matchedReceipts = receipts.filter(rx => {
      if (filter.kind === 'ALL') return true;
      const allocs = (rx.allocations || []).filter(a => !a.is_reversal);
      if (filter.kind === 'SERVICE') return allocs.some(a => a.r4_service_id === filter.serviceId);
      if (filter.kind === 'PRIMARY') return allocs.some(a => a.service_category === 'PRIMARY');
      if (filter.kind === 'MAJOR') return allocs.some(a => a.service_category === 'MAJOR');
      return true;
    });

    const box = el('div', '', 'r4u-form');
    const title = filter.kind === 'SERVICE'
      ? `Payment History — ${filter.label}`
      : filter.kind === 'PRIMARY'
        ? 'Primary Payment History'
        : filter.kind === 'MAJOR'
          ? 'Major Payment History'
          : 'Consolidated Payment History';

    if (!matchedReceipts.length) {
      box.append(el('div', 'No matching payments recorded yet.', 'r4c3-empty'));
    } else {
      for (const rx of matchedReceipts) {
        const c = rx.canonical || rx;
        const d = rx.details || {};
        const b = rx.balance || {};
        const rfAmt = Number(rx.refunded_total || 0);
        const netRx = Math.max(0, Number(c.canonical_amount || 0) - rfAmt);
        const card = el('div', '', 'r4c3-card');
        const hd = el('div', '', 'pv2-head');
        hd.append(el('strong', `${fmtINR(c.canonical_amount)} · ${fmtDate(c.received_date)}`), badge(verLabel(rx), verTone(rx)));
        card.append(hd);
        if (r.isAdmin) {
          const allocation = r530ReceiptAllocations(rx.allocations,b.allocated); const splits = allocation.reconciled ? allocation.entries.map(a=>a.label+': '+fmtINR(a.cents/100)).join(' · ') : fmtINR(b.allocated)+' (breakdown needs review)';
          card.append(
            el('small', `Mode: ${d.payment_method || c.mode || 'UPI'} · Receiving Account: ${textOrDash(rx.account_label || c.destination)} · UTR: ${textOrDash(d.transaction_ref || c.reference)} · GST: ${textOrDash(d.gst_type || c.gst_record).replaceAll('_', ' ')}`, 'r4c3-sub'),
            el('small', `Distribution: ${splits || 'Undivided'} · Undivided: ${fmtINR(b.remaining)}${rfAmt > 0 ? ` · Refunded: ${fmtINR(rfAmt)} · Net: ${fmtINR(netRx)}` : ''}`, 'r4c3-sub')
          );
          const acts = el('div', '', 'r4c3-actions');
          if (!r.isAudit && c.verification_state !== 'VOID') {
            if (c.verification_state==='VERIFIED'&&Number(b.remaining||0)>0) acts.append(btn('Reserve Advance',()=>openR6AdvanceModal(rx,ws,onDone),'r4c3-btn'));
            if (Number(b.remaining || 0) > 0) acts.append(btn('Divide Payment', () => openDivideModal(rx, ws, onDone), 'r4c3-btn primary'));
            if (Number(b.allocated || 0) > 0) acts.append(btn('Adjust Split', () => openDivideModal(rx, ws, onDone, { redistribute: true }), 'r4c3-btn'));
            if (d.bank_verified === false) {
              acts.append(btn('Confirm Bank', async () => {
                if (!await r53Confirm('Confirm bank statement verification?')) return;
                await r5Call('receipt_confirm_bank', { canonical_receipt_id: c.id, idempotency_key: newIdemKey('bank') });
                invalidateWorkspace(ws.customer_id); closeTopModal(true); if (onDone) await onDone();
              }));
            }
            acts.append(
              btn('Edit Payment', () => openReceiptEditModal(rx, onDone)),
              btn('Refund Payment', () => openRefundModal(ws, filter.serviceId || null, onDone, c.id)),
              btn('Cancel Entry', () => openVoidReceiptModal(c.id, ws.customer_id, onDone), 'r4c3-btn danger')
            );
          }
          if (d.proof_provider === 'SUPABASE_STORAGE' && d.proof_ref) {
            acts.append(btn('View Proof', () => openPrivateProofModal(d.proof_ref)));
          }
          card.append(acts);
        }
        box.append(card);
      }
    }

    const relevantRefunds = filter.kind === 'SERVICE'
      ? refunds.filter(rf => rf.r4_service_id === filter.serviceId || (rf.allocations || []).some(a => a.r4_service_id === filter.serviceId))
      : refunds;
    if (relevantRefunds.length) {
      box.append(el('h4', 'Linked Refunds', 'r5-group-lbl'));
      for (const rf of relevantRefunds) {
        box.append(el('div', `${fmtINR(rf.refund_amount)} · ${rf.refund_scope} · ${fmtDate(rf.refund_date)} · ${textOrDash(rf.refund_account_label)} · ${rf.reason}`, 'r4c3-note'));
      }
    }
    openModal(title, box, { level: 3 });
  }

  // Shared Header + Card unified Payment Entry launcher
  async function openUnifiedPaymentEntry(project, onDone, preselectServiceId = null) {
    const custId = project?.customer?.id;
    if (!host || !custId) return;
    const r = roleInfo(host.getUser());
    if (!r.isAdmin || r.isAudit) return host.showMessage?.('Only Admin or Super Admin may record payments.');
    let ws = null;
    try { ws = await readWorkspace(custId, true); } catch {
      if (preselectServiceId != null) return host.showMessage?.('Unable to load selected service. Refresh and try again.');
      ws = { services: [] };
    }
    let catalog = [];
    try { const opt = await host.api('core', { op: 'options', data: {} }); catalog = opt?.result?.catalog || []; } catch {}
    return openUnifiedAddPayment(custId, ws, preselectServiceId, onDone, { catalog, projectId: project.id });
  }

  // R530: use the exact brand assets already used in Add First Payment.
  function r530ServiceTone(s) {
    const n = String(s?.instance_label || s?.label || s?.short_code || '').toLowerCase();
    if (s?.state === 'CLOSED') return 'red';
    if (/meta|facebook ads|instagram ads/.test(n)) return 'blue';
    if (/google ads/.test(n)) return 'gold';
    if (/gmb|google/.test(n)) return 'sky';
    if (/whatsapp/.test(n)) return 'green';
    if (/app/.test(n)) return 'purple';
    if (/crm/.test(n)) return 'indigo';
    if (/seo/.test(n)) return 'amber';
    if (/website|web design/.test(n)) return 'cyan';
    return s?.category === 'MAJOR' ? 'purple' : 'mint';
  }
  function r530Icon(key) {
    const box = el('span', '', 'r530-icon');
    const svg = window.daReferenceIcons?.create(key);
    if (svg) box.append(svg);
    box.setAttribute('aria-hidden','true');
    return box;
  }
  function r530ServiceTitle(label, sub = '') {
    const n = String(label || '').toLowerCase(), box = el('span', '', 'r530-service-title');
    const brand = /meta ads|facebook ads|instagram ads/.test(n) ? ['meta','infinity'] : /google ads/.test(n) ? ['google','chart-no-axes-combined'] : /gmb|google/.test(n) ? ['googleSearch','search-check'] : /whatsapp/.test(n) ? ['whatsapp','message-circle'] : null;
    const mark = r530Icon(brand ? brand[1] : /website|web design/.test(n)?'globe':/app/.test(n)?'smartphone':/seo/.test(n)?'search-check':/social/.test(n)?'share-2':/crm/.test(n)?'contact-round':'layers');
    if (brand && window.daReferenceIcons?.appendBrand) { mark.replaceChildren(); window.daReferenceIcons.appendBrand(mark,...brand); }
    const copy = el('span','','r530-title-copy');
    copy.append(el('strong',label));
    if (sub) copy.append(el('small',sub));
    box.append(mark,copy);
    return box;
  }
  function r530Metrics(pairs, cols = 2) {
    const box = el('div','','r530-metrics'); box.dataset.cols = String(cols);
    for (const [k,v] of pairs) {
      const cell = el('div','','r530-metric');
      cell.append(el('small',k),el('strong',String(v ?? '—')));
      box.append(cell);
    }
    return box;
  }
  function r530Action(b, glyph) {
    const i = window.daReferenceIcons?.create(glyph);
    if (i) { b.textContent = b.textContent.replace(/^\s*\+\s*/, ''); b.prepend(i); }
    b.classList.add('r530-action'); return b;
  }
  // A receipt contains immutable positive and reversal rows. Display the net
  // allocations by service, exactly as r4b_receipt_balance computes them.
  function r530ReceiptAllocations(rows, expected) {
    const groups = new Map();
    let total = 0, valid = true;
    for (const row of rows || []) {
      const amount = Math.round(Number(row.amount) * 100);
      if (!Number.isSafeInteger(amount) || amount < 0 || !row.r4_service_id) { valid = false; continue; }
      const key = row.r4_service_id;
      const g = groups.get(key) || { label: row.service_label || 'Service', cents: 0 };
      const delta = row.is_reversal ? -amount : amount;
      g.cents += delta; total += delta; groups.set(key,g);
    }
    const expectedCents = Math.round(Number(expected) * 100);
    const entries = [...groups.values()].filter(g => g.cents !== 0);
    return { entries, total, reconciled: valid && entries.every(g=>g.cents>0) && Number.isSafeInteger(expectedCents) && total === expectedCents };
  }
  const toneForService = (s) => {
    if (!s) return 'green';
    if (s.state === 'CLOSED') return 'red';
    if (/google/i.test(s.instance_label || '')) return 'gold';
    if (/meta/i.test(s.instance_label || '')) return 'blue';
    if (s.category === 'MAJOR') return 'purple';
    return 'green';
  };
  const kvGrid = (pairs) => {
    const g = el('div', '', 'r5-kv-grid');
    for (const [k, v] of pairs) {
      const cell = el('div', '', 'r5-kv-cell');
      cell.append(el('small', k), el('strong', textOrDash(v)));
      g.append(cell);
    }
    return g;
  };
  const formatPaymentMode = (d, c) => {
    const raw = String(d?.payment_method || c?.mode || 'UPI').trim();
    if (/^legacy/i.test(raw)) return 'Recorded Transfer';
    return raw.replaceAll('_', ' ');
  };

  // Section 5 — Clean Overview Dashboard (replaces duplicate legacy overview cards)
  function mountR5Overview(overviewHost, project, ws, onDone) {
    if (!overviewHost || !ws) return;
    const r = roleInfo(host.getUser());
    const services = Array.isArray(ws.services) ? ws.services : [];

    // Developers see zero financials — only operational assigned service cards & navigation
    if (r.isDev) {
      const box = el('div', '', 'r5-overview-stack');
      if (ws.lifecycle?.lifecycle_state === 'CLOSED') {
        box.append(el('div', `SERVICE / CUSTOMER CLOSED · ${textOrDash(ws.lifecycle.closure_reason)}`, 'r5-closed-banner'));
      }
      if (!services.length) {
        box.append(el('div', 'No services actively assigned to you for this customer.', 'r4c3-empty'));
      } else {
        for (const s of services) {
          const card = el('article', '', `r5-ov-card ${s.state === 'CLOSED' ? 'tone-red' : s.category === 'MAJOR' ? 'tone-rose' : 'tone-green'}`);
          const hd = el('div', '', 'pv2-head');
          hd.append(r530ServiceTitle(s.instance_label || s.short_code,s.billing_type === 'ONE_TIME' ? 'One-Time' : 'Monthly'), svcStateBadge(s));
          card.append(hd);
          const flags = el('div', '', 'r4c3-actions');
          flags.append(
            badge(`Stage: ${s.primary_work_stage || s.major_work?.work_stage || 'Not Started'}`, 'sky'),
            badge(`Advance Verified: ${s.advance_verified ? 'YES' : 'NO'}`, s.advance_verified ? 'green' : 'orange'),
            badge(`Running Days: ${s.active_cycle?.running_days ?? calcDaysFrom(s.original_live)}`, 'violet')
          );
          card.append(flags);
          const acts = el('div', '', 'r4c3-actions');
          acts.append(
            btn('Open Work Progress', () => overviewHost.closest('.sw-workspace')?.parentElement?.cpSelectTab?.('work', true), 'r4c3-btn primary'),
            btn('Tracking & Notes', () => overviewHost.closest('.sw-workspace')?.parentElement?.cpSelectTab?.('tracking', true), 'r4c3-btn')
          );
          card.append(acts);
          box.append(card);
        }
      }
      overviewHost.replaceChildren(box);
      return;
    }

    // Admin / Super Admin / RM clean Overview using native pv2 & categorized colored cards
    if (!services.length) return; // keep initial onboarding prompt
    const ledger = el('section', '', 'dp-planner pv2 cw29-ledger');
    const icon = (name, brand = '') => {
      const box = el('span', '', 'cw29-symbol');
      const icons = window.daReferenceIcons;
      if(brand && icons?.appendBrand) icons.appendBrand(box, brand, name);
      else { const svg = icons?.create(name); if(svg) box.append(svg); }
      return box;
    };
    const heading = (label, glyph, brand = '') => {
      const group = el('div', '', 'cw29-ledger-title');
      group.append(icon(glyph,brand), el('h3',label));
      return group;
    };
    const action = (label, handler, primary = false) => {
      const b=btn(label,handler,'pv2-action'+(primary?' sw-primary':''));
      const svg=window.daReferenceIcons?.create(primary?'plus':'history');
      if(svg) b.prepend(svg);
      return b;
    };
    ledger.id = 'overviewLedger';
    if (ws.lifecycle?.lifecycle_state === 'CLOSED') {
      ledger.append(el('div', `Permanently Closed · ${textOrDash(ws.lifecycle.closure_reason)}`, 'r5-closed-banner'));
    }
    if (r.isAdmin && Number(ws.pending_legacy_corrections || 0) > 0) {
      ledger.append(el('div', `${ws.pending_legacy_corrections} unresolved historical payment correction(s) require Admin review.`, 'r4c3-note warn'));
    }

    // Honest customer-level receipt vs service allocation reconciliation (compact chip, no wall of text)
    const receipts = Array.isArray(ws.receipts) ? ws.receipts : [];
    const custVerified = receipts
      .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
      .reduce((a, rx) => a + Number(rx.canonical?.canonical_amount ?? rx.canonical_amount ?? 0), 0);
    const custAllocated = receipts
      .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
      .reduce((a, rx) => a + Number(rx.balance?.allocated ?? 0), 0);
    const custUnalloc = receipts
      .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
      .reduce((a, rx) => a + Number(rx.balance?.remaining ?? 0), 0);
    {
      const uBanner = el('section', '', 'dp-group r5-pay-hero cw29-receipts r547-receipt-summary');
      uBanner.dataset.r5Tone = 'gold';
      const uh = el('div', '', 'pv2-head');
      const uInfoBtn = btn('ⓘ', () => openModal('Unallocated Customer Receipts', el('div', `Verified Customer Receipts: ${fmtINR(custVerified)} · Allocated to Services: ${fmtINR(custAllocated)} · Unallocated / Undivided: ${fmtINR(custUnalloc)}. Receipts not yet assigned to specific services remain counted in total customer cash without double counting. Open Payments → Divide Payment to assign them.`, 'r4c3-note'), { level: 3 }), 'r5-tip-btn');
      uInfoBtn.title = 'About unallocated receipts';
      uInfoBtn.setAttribute('aria-label', 'About unallocated receipts');
      const receiptTotal = el('div', '', 'r547-receipt-total');
      receiptTotal.append(el('span','Total Verified Payment'), el('strong',fmtINR(custVerified),'cw29-receipt-total'));
      const receiptHead = el('div', '', 'cw29-ledger-title r547-receipt-heading');
      receiptHead.append(icon('wallet'), receiptTotal);
      uh.append(receiptHead); if(custUnalloc>0)uh.append(uInfoBtn);
      uBanner.append(uh);
      const split = el('div', '', 'r547-receipt-split');
      for (const [label, amount, kind] of [['Allocated to services', custAllocated, 'allocated'], ['Unallocated', custUnalloc, 'unallocated']]) {
        const cell = el('div', '', 'r547-receipt-cell');
        cell.dataset.r547Allocation = kind;
        cell.append(el('span', label), el('strong', fmtINR(amount)));
        split.append(cell);
      }
      uBanner.append(split);
      if (custVerified > 0 && custAllocated >= 0 && custUnalloc >= 0 && Math.abs(custVerified - custAllocated - custUnalloc) < 0.01) {
        const allocation = el('progress', '', 'r547-allocation-bar');
        allocation.max = custVerified;
        allocation.value = custAllocated;
        allocation.setAttribute('aria-label', 'Verified receipts allocated to services');
        uBanner.append(allocation);
      }
      ledger.append(uBanner);
    }

    const renderGroupSummary = (catKey) => {
      const grpSvcs = services.filter(s => s.category === catKey);
      if (!grpSvcs.length) return;
      const totAgreed = grpSvcs.reduce((a, s) => a + Number(s.agreed_amount || 0), 0);
      const totGross = grpSvcs.reduce((a, s) => a + Number(s.gross_collected || 0), 0);
      const totRef = grpSvcs.reduce((a, s) => a + Number(s.refunded_amount || 0), 0);
      const totNet = grpSvcs.reduce((a, s) => a + Number(s.net_collected || 0), 0);
      const totOut = grpSvcs.reduce((a, s) => a + Number(s.remaining || 0), 0);
      const mNo = grpSvcs[0]?.current_month || 1;
      const hasMonthly = grpSvcs.some(s => s.billing_type === 'MONTHLY');

      const projectGroup = el('section', '', 'r547-project-group');
      projectGroup.dataset.r547Category = catKey;
      const sumCard = el('section', '', 'dp-group sw-current-payment cw29-ledger-card r547-project-summary');
      sumCard.dataset.swScope = catKey;
      sumCard.dataset.r5Tone = catKey === 'PRIMARY' ? 'emerald' : 'purple';
      const hd = el('div', '', 'pv2-head');
      const projectTitle = el('div', '', 'cw29-ledger-title');
      const projectHeading = el('div', '', 'r547-project-heading');
      const serviceCount = grpSvcs.length + (grpSvcs.length === 1 ? ' service' : ' services');
      const period = catKey === 'PRIMARY' && hasMonthly ? 'Month ' + mNo : grpSvcs.every(s => s.billing_type === 'ONE_TIME') ? 'One-time' : '';
      projectHeading.append(el('h3', catKey === 'PRIMARY' ? 'Primary Project' : 'Major Project'),
        el('span', (period ? period + ' · ' : '') + serviceCount, 'r547-project-meta'));
      projectTitle.append(icon(catKey === 'PRIMARY' ? 'layers' : 'monitor'), projectHeading);
      const hasUnknown = grpSvcs.some(s => s.remaining == null || !Number.isFinite(Number(s.remaining)) || Number(s.remaining) < 0);
      const dueSvcs = grpSvcs.filter(s => Number(s.remaining) > 0);
      const overdue = dueSvcs.some(s => !s.held && /^\d{4}-\d{2}-\d{2}$/.test(String(s.next_due_date||'')) && s.next_due_date < istToday());
      const held = dueSvcs.length > 0 && dueSvcs.every(s => s.held === true);
      const groupStatus = hasUnknown ? ['Payment details','grey','neutral'] : overdue ? ['Overdue','red','overdue'] : held ? ['On Hold','orange','hold'] : totOut === 0 ? ['All Paid','green','paid'] : totNet > 0 ? ['Partial','violet','partialPromise'] : ['Balance Due','orange','unpaid'];
      sumCard.dataset.walletTone=groupStatus[2];
      hd.append(projectTitle, badge(groupStatus[0], groupStatus[1]));
      sumCard.append(hd);

      const kg = el('div', '', 'dp-grid pv2-grid');
      const mk = (l, v, tone = '') => { const c = el('div', '', 'dp-kpi ' + tone); c.append(el('span', l, 'dp-label'), el('strong', v)); kg.append(c); };
      mk('Total Agreed', fmtINR(totAgreed));
      if (totRef > 0) {
        mk('Gross Received', fmtINR(totGross));
        mk('Refunded', fmtINR(totRef));
        mk('Net Received', fmtINR(totNet), 'dp-paid');
      } else {
        mk('Received', fmtINR(totNet), 'dp-paid');
      }
      mk('Amount Due', fmtINR(totOut), totOut ? 'dp-due' : '');
      sumCard.append(kg);

      const sActs = el('div', '', 'pv2-controls r5-card-actions');
      if (r.isAdmin && !r.isAudit) sActs.append(action('Add Payment', () => openUnifiedPaymentEntry(project, onDone),true));
      sActs.append(action('History', () => openFilteredHistoryModal(ws, project, { kind: catKey }, onDone)));
      sumCard.append(sActs);
      projectGroup.append(sumCard);

      // Individual colored service cards directly below summary (Google Gold / Meta Blue / Primary Green / Major Purple)
      const sGrid = el('div', '', 'r4u-grid r547-service-grid');
      for (const s of grpSvcs) {
        const sc = el('article', '', `dp-group sw-current-payment cw29-ledger-card r547-service-card ${s.state === 'CLOSED' ? 'is-closed' : ''}`);
        sc.dataset.swScope = s.state === 'CLOSED' ? 'CLOSED' : catKey;
        sc.dataset.r5Tone = toneForService(s);
        const shd = el('div', '', 'pv2-head');
        const serviceName=String(s.instance_label || s.short_code);
        const brand=/meta/i.test(serviceName)?'meta':/google/i.test(serviceName)?'google':'';
        const serviceTitle = el('div', '', 'cw29-ledger-title');
        const serviceCopy = el('div', '', 'r547-service-copy');
        serviceCopy.append(el('h3',serviceName),el('span',s.billing_type === 'MONTHLY' ? 'Monthly service' : 'One-time service','r547-service-period'));
        serviceTitle.append(icon(s.category==='MAJOR'?'monitor':'layers',brand),serviceCopy);
        if (brand) serviceTitle.dataset.r547Brand = brand;
        shd.append(serviceTitle,svcStateBadge(s));
        sc.append(shd);

        const skg = el('div', '', 'dp-grid pv2-grid');
        const smk = (l, v, tone = '') => { const c = el('div', '', 'dp-kpi ' + tone); c.append(el('span', l, 'dp-label'), el('strong', v)); skg.append(c); };
        smk('Agreed', fmtINR(s.agreed_amount));
        if (Number(s.refunded_amount || 0) > 0) {
          smk('Gross / Refunded', `${fmtINR(s.gross_collected)} / ${fmtINR(s.refunded_amount)}`);
          smk('Net Received', fmtINR(s.net_collected), 'dp-paid');
        } else {
          smk('Received', fmtINR(s.net_collected), 'dp-paid');
        }
        smk('Amount Due', s.waived ? '₹0 (Waived)' : fmtINR(s.remaining), Number(s.remaining || 0) ? 'dp-due' : '');
        sc.append(skg);

        const sa = el('div', '', 'pv2-controls r5-card-actions');
        if (r.isAdmin && !r.isAudit && s.state !== 'CLOSED') {
          sa.append(action('Add Payment', () => openUnifiedPaymentEntry(project, onDone, s.id),true));
        }
        sa.append(action('History', () => openFilteredHistoryModal(ws, project, { kind: 'SERVICE', serviceId: s.id, label: s.instance_label }, onDone)));
        sc.append(sa);
        sGrid.append(sc);
      }
      const serviceList = el('div', '', 'r547-service-list');
      const serviceListHead = el('div', '', 'r547-services-head');
      serviceListHead.append(el('h4', 'Project Services', 'r547-services-heading'), el('span', serviceCount, 'r547-service-count'));
      serviceList.append(serviceListHead, sGrid);
      projectGroup.append(serviceList);
      ledger.append(projectGroup);
    };

    renderGroupSummary('PRIMARY');
    renderGroupSummary('MAJOR');
    const walletPair=overviewHost.querySelector('.wallet-v3-overview-pair');overviewHost.replaceChildren(...(walletPair?[walletPair,ledger]:[ledger]));
  }

  // Section 7 & 8 — Unified Payments Tab (zero duplicate forms, zero receiving-account admin clutter)
  let walletWorkspaceSeq = 0;
  function restoreWorkspaceDeck(hostNode) {
    if (!hostNode?._walletWorkspaceRestore) return;
    hostNode._walletWorkspaceRestore();
  }
  // Group contiguous unselected passes without moving any DOM nodes.
  function syncWalletGroups(deck) {
    if (!deck) return;
    const passes=[...deck.children].filter(node=>node.classList.contains('wallet-pass'));
    const selected=passes.findIndex(node=>node.getAttribute('aria-pressed')==='true');
    deck.dataset.walletMorph=selected<0?'merged':'selected';
    for(const [i,pass] of passes.entries()){
      const joinsPrev=i>0&&i!==selected&&i-1!==selected;
      const joinsNext=i+1<passes.length&&i!==selected&&i+1!==selected;
      pass.dataset.walletGroup=joinsPrev?(joinsNext?'middle':'end'):(joinsNext?'start':'single');
      pass.dataset.walletGap=String(i>0&&!joinsPrev);
    }
  }
  // Original CRM pictograms, drawn as compact solid silhouettes. The semantic
  // keys stay the same; Customer and shared selector badges use this art.
  function customerOptionIcon(key) {
    const shapes = {
      contact: 'M9 2h6v2h3a3 3 0 0 1 3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3h3V2Zm3 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm-5 12h10v-1.1c0-2.2-2.5-3.3-5-3.3s-5 1.1-5 3.3V19Z',
      phone: 'M5 3h3l2 5-2.3 2.1a13 13 0 0 0 6.2 6.2L16 14l5 2v3a2 2 0 0 1-2.2 2C10.2 20.4 3.6 13.8 3 5.2A2 2 0 0 1 5 3Z',
      'calendar-days': 'M6 2h2v3h8V2h2v3h1a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h1V2ZM4.5 10v2h15v-2h-15ZM7 14v2.5h2.5V14H7Zm4 0v2.5h2.5V14H11Zm4 0v2.5h2.5V14H15ZM7 18v2h2.5v-2H7Zm4 0v2h2.5v-2H11Zm4 0v2h2.5v-2H15Z',
      layers: 'M12 2 2 7.5 12 13l10-5.5L12 2ZM2 11v3.1l10 5.4 10-5.4V11l-10 5.5L2 11Zm0 6.1v1.5L12 24l10-5.4v-1.5L12 22 2 17.1Z',
      'settings-2': 'M3 5h4a3 3 0 0 1 5.7 0H21v2h-8.3A3 3 0 0 1 7 7H3V5Zm0 7h10a3 3 0 0 1 5.7 0H21v2h-2.3a3 3 0 0 1-5.7 0H3v-2Zm0 7h4a3 3 0 0 1 5.7 0H21v2h-8.3a3 3 0 0 1-5.7 0H3v-2Z',
      'user-round': 'M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM3 21v-2a9 6 0 0 1 18 0v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z'
    };
    if(!Object.hasOwn(shapes,key))return null;
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [name,value] of Object.entries({viewBox:'0 0 24 24',class:'crm-customer-option-glyph','aria-hidden':'true',focusable:'false',fill:'currentColor',stroke:'none'}))svg.setAttribute(name,value);
    path.setAttribute('d',shapes[key]);path.setAttribute('fill-rule','evenodd');path.setAttribute('clip-rule','evenodd');path.setAttribute('fill','currentColor');path.setAttribute('stroke','none');svg.append(path);
    return svg;
  }
  // Shared compact option selection: keep existing brand artwork, use the
  // approved solid Customer glyphs for semantic options, and never animate layout.
  function optionBadge(title,key,existing) {
    const mapped=window.daServiceIdentity?.badge(title);if(mapped)return mapped;
    const label=String(title||'').toLowerCase(), mark=el('span','','crm-option-badge');
    let brand=null,color='blue',glyph=key;
    if(/\b(meta|facebook|instagram)\b/.test(label))brand='meta';
    else if(/\bgoogle ads\b/.test(label))brand='google';
    else if(/\b(google|gmb)\b/.test(label))brand='googleSearch';
    else if(/\bwhatsapp\b/.test(label))brand='whatsapp';
    if(brand){
      mark.dataset.optionBrand=brand;
      if(existing?.querySelector?.('img'))mark.append(...existing.children);
      else if(window.daReferenceIcons?.appendBrand)window.daReferenceIcons.appendBrand(mark,brand,brand==='meta'?'infinity':brand==='google'?'chart-no-axes-combined':brand==='googleSearch'?'search-check':'message-circle');
      else if(existing)mark.append(existing);
      return mark;
    }
    if(/\b(overdue|late payment)\b/.test(label)){color='red';glyph=key||'wallet';}
    else if(/\b(team|assign|assignment|staff|employee|counsellor|developer|users?)\b/.test(label)){color='amber';glyph=key||'user-round';}
    else if(/\b(review|approval|approvals)\b/.test(label)){color='purple';glyph=key||'shield-check';}
    else if(/\breports?\b/.test(label)){color='green';glyph=key||'layers';}
    else if(/payment history|history|duration|continuity|renewal|delayed/.test(label)){color='orange';glyph=key||'history';}
    else if(/payment|billing|receipt|continuing|active customer|follow-up|contact/.test(label)){color='green';glyph=key||'wallet';}
    else if(/major|paused|assignment|website|development|app|tracking/.test(label)){color='purple';glyph=key||'layers';}
    else if(/lead|primary|metrics|reports|monitoring/.test(label)){color='cyan';glyph=key||'layers';}
    else if(/login|settings|team|user/.test(label)){color='purple';glyph=key||'user-round';}
    mark.dataset.optionColor=color;
    glyph=({calendar:'calendar-days',pause:'circle-pause'})[glyph]||glyph;
    const solid=customerOptionIcon(glyph);
    if(existing&&!key)mark.append(existing);
    else if(solid)mark.append(solid);
    else if(existing)mark.append(existing);
    else {const icon=r530Icon(glyph||'layers');mark.append(icon.firstElementChild?icon:r530Icon('layers'));}
    return mark;
  }
  const optionAnimations=new WeakMap();
  function animateOptionSelection(node) {
    if(!node)return;
    optionAnimations.get(node)?.cancel();
    if(!node.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
    // Only opacity is animated; no scroll, measurements, transforms or timers.
    const animation=node.animate([{opacity:.78},{opacity:1}],{duration:160,easing:'ease-out'});
    optionAnimations.set(node,animation);
  }
  function mountWorkspaceDeck(hostNode, entries, focusOptions = null) {
    if (!hostNode || !entries.length) return null;
    restoreWorkspaceDeck(hostNode);
    const valid = entries.filter(e => e.nodes?.some(Boolean));
    if (!valid.length) return null;
    const pageNav=host?.sectionNavigation?.(hostNode,valid);
    if(pageNav){
      const deck=el('div','','da-ws-page da-ws-deck-page'),grid=el('div','','da-ws-grid'),sheet=el('div','','wallet-ws-sheet'),stack=el('div','','wallet-ws-stack');
      const groups=[el('div','','da-ws-group'),el('div','','da-ws-group')],moves=[],records=[];
      const pick=(id)=>{
        const active=valid.some(e=>e.id===id)?id:null;
        hostNode.dataset.walletWsSelected=active||'';
        deck.hidden=!!active;sheet.hidden=!active;
        for(const r of records)r.pane.hidden=r.entry.id!==active;
      };
      for(const [i,entry] of valid.entries()){
        const b=el('button','','da-ws-row');b.type='button';
        const glyph=entry.customerOption?customerOptionIcon(entry.customerOption):null;
        const badge=optionBadge(entry.title,entry.customerOption||entry.iconKey,glyph||entry.icon);
        badge.classList.add('da-ws-badge');badge.dataset.wsColor=badge.dataset.optionColor||'blue';
        if(entry.customerOption)badge.dataset.wsColor=({phone:'green','calendar-days':'orange',layers:'cyan','settings-2':'purple','user-round':'amber'})[entry.customerOption]||'blue';
        const copy=el('span','','da-ws-label'),sub=el('small',entry.sub||'','da-ws-row-sub');copy.append(el('span',entry.title),sub);
        b.append(badge,copy,el('span','›','da-ws-chevron'));
        const pane=el('section','','wallet-ws-pane');pane.dataset.wsTone=entry.tone||'slate';
        for(const node of entry.nodes.filter(Boolean)){
          if(!node.parentNode)continue;
          const marker=document.createComment('wallet-workspace-node');node.before(marker);moves.push({node,marker});pane.append(node);
          if(node.tagName==='DETAILS')node.open=true;
        }
        b.addEventListener('click',()=>pageNav.open(entry.id,()=>pick(entry.id),b));
        groups[i<Math.ceil(valid.length/2)?0:1].append(b);sheet.append(pane);records.push({entry,pane,sub});
      }
      for(const group of groups)if(group.children.length)grid.append(group);
      if(valid.length===1)grid.classList.add('da-ws-single');
      deck.append(grid);stack.append(deck,sheet);hostNode.prepend(stack);pick(pageNav.initial);
      hostNode._walletWorkspaceRestore=()=>{for(const {node,marker} of moves)if(marker.parentNode)marker.replaceWith(node);stack.remove();delete hostNode._walletWorkspaceRestore;};
      return {select:pick,update:(id,value)=>{const r=records.find(x=>x.entry.id===id);if(r)r.sub.textContent=value;}};
    }
    const deck = el('div','','wallet-ws-deck wallet-v3-deck'), sheet = el('div','','wallet-ws-sheet');
    const stack = el('div','','wallet-ws-stack');
    const uid = 'wallet-ws-'+(++walletWorkspaceSeq), moves = [], records = [];
    const customerDeck=focusOptions?.customer === true && valid.every(e=>e.customerOption);
    const styledOptions=customerDeck||focusOptions?.focus===true;
    // Retain the shared styled-option renderer; selection never hides sibling rows.
    if(styledOptions)deck.dataset.optionFocus=customerDeck?'customer':'section';
    const remembered=customerDeck
      ? (focusOptions.initial===null?'':valid.find(e=>e.customerOption===focusOptions.initial)?.id)
      : (styledOptions?(focusOptions?.initial??hostNode.dataset.walletWsSelected):hostNode.dataset.walletWsSelected);
    // Fresh customer workspace: open the first available section. Explicit collapse survives a same-host refresh.
    let active=remembered===''?null:(valid.some(e=>e.id===remembered)?remembered:valid[0].id);
    const pick = (id, user=false) => {
      active=valid.some(e=>e.id===id)?id:null;
      hostNode.dataset.walletWsSelected=active===null?'':active;
      sheet.hidden=active===null;
      for (const {entry,button,pane} of records) {
        const selected=entry.id===active;
        button.setAttribute('aria-pressed',String(selected));
        button.setAttribute('aria-expanded',String(selected));
        pane.hidden=!selected;
        if(styledOptions){
          button.hidden=false;
          button.setAttribute('aria-label',selected?entry.title+' — Collapse details':entry.title);
          button.title=selected?'Collapse details':entry.title;
        }
      }
      syncWalletGroups(deck);
      if(styledOptions){
        if(user){
          focusOptions.onChange?.(customerDeck?(valid.find(e=>e.id===active)?.customerOption||null):(active||''));
          const selected=records.find(r=>r.entry.id===active);
          animateOptionSelection(selected?.button.querySelector?.('.wallet-ws-title')||selected?.button||deck);
          if(selected)animateOptionSelection(selected.pane);
        }
      }
    };
    for (const [i,entry] of valid.entries()) {
      const button=el('button','','wallet-pass wallet-ws-pass');button.type='button';
      button.dataset.wsTone=entry.tone||'slate';button.style.zIndex=String(i+1);
      if(entry.customerOption)button.dataset.customerOption=entry.customerOption;
      const row=el('span','','wallet-ws-title'), label=el('span',entry.title,'wallet-ws-name');
      const customerGlyph=entry.customerOption?customerOptionIcon(entry.customerOption):null;
      if(customerGlyph)row.append(customerGlyph);else if(styledOptions)row.append(optionBadge(entry.title,entry.iconKey,entry.icon));else if(entry.icon)row.append(entry.icon);else if(entry.iconKey)row.append(r530Icon(entry.iconKey));
      const sub=el('span',entry.sub||'','wallet-ws-sub');
      if(styledOptions){
        // One text column, centred alongside the icon; no separate subtitle row.
        const copy=el('span','','crm-option-copy');
        copy.append(label,sub);row.append(copy);button.append(row);
      }else{
        row.append(label,el('span','⌄','wallet-ws-arrow'));button.append(row,sub);
      }
      const pane=el('section','','wallet-ws-pane');pane.id=uid+'-'+i;pane.dataset.wsTone=entry.tone||'slate';
      button.setAttribute('aria-controls',pane.id);
      for(const node of entry.nodes.filter(Boolean)){
        if(!node.parentNode) continue;
        const marker=document.createComment('wallet-workspace-node');
        node.before(marker);moves.push({node,marker});pane.append(node);
        if(node.tagName==='DETAILS')node.open=true;
      }
      button.addEventListener('click',()=>pick(active===entry.id?null:entry.id,true));
      deck.append(button);sheet.append(pane);records.push({entry,button,pane,sub});
    }
    stack.append(deck,sheet);hostNode.prepend(stack);
    pick(active);
    hostNode._walletWorkspaceRestore=()=>{
      for(const {node,marker} of moves){if(marker.parentNode)marker.replaceWith(node);}
      stack.remove();delete hostNode._walletWorkspaceRestore;
    };
    return {select:pick,update:(id,value)=>{const r=records.find(x=>x.entry.id===id);if(r)r.sub.textContent=value;}};
  }
  function workspaceServiceTone(s) {
    const n=String(s.instance_label||s.label||s.short_code||'').toLowerCase();
    if(/meta|facebook|instagram/.test(n))return 'meta';
    if(/google/.test(n))return 'google';
    if(/whatsapp/.test(n))return 'paid';
    if(/website|web design/.test(n))return 'indigo';
    if(/crm/.test(n))return 'slate';
    if(/app/.test(n))return 'partialPromise';
    if(/seo/.test(n))return 'gold';
    return 'teal';
  }
  function workspaceServiceIcon(s) {
    return r530ServiceTitle(s.instance_label||s.short_code||'Service').firstElementChild;
  }
  // The server checks the session and exact service assignment. Never use customer receipts here.
  async function mountDeveloperPaymentHistory(area,project,stillCurrent) {
    area.replaceChildren(el('p','Loading your assigned service payments…','r4c3-sub'));
    const scoped=await r5Call('developer_payment_history',{customer_id:project.customer.id});
    if(!area.isConnected||!stillCurrent())return;
    area.replaceChildren();
    const services=Array.isArray(scoped?.services)?scoped.services:[];
    const show=v=>v===null||v===undefined?'Not available':fmtINR(v);
    const entries=[];
    for(const [cat,title,tone] of [['PRIMARY','Primary Service Payments','teal'],['MAJOR','Major Service Payments','partialPromise']]){
      const list=services.filter(s=>s.category===cat);
      if(!list.length)continue;
      const body=el('section','','r5-services-stack');area.append(body);
      for(const svc of list){
        const card=el('article','','r4c3-card');
        card.append(el('h3',svc.label),r530Metrics([['Agreed Service Fee',show(svc.agreed)],['Total Billed',show(svc.billed)],['Received for Service',show(svc.received)],['Amount Due',show(svc.outstanding)]]));
        const hist=el('div','','r4u-form');hist.append(el('h4','Service Payment History'));
        const rows=Array.isArray(svc.history)?svc.history:[];
        if(!rows.length)hist.append(el('p','No service payment history available.','r4c3-sub'));
        for(const row of rows)hist.append(el('div',fmtDate(row.date)+' · '+(row.kind==='REFUND'?'Refund: ':'Received: ')+show(row.amount),'r4c3-card'));
        card.append(hist);body.append(card);
      }
      entries.push({id:cat,title,sub:list.length+' assigned services · Read only',tone,iconKey:'wallet',nodes:[body]});
    }
    if(entries.length)mountWorkspaceDeck(area,entries,{focus:true});
    else area.append(el('p','No assigned service payment records available.','r4c3-note'));
  }
  function mountUnifiedPayments(area, project, onReloadProject, preloadedWs = null) {
    if (!host || !area || !project?.customer?.id) return;
    const r = roleInfo(host.getUser());
    if (!r.isAdmin && !r.isRM) return;

    const afterWrite = () => onReloadProject ? onReloadProject() : refresh(true);
    const refresh = (forceFetch = true) => (forceFetch || !preloadedWs ? readWorkspace(project.customer.id, true) : Promise.resolve(preloadedWs))
      .then(ws => {
        if (!area.isConnected) return;
        const services = Array.isArray(ws?.services) ? ws.services : [];
        const receipts = Array.isArray(ws?.receipts) ? ws.receipts : [];
        const refunds = Array.isArray(ws?.refunds) ? ws.refunds : [];
        if (!services.length && !receipts.length) {
          // Even for pre-R4 customers, eliminate legacy manual setup clutter cleanly
          const legacyNodes = [...area.children].filter(n => !n.classList.contains('r5-first-onboard'));
          area.replaceChildren();
          if (r.isAdmin && !r.isAudit) {
            const firstWrap = el('div', '', 'r5-first-onboard r4c3-card');
            firstWrap.append(
              (()=>{const h=el('h3','Customer Payments');const i=window.daReferenceIcons?.create('wallet');if(i)h.prepend(i);return h;})(),
              el('p', legacyNodes.length ? 'No payments recorded in the new workspace. Review the existing records below before adding a first payment.' : 'No payments recorded yet. Add services, fees and payment proof to get started.', 'r4c3-note'),
              r530Action(btn('+ Add First Payment', () => openUnifiedPaymentEntry(project, afterWrite), 'r4c3-btn primary'),'plus')
            );
            area.append(firstWrap);
          }
          if (legacyNodes.length) {
            const legFold = document.createElement('details'); legFold.className = 'r5-svc-item';
            legFold.append(el('summary', 'Pre-Migration Records (Read-Only Reference)', 'r5-svc-sum'));
            const lb = el('div', '', 'r5-svc-body'); lb.append(...legacyNodes);
            legFold.append(lb);
            area.append(legFold);
          }
          return;
        }

        restoreWorkspaceDeck(area);
        area.replaceChildren();
        if (ws.lifecycle?.lifecycle_state === 'CLOSED') {
          area.append(el('div', `Permanently Closed · ${textOrDash(ws.lifecycle.closure_reason)} (All records & history preserved safely)`, 'r5-closed-banner'));
        }

        // Top Customer Payment Summary Hero Card (Gold / Emerald depending on state)
        const custVerified = receipts
          .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
          .reduce((a, rx) => a + Number(rx.canonical?.canonical_amount ?? rx.canonical_amount ?? 0), 0);
        const custAllocated = receipts
          .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
          .reduce((a, rx) => a + Number(rx.balance?.allocated ?? 0), 0);
        const custUnalloc = receipts
          .filter(rx => (rx.canonical?.verification_state || rx.verification_state) === 'VERIFIED')
          .reduce((a, rx) => a + Number(rx.balance?.remaining ?? 0), 0);
        const custRefunded = refunds.reduce((a, rf) => a + Number(rf.refund_amount || 0), 0);

        const hero = el('section', '', 'dp-group r5-pay-hero');
        hero.dataset.r5Tone = 'gold'; hero.dataset.r530Tone = 'gold';
        const heroHead = el('div', '', 'pv2-head');
        const tipBtn = btn('ⓘ', () => openModal('Customer Payment Summary', el('div', 'Customer Receipts reflects verified money received from this customer. Unallocated Balance shows money not yet divided across individual services via Divide Payment below — avoiding duplicate service or customer totals.', 'r4c3-note'), { level: 3 }), 'r5-tip-btn');
        tipBtn.title = 'About customer receipts & allocation';
        heroHead.append(el('h3', 'Customer Payment Summary'), tipBtn);
        hero.append(heroHead);

        const heroGrid = el('div', '', 'dp-grid pv2-grid');
        const mkHero = (l, v, tone = '') => { const c = el('div', '', 'dp-kpi ' + tone); c.append(el('span', l, 'dp-label'), el('strong', v)); heroGrid.append(c); };
        mkHero('Customer Receipts', fmtINR(custVerified));
        mkHero('Allocated to Services', fmtINR(custAllocated), custAllocated > 0 ? 'dp-paid' : '');
        mkHero('Unallocated Balance', fmtINR(custUnalloc), custUnalloc > 0 ? 'dp-due' : '');
        const reserved=receipts.reduce((a,rx)=>a+Number(rx.balance?.reserved_advance||0),0);
        if(reserved>0)mkHero('Advance Reserved',fmtINR(reserved),'dp-paid');
        if (custRefunded > 0) {
          mkHero('Refunded', fmtINR(custRefunded));
          mkHero('Net Receipts', fmtINR(Math.max(0, custVerified - custRefunded)), 'dp-paid');
        }
        hero.append(heroGrid);

        if (r.isAdmin && !r.isAudit) {
          const heroActs = el('div', '', 'pv2-controls r5-card-actions');
          heroActs.append(
            r530Action(btn('+ Add Payment', () => openUnifiedPaymentEntry(project, afterWrite), 'pv2-action sw-primary'),'plus'),
            r530Action(btn('Refund Payment', () => openRefundModal(ws, null, afterWrite), 'pv2-action'),'undo-2'),
            r530Action(btn('Advance History',()=>openR6AdvanceHistory(ws,afterWrite),'pv2-action'),'history')
          );
          hero.append(heroActs);
        }
        area.append(hero);
        const heroTone=area.closest('#coreBody')?.querySelector('.ap2-hero[data-wallet-tone]')?.dataset.walletTone||'neutral';
        const payEntries=[{id:'summary',title:'Customer Payment Summary',sub:fmtINR(custVerified)+' received',tone:heroTone,iconKey:'wallet',nodes:[hero]}];

        // Categorized Service Payment Cards (Primary Services & Major Services)
        const renderSvcCategory = (catKey, heading) => {
          const catSvcs = services.filter(s => (s.category || 'PRIMARY') === catKey);
          if (!catSvcs.length) return;
          const catWrap = el('section', '', 'r5-cat-section');
          const catHead = el('div', '', 'r5-section-head');
          catHead.append(el('h4', heading, 'r5-section-title'), badge(`${catSvcs.length} ${catSvcs.length === 1 ? 'Service' : 'Services'}`, catKey === 'MAJOR' ? 'violet' : 'green'));
          catWrap.append(catHead);

          const grid = el('div', '', 'r4u-grid');
          for (const s of catSvcs) {
            const fee = Number(s.fee || s.agreed_amount || 0);
            const gross = Number(s.gross_collected || 0);
            const refAmt = Number(s.refunded_amount || 0);
            const net = Number(s.net_collected || 0);
            const rem = Number(s.remaining || 0);
            const dsc = discountText(s.original_service_amount, s.agreed_amount);
            const payBadge = s.state === 'CLOSED'
              ? badge('Permanently Closed', 'red')
              : s.held
                ? badge('On Hold', 'orange')
                : fee > 0 && rem === 0
                  ? badge('Paid', 'green')
                  : net > 0
                    ? badge('Part Paid', 'violet')
                    : badge('Payment Pending', 'sky');

            const card = el('article', '', `dp-group sw-current-payment ${s.state === 'CLOSED' ? 'is-closed' : ''}`);
            card.dataset.swScope = s.state === 'CLOSED' ? 'CLOSED' : (s.category || 'PRIMARY');
            card.dataset.r5Tone = toneForService(s); card.dataset.r530Tone = r530ServiceTone(s);

            const hd = el('div', '', 'pv2-head');
            const titleCluster = el('div', '', 'r5-title-cluster');
            titleCluster.append(r530ServiceTitle(s.instance_label || s.short_code, s.billing_type === 'ONE_TIME' ? 'One-Time' : 'Monthly'));
            hd.append(titleCluster, payBadge);
            card.append(hd);

            const kg = el('div', '', 'dp-grid pv2-grid');
            const mk = (l, v, tone = '') => { const c = el('div', '', 'dp-kpi ' + tone); c.append(el('span', l, 'dp-label'), el('strong', v)); kg.append(c); };
            mk('Agreed', fmtINR(fee));
            mk(refAmt > 0 ? 'Net Received' : 'Allocated', fmtINR(net), 'dp-paid');
            mk('Amount Due', s.waived ? '₹0 (Waived)' : fmtINR(rem), rem ? 'dp-due' : '');
            card.append(kg);

            const acts = el('div', '', 'pv2-controls r5-card-actions');
            if (canEditServicePromise(s,r)) {
              const active=(s.promises || []).filter(p=>p.status==='ACTIVE');
              if(active.length)card.append(el('p','Payment Promise: '+active.map(p=>fmtDate(p.promise_date)).filter((v,i,a)=>a.indexOf(v)===i).join(' / '),'r4c3-note'));
              acts.append(r530Action(btn(active.length?'Change Promise Date':'Set Promise Date',()=>openServicePromise(s,r,afterWrite),'pv2-action'),'calendar'));
            }

            if (r.isAdmin && !r.isAudit && s.state !== 'CLOSED') {
              acts.append(r530Action(btn('+ Add Payment', () => openUnifiedPaymentEntry(project, afterWrite, s.id), 'pv2-action sw-primary'),'plus'));
            }
            acts.append(r530Action(btn('History', () => openFilteredHistoryModal(ws, project, { kind: 'SERVICE', serviceId: s.id, label: s.instance_label }, afterWrite), 'pv2-action'),'history'));
            card.append(acts);

            const more = document.createElement('details');
            more.className = 'r5-card-more';
            more.append(el('summary', 'Service Details & Actions'));
            const moreBody = el('div', '', 'r5-card-more-body');
            const kvPairs = [
              ['Service Amount', dsc.origLabel],
              ['Discount', dsc.discLabel],
              ['Assigned Dev', s.assigned_dev?.name || 'Unassigned'],
              ['Campaign Start', fmtDate(s.original_live)],
              ['Next Payment', s.state === 'CLOSED' ? 'Closed' : s.held ? 'On Hold' : fmtDate(s.next_due_date)]
            ];
            if (refAmt > 0) kvPairs.splice(2, 0, ['Gross / Refunded', `${fmtINR(gross)} / ${fmtINR(refAmt)}`]);
            moreBody.append(kvGrid(kvPairs));

            if (r.isAdmin && !r.isAudit) {
              const secActs = el('div', '', 'pv2-controls');
              if (s.state !== 'CLOSED') {
                secActs.append(btn('Refund Service', () => openRefundModal(ws, s.id, afterWrite), 'pv2-action'));
                secActs.append(btn('Close Service', () => openServiceCloseModal(s, project.customer.id, afterWrite), 'r4c3-btn danger'));
              }
              secActs.append(btn('Billing Lifecycle & Promises', () => openServiceLifecycleMenu(s, r, afterWrite), 'pv2-action'));
              moreBody.append(secActs);
            }
            more.append(moreBody);
            card.append(more);
            grid.append(card);
          }
          catWrap.append(grid);
          area.append(catWrap);
          payEntries.push({id:catKey,title:heading,sub:catSvcs.length+' services',tone:heroTone,iconKey:'layers',nodes:[catWrap]});
        };

        renderSvcCategory('PRIMARY', 'Primary Services');
        renderSvcCategory('MAJOR', 'Major Services');

        if (receipts.length) {
          const rec = el('section', '', 'dp-group r5-history-wrap');
          const rHead = el('div', '', 'pv2-head');
          const rTitle = el('div', '', 'r5-title-cluster');
          rTitle.append(el('h3', 'Customer Payment History'), badge(`${receipts.length}`, 'sky'));
          rHead.append(rTitle);
          if (r.isAdmin) rHead.append(r530Action(btn('Full View', () => openFilteredHistoryModal(ws, project, { kind: 'ALL' }, afterWrite), 'r4c3-btn'),'history'));
          rec.append(rHead);

          const stack = el('div', '', 'r5-receipts-stack');
          for (const rx of receipts) {
            const c = rx.canonical || rx;
            const d = rx.details || {};
            const b = rx.balance || {};
            const rfAmt = Number(rx.refunded_total || 0);
            const netRx = Math.max(0, Number(c.canonical_amount || 0) - rfAmt);
            const st = String(c.verification_state || '').toUpperCase();

            const row = el('article', '', 'dp-group r5-receipt-card');
            row.dataset.r5Tone = st === 'VOID' ? 'red' : st === 'VERIFIED' ? 'green' : 'gold';
            row.dataset.r530Tone = st === 'VOID' ? 'red' : st === 'PENDING' ? 'gold' : d.bank_verified === false ? 'blue' : Number(b.remaining||0)>0 ? (Number(b.allocated||0)>0?'purple':'gold') : 'mint';

            const top = el('div', '', 'pv2-head');
            const headLeft = el('div', '', 'r5-title-cluster');
            headLeft.append(el('strong', fmtINR(c.canonical_amount)), el('span', `${fmtDate(c.received_date)} · ${formatPaymentMode(d, c)}`, 'pv2-sub'));
            top.append(headLeft, badge(verLabel(rx), st === 'VOID' ? 'red' : verTone(rx)));
            row.append(top);

            if (r.isAdmin) {
              const netSplits = r530ReceiptAllocations(rx.allocations, b.allocated);
              const splits = netSplits.reconciled ? netSplits.entries.map(a => `${a.label}: ${fmtINR(a.cents/100)}`).join(' · ') : fmtINR(b.allocated);
              row.append(kvGrid([
                ['Account', textOrDash(rx.account_label || c.destination)],
                ['Allocated', splits || 'Unallocated'],
                ['Undivided', fmtINR(b.remaining)],
                ['GST', textOrDash(d.gst_type || c.gst_record).replaceAll('_', ' ')]
              ]));

              if (!netSplits.reconciled) {
                row.append(el('small','Allocation breakdown needs review; total shown from the ledger.','r4c3-note warn'));
              }

              if (!r.isAudit && c.verification_state !== 'VOID' && (Number(b.remaining || 0) > 0 || Number(b.allocated || 0) > 0)) {
                const ctr = el('div', '', 'pv2-controls r5-card-actions');
                if (c.verification_state==='VERIFIED'&&Number(b.remaining||0)>0) ctr.append(r530Action(btn('Reserve Advance',()=>openR6AdvanceModal(rx,ws,afterWrite),'pv2-action'),'wallet'));
                if (Number(b.remaining || 0) > 0) ctr.append(r530Action(btn('Divide Payment', () => openDivideModal(rx, ws, afterWrite), 'pv2-action sw-primary'),'split'));
                if (Number(b.allocated || 0) > 0) ctr.append(r530Action(btn('Adjust Split', () => openDivideModal(rx, ws, afterWrite, { redistribute: true }), 'pv2-action'),'split'));
                row.append(ctr);
              }

              const rMore = document.createElement('details');
              rMore.className = 'r5-card-more';
              rMore.append(el('summary', 'Receipt Details & Actions'));
              const rBody = el('div', '', 'r5-card-more-body');
              const extraPairs = [
                ['UTR / Reference', textOrDash(d.transaction_ref || c.reference)],
                ['Payment Proof', d.proof_provider === 'SUPABASE_STORAGE' && d.proof_ref ? 'Attached' : 'None']
              ];
              if (rfAmt > 0) extraPairs.push(['Refunded', fmtINR(rfAmt)], ['Net Receipt', fmtINR(netRx)]);
              rBody.append(kvGrid(extraPairs));

              const secCtr = el('div', '', 'pv2-controls');
              if (d.proof_provider === 'SUPABASE_STORAGE' && d.proof_ref) {
                secCtr.append(r530Action(btn('View Proof', () => openPrivateProofModal(d.proof_ref), 'pv2-action'),'file-text'));
              }
              if (!r.isAudit && c.verification_state !== 'VOID') {
                if (d.bank_verified === false) {
                  secCtr.append(btn('Confirm Bank', async () => {
                    if (!await r53Confirm('Confirm bank payment check?')) return;
                    await r5Call('receipt_confirm_bank', { canonical_receipt_id: c.id, idempotency_key: newIdemKey('bank') });
                    invalidateWorkspace(project.customer.id); host.showMessage?.('Bank verification recorded.'); await afterWrite();
                  }, 'pv2-action'));
                }
                secCtr.append(r530Action(btn('Edit', () => openReceiptEditModal(rx, afterWrite), 'pv2-action'),'pencil'));
                secCtr.append(r530Action(btn('Refund', () => openRefundModal(ws, null, afterWrite, c.id), 'pv2-action'),'undo-2'));
                secCtr.append(r530Action(btn('Cancel Entry', () => openVoidReceiptModal(c.id, project.customer.id, afterWrite), 'r4c3-btn danger'),'trash-2'));
              }
              if (secCtr.children.length) rBody.append(secCtr);
              rMore.append(rBody);
              row.append(rMore);
            } else {
              row.append(kvGrid([['Details', 'Bank & proof details restricted']]));
            }
            stack.append(row);
          }
          rec.append(stack);
          area.append(rec);
          payEntries.push({id:'history',title:'Customer Payment History',sub:receipts.length+' receipts',tone:heroTone,iconKey:'history',nodes:[rec]});
        }

        if (refunds.length) {
          const rbox = el('section', '', 'dp-group');
          rbox.append(el('h3', 'Refund History'));
          for (const rf of refunds) {
            const line = el('div', '', 'pv2-receipt');
            line.append(
              el('div', `${fmtINR(rf.refund_amount)} (${rf.refund_scope}) · ${fmtDate(rf.refund_date)} · Account: ${textOrDash(rf.refund_account_label)} · Post-Status: ${rf.post_status}`),
              badge(rf.post_status === 'PERMANENTLY_CLOSED' ? 'Permanently Closed' : rf.post_status, rf.post_status === 'PERMANENTLY_CLOSED' ? 'red' : 'orange')
            );
            rbox.append(line);
          }
          area.append(rbox);
          const history=payEntries.find(e=>e.id==='history');
          if(history)history.nodes.push(rbox);else payEntries.push({id:'history',title:'Customer Payment History',sub:'Refund history',tone:heroTone,iconKey:'history',nodes:[rbox]});
        }
        if(!payEntries.some(e=>e.id==='history')){
          const empty=el('section','','r4c3-card');empty.append(el('h3','Customer Payment History'),el('p','No recorded receipts.','r4c3-sub'));area.append(empty);
          payEntries.push({id:'history',title:'Customer Payment History',sub:'0 receipts',tone:heroTone,iconKey:'history',nodes:[empty]});
        }
        mountWorkspaceDeck(area,payEntries,{focus:true});
      })
      .catch(err => {
        if (!area.isConnected) return;
        area.replaceChildren(
          el('div', err?.message || 'Unable to load payment records.', 'r4c3-note err'),
          btn('Retry', () => refresh(), 'r4c3-btn primary')
        );
      });
    return refresh(!preloadedWs);
  } // Existing selected service cards + clean Add or Update Services selector
  function mountR5Services(servicesHost, project, catalog, ws, onDone) {
    const r = roleInfo(host.getUser());
    if (!servicesHost || !Array.isArray(catalog)) return;

    const existing = (Array.isArray(ws?.services) ? ws.services : []).filter(s=>!r.isDev||(s.assigned_dev?.assignee_id===host.getUser()?.id&&r.roles.includes(s.category==='MAJOR'?'MAJOR_DEV':'PRIMARY_DEV')));
    const wrap = el('div', '', 'r5-services-stack'), serviceEntries=[];

    // 10.1 Existing selected service cards grouped Primary Green & Major Purple using native CRM cp-card styling
    for (const [grpCat, title, tone, cpTone] of [['PRIMARY', 'Primary Services', 'tone-green', 'mint'], ['MAJOR', 'Major Services', 'tone-purple', 'rose']]) {
      const grpList = existing.filter(s => s.category === grpCat);
      if (!grpList.length) continue;
      wrap.append(el('h4', title, 'r5-group-lbl'));
      const gGrid = el('div', '', 'r4u-grid');
      for (const s of grpList) {
        const dsc = discountText(s.original_service_amount, s.agreed_amount);
        const card = el('article', '', `cp-card r5-assign-card ${s.state === 'CLOSED' ? 'tone-red' : tone}`);
        card.dataset.cpTone = cpTone; card.dataset.r530Tone = r530ServiceTone(s);
        const hd = el('div', '', 'cp-card-head');
        hd.append(r530ServiceTitle(s.instance_label || s.short_code), svcStateBadge(s));
        card.append(hd);
        if(host.openServiceProject&&window.r9CanOpen?.())card.append(btn('Open Service Project',()=>host.openServiceProject(s.id),'r4c3-btn'));
        if(!r.isDev)card.append(
          r530Metrics([['Service Amount',dsc.origLabel],['Agreed',fmtINR(s.agreed_amount)]]),
          el('div', `Discount: ${dsc.discLabel}`, 'cp-row')
        );else card.append(el('p','View your service value in Payments.','r4c3-sub'));
        gGrid.append(card);
        serviceEntries.push({id:s.id,title:s.instance_label||s.short_code,sub:(s.state==='CLOSED'?'Permanently Closed':s.state==='PAUSED'?'On Hold':'Active')+' · '+(s.billing_type==='MONTHLY'?'Monthly':'One-Time'),tone:workspaceServiceTone(s),icon:workspaceServiceIcon(s),nodes:[card]});
      }
      wrap.append(gGrid);
    }
    if (!existing.length) {
      wrap.append(el('div', 'No services configured yet. Add services below or use Add First Payment.', 'r4c3-note'));
    }

    // 10.2 Clean toggleable Add or Update Services selector (only active for Admin)
    if (r.isAdmin && !r.isAudit) {
      const editorBox = el('div', '', 'cp-card r5-services-card');
      editorBox.hidden = existing.length > 0;
      const toggleBtn = btn(existing.length ? '+ Add or Update Services' : 'Hide Service Selector', () => {
        editorBox.hidden = !editorBox.hidden;
        toggleBtn.textContent = editorBox.hidden ? '+ Add or Update Services' : 'Hide Service Selector';
      }, 'r4c3-btn primary');
      wrap.append(el('div', '', 'r4c3-actions'));
      wrap.lastChild.append(toggleBtn);

      const form = trackDirty(document.createElement('form'));
      form.className = 'r4u-form';
      const picks = [];
      for (const [grp, gLabel, gCls] of [['PRIMARY', 'PRIMARY SERVICES — 4 Services', 'tone-green'], ['MAJOR', 'MAJOR SERVICES — 5 Services', 'tone-purple']]) {
        const catList = catalog.filter(c => (c.category || 'PRIMARY') === grp);
        if (!catList.length) continue;
        const gCard = el('div', '', 'r5-cat-box ' + gCls);
        gCard.append(el('h4', grp+' SERVICES — '+catList.length+' Services', 'r5-group-lbl'));
        const list = el('div', '', 'r5-svc-list');
        for (const c of catList) {
          const match = existing.find(s => s.catalog_service_id === c.id && s.state !== 'CLOSED') || existing.find(s => s.catalog_service_id === c.id);
          const det = document.createElement('details'); det.className = 'r5-svc-item';
          if (match && match.state !== 'CLOSED') det.open = false; // compact by default, expands below header on click/check
          const sum = document.createElement('summary'); sum.className = 'r5-svc-sum';
          const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!match && match.state !== 'CLOSED';
          cb.disabled = match?.state === 'CLOSED';
          cb.addEventListener('click', e => e.stopPropagation());
          cb.addEventListener('change', () => { if (cb.checked) det.open = true; });
          const lbl = r530ServiceTitle(c.label); lbl.classList.add('r5-svc-name');
          const st = match ? svcStateBadge(match) : badge('Unselected', 'grey');
          const arrow = el('span', '▾', 'r5-svc-arrow');
          sum.append(cb, lbl, st, arrow);

          const body = el('div', '', 'r5-svc-body');
          const billSel = makeSelect(grp === 'MAJOR' ? [['ONE_TIME', 'One-Time'], ['MONTHLY', 'Monthly']] : [['MONTHLY', 'Monthly'], ['ONE_TIME', 'One-Time']], match?.billing_type || (grp === 'MAJOR' ? 'ONE_TIME' : 'MONTHLY'));
          const origInp = document.createElement('input'); origInp.type = 'number'; origInp.min = '0'; origInp.step = '0.01'; origInp.placeholder = 'Not Set';
          if (match?.original_service_amount != null) origInp.value = String(match.original_service_amount);
          const agrInp = document.createElement('input'); agrInp.type = 'number'; agrInp.min = '0.01'; agrInp.step = '0.01'; agrInp.placeholder = 'Agreed Amount (₹)';
          if (match?.agreed_amount != null) agrInp.value = String(match.agreed_amount);
          const stSel = makeSelect([['ACTIVE', 'Active'], ['PAUSED', 'On Hold']], match?.state === 'PAUSED' ? 'PAUSED' : 'ACTIVE');
          const dscNote = el('small', '', 'r4c3-sub');
          const updDsc = () => {
            const d = discountText(origInp.value, agrInp.value);
            dscNote.textContent = `Service Amount: ${d.origLabel} · Discount: ${d.discLabel}`;
          };
          origInp.addEventListener('input', updDsc); agrInp.addEventListener('input', updDsc); updDsc();
          body.append(fieldWrap('Billing Type', billSel), fieldWrap('Service Amount', origInp), fieldWrap('Agreed Amount (₹)', agrInp), fieldWrap('Service Status', stSel), dscNote);
          det.append(sum, body);
          list.append(det);
          picks.push({ c, match, cb, billSel, origInp, agrInp, stSel });
        }
        gCard.append(list);
        form.append(gCard);
      }

      const reasonInp = document.createElement('input'); reasonInp.placeholder = 'Reason for service update (optional)'; reasonInp.maxLength = 500;
      const errEl = el('div', '', 'r4u-err');
      const saveBtn = btn('Save Services', () => {}, 'r4c3-btn primary'); saveBtn.type = 'submit';
      form.append(fieldWrap('Change Note', reasonInp), errEl, el('div', '', 'r4c3-actions'));
      form.lastChild.append(saveBtn);

      form.addEventListener('submit', async e => {
        e.preventDefault(); errEl.textContent = '';
        const activePicks = picks.filter(x => x.cb.checked && x.match?.state !== 'CLOSED');
        if (!activePicks.length) { errEl.textContent = 'Select at least one service.'; return; }
        const servicesPayload = [];
        for (const x of activePicks) {
          const agr = Number(x.agrInp.value);
          if (!Number.isFinite(agr) || agr <= 0) { errEl.textContent = `Enter a positive Agreed Amount for ${x.c.label}.`; return; }
          servicesPayload.push({
            r4_service_id: x.match?.id || null,
            catalog_service_id: x.c.id,
            instance_label: x.c.label,
            billing_type: x.billSel.value,
            state: x.stSel.value,
            original_service_amount: x.origInp.value !== '' ? Number(x.origInp.value) : null,
            agreed_amount: agr
          });
        }
        saveBtn.disabled = true;
        try {
          await r5Call('services_sync', {
            customer_id: project.customer.id, project_id: project.id,
            services: servicesPayload, reason: reasonInp.value.trim() || 'Services updated',
            idempotency_key: newIdemKey('svcs')
          });
          invalidateWorkspace(project.customer.id);
          form.dataset.r5Dirty = 'false';
          host.showMessage?.('Services saved and synchronized.');
          if (onDone) await onDone();
        } catch (err) { errEl.textContent = err?.message || 'Unable to save services.'; saveBtn.disabled = false; }
      });

      editorBox.append(form);
      wrap.append(editorBox);
    }

    servicesHost.replaceChildren(wrap);
    mountWorkspaceDeck(wrap,serviceEntries,{focus:true});
    for(const n of wrap.querySelectorAll(':scope > .r5-group-lbl,:scope > .r4u-grid'))n.classList.add('wallet-ws-legacy-hidden');
  }

  // Section 11 & 12 — Assignments Dashboard (Clickable grouped existing cards + Clean Manage Assignments + Handover)
  function r530RoleTitle(title, sub, icon) {
    const box = el('span','','r530-service-title r5-svc-name');
    const copy = el('span','','r530-title-copy');
    copy.append(el('strong',title),el('small',sub));
    box.append(r530Icon(icon),copy); return box;
  }
  function mountUnifiedAssignments(container, project, assignees = [], onDone = null, preloadedWs = null, serviceId = null) {
    if (!host || !container || !project?.customer?.id) return;
    const r = roleInfo(host.getUser());
    if (!r.isAdmin && !r.isRM && !r.isDev) return;

    const refresh = (forceFetch = true) => (forceFetch || !preloadedWs ? readWorkspace(project.customer.id, true) : Promise.resolve(preloadedWs))
      .then(ws => {
        if (!container.isConnected) return;
        const services = (Array.isArray(ws?.services) ? ws.services : []).filter(s=>!serviceId||s.id===serviceId);
        container.replaceChildren();

        // 11.1 & 11.2 Clickable grouped existing assignment cards
        const existingWrap = el('div', '', 'r5-services-stack');
        const focusControls = new Map();
        const roleNodes={RM:[],PRIMARY:[],MAJOR:[]};

        // Common RM Card (Golden)
        const rmDet = document.createElement('details'); rmDet.className = 'r5-assign-card tone-gold';
        const rmSum = document.createElement('summary'); rmSum.className = 'r5-svc-sum';
        rmSum.append(r530RoleTitle('Relationship Manager',ws.common_rm?.name || 'Unassigned','user-round'), badge(ws.common_rm ? 'Assigned' : 'Unassigned', ws.common_rm ? 'green' : 'grey'), el('span', '▾', 'r5-svc-arrow'));
        rmDet.append(rmSum);
        const rmBody = el('div', '', 'r5-svc-body');
        rmBody.append(el('small', ws.common_rm?.assigned_at ? `Assigned: ${fmtStamp(ws.common_rm.assigned_at)}` : 'No RM currently assigned.', 'r4c3-sub'));
        if ((ws.rm_history || []).length) {
          for (const rh of ws.rm_history.slice(0, 5)) rmBody.append(el('small', `${textOrDash(rh.previous_rm)} → ${textOrDash(rh.new_rm)} (${rh.reason}) · ${fmtStamp(rh.changed_at)}`, 'r4c3-sub'));
        }
        rmDet.append(rmBody);
        existingWrap.append(rmDet);roleNodes.RM.push(rmDet);

        // Grouped Developer Cards per Category (Primary Green / Major Purple)
        for (const [catKey, title, tone] of [['PRIMARY', 'PRIMARY DEVELOPER', 'tone-green'], ['MAJOR', 'MAJOR DEVELOPER', 'tone-purple']]) {
          const catSvcs = services.filter(s => s.category === catKey);
          const byDev = new Map();
          for (const s of catSvcs) {
            const k = s.assigned_dev?.assignee_id || 'UNASSIGNED';
            if (!byDev.has(k)) byDev.set(k, { dev: s.assigned_dev, svcs: [] });
            byDev.get(k).svcs.push(s);
          }
          for (const [devKey, grp] of byDev) {
            if (devKey === 'UNASSIGNED' && catSvcs.length === 0) continue;
            const det = document.createElement('details'); det.className = `r5-assign-card ${tone}`;
            const sum = document.createElement('summary'); sum.className = 'r5-svc-sum';
            const names = grp.svcs.map(x => x.instance_label || x.short_code).join(', ');
            const label = grp.dev
              ? `${title} · ${grp.dev.name} (${names}) · ${grp.dev.days}d`
              : `${title} · Unassigned (${names})`;
            sum.append(r530RoleTitle(title, (grp.dev?.name || 'Unassigned')+' · '+grp.svcs.length+' service'+(grp.svcs.length===1?'':'s'), 'users-round'), badge(grp.dev ? 'Assigned' : 'Unassigned', grp.dev ? 'green' : 'grey'), el('span', '▾', 'r5-svc-arrow'));
            det.append(sum);
            const body = el('div', '', 'r5-svc-body');
            if (grp.dev) {
              body.append(el('small', `Assigned Date: ${fmtStamp(grp.dev.assigned_at)} · Total Days: ${grp.dev.days} · Status: ${grp.dev.account_state}`, 'r4c3-sub'));
            }
            for (const s of grp.svcs) {
              const sRow = el('div', '', 'r5-track-row');
              sRow.append(r530ServiceTitle(s.instance_label || s.short_code), svcStateBadge(s));
              if (r.isAdmin && !r.isAudit && s.state !== 'CLOSED') {
                const sActs = el('div', '', 'r4c3-actions');
                if(s.state === 'ACTIVE' && s.advance_verified === true) sActs.append(btn(grp.dev ? 'Change Developer' : 'Assign Developer', () => {
                  const sel = focusControls.get(s.id);
                  if (sel) { sel.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); sel.focus?.(); }
                }, 'r4c3-btn'));
                if (grp.dev) {
                  sActs.append(btn('Remove Assignment', async () => {
                    const why = await r56Prompt(`Remove ${grp.dev.name} from ${s.instance_label}? Enter reason:`);
                    if (!why || !why.trim()) return;
                    await r5Call('assignments_save', {
                      customer_id: project.customer.id, reason: why.trim(),
                      assignments: [{ r4_service_id: s.id, assignee_id: null }], idempotency_key: newIdemKey('remdev')
                    });
                    invalidateWorkspace(project.customer.id);
                    host.showMessage?.(`Assignment removed for ${s.instance_label}. Service preserved cleanly.`);
                    if (onDone) await onDone(); else await refresh(true);
                  }, 'r4c3-btn'));
                }
                sRow.append(sActs);
              }
              body.append(sRow);
            }
            det.append(body);
            existingWrap.append(det);roleNodes[catKey].push(det);
          }
        }
        container.append(existingWrap);
        const roleEntries=()=>[
          {id:'RM',title:'Relationship Manager',sub:ws.common_rm?.name||'Unassigned',tone:'gold',iconKey:'user-round',nodes:roleNodes.RM},
          ...[['PRIMARY','Primary Developer','teal'],['MAJOR','Major Developer','partialPromise']].filter(([cat])=>roleNodes[cat].length).map(([cat,title,tone])=>{
            const list=services.filter(x=>x.category===cat),names=[...new Set(list.map(x=>x.assigned_dev?.name||'Unassigned'))];
            return {id:cat,title,sub:names.join(', '),tone,iconKey:'users-round',nodes:roleNodes[cat]};
          })
        ];

        if (!services.length) {
          container.append(el('p', 'Select customer services first before assigning service-wise developers.', 'r4c3-note'));
          return;
        }

        // 11.3 Clean Manage Assignments Section (RM -> Primary Services -> Major Services -> Summary -> Save Assignments -> History)
        if (r.isAdmin && !r.isAudit) {
          const form = trackDirty(document.createElement('form'));
          form.className = 'r4u-form cp-card';
          form.append(el('h3', 'Manage Assignments'));

          // RM Golden Card
          const rmCard = el('section', '', 'r5-assign-card tone-gold');
          rmCard.append(el('h4', 'Relationship Manager'));
          if(serviceId)rmCard.append(el('small','RM assignment is shared across this customer’s services.','r4c3-sub'));
          const rmSel = makeSelect([['', 'Unassigned'], ...assignees.filter(a => a.role === 'RM').map(a => [a.id, a.name])], ws.common_rm?.rm_user_id || '');
          rmCard.append(fieldWrap('Select RM', rmSel));
          form.append(rmCard);roleNodes.RM.push(rmCard);

          const rowCtrls = [];
          for (const [catKey, title, tone] of [['PRIMARY', 'Primary Services', 'tone-green'], ['MAJOR', 'Major Services', 'tone-purple']]) {
            const list = services.filter(s => s.category === catKey);
            if (!list.length) continue;
            const card = el('section', '', `r5-assign-card ${tone}`);
            card.append(el('h4', title));
            const roleKey = catKey === 'MAJOR' ? 'MAJOR_DEV' : 'PRIMARY_DEV';
            const devs = assignees.filter(a => a.role === roleKey && !a.suspended);
            const checked = new Set();

            for (const s of list) {
              const row = el('div', '', 'r4u-assign-row');
              const eligible = s.state === 'ACTIVE' && s.advance_verified === true;
              const hd = el('div', '', 'r5-svc-sum');
              const cb = document.createElement('input'); cb.type = 'checkbox'; cb.disabled = !eligible;
              cb.addEventListener('change', () => { if (cb.checked) checked.add(s.id); else checked.delete(s.id); });
              const svcTitle=r530ServiceTitle(s.instance_label || s.short_code); svcTitle.classList.add('r5-svc-name'); hd.append(cb,svcTitle,svcStateBadge(s));
              row.append(hd);

              const curId = s.assigned_dev?.assignee_id || '';
              const devSel = makeSelect([['', 'Unassigned'], ...devs.map(d => [d.id, d.name])], curId);
              devSel.disabled = !eligible;
              if (!eligible) row.append(el('small', s.state === 'ACTIVE' ? 'Awaiting verified service payment. New assignment unavailable.' : 'Service is not active.', 'r4c3-sub'));
              focusControls.set(s.id, devSel);
              const cycleSel = makeSelect([
                ['CONTINUATION', 'Continue Existing Campaign'],
                ['FRESH_START', 'Start Fresh Campaign']
              ], s.active_cycle?.cycle_mode || 'CONTINUATION');
              cycleSel.disabled = !eligible;
              const startDateWrap = (() => {
                const sdInp = document.createElement('input'); sdInp.type = 'date'; sdInp.value = istToday(); sdInp.max = istToday();
                sdInp.disabled = !eligible;
                const w = fieldWrap('Fresh Campaign Start Date', sdInp);
                w.hidden = catKey !== 'PRIMARY' || !curId || cycleSel.value !== 'FRESH_START';
                return { wrap: w, inp: sdInp };
              })();
              const cycleWrap = fieldWrap('Campaign Handover Option', cycleSel);
              const syncHandoverVisibility = () => {
                const showCycle = catKey === 'PRIMARY' && Boolean(devSel.value);
                cycleWrap.hidden = !showCycle;
                startDateWrap.wrap.hidden = !showCycle || cycleSel.value !== 'FRESH_START';
              };
              syncHandoverVisibility();
              devSel.addEventListener('change', () => { syncHandoverVisibility(); updSummary(); });
              cycleSel.addEventListener('change', syncHandoverVisibility);
              row.append(fieldWrap('Developer', devSel), ...(catKey === 'PRIMARY' ? [cycleWrap, startDateWrap.wrap] : []));
              card.append(row);
              rowCtrls.push({ service: s, eligible, devSel, cycleSel, startDateInp: startDateWrap.inp, syncHandoverVisibility });
            }

            if (list.length > 1) {
              const bulkRow = el('div', '', 'r4u-bulk-bar');
              const bSel = makeSelect([['', 'Choose developer'], ...devs.map(d => [d.id, d.name])], '');
              const bBtn = btn('Apply to Checked', () => {
                if (!checked.size) { host.showMessage?.('Tick at least one service first.'); return; }
                if (!bSel.value) { host.showMessage?.('Choose a developer.'); return; }
                for (const rc of rowCtrls) {
                  if (rc.eligible && checked.has(rc.service.id)) { rc.devSel.value = bSel.value; rc.syncHandoverVisibility(); }
                }
                form.dataset.r5Dirty = 'true';
                updSummary();
              }, 'r4c3-btn');
              bulkRow.append(fieldWrap('Assign Multiple Services', bSel), bBtn);
              card.append(bulkRow);
            }
            form.append(card);roleNodes[catKey].push(card);
          }

          const sumBox = el('div', '', 'r4c3-note');
          let assignmentDeck;
          function updSummary() {
            const pList = rowCtrls.filter(x => x.service.category === 'PRIMARY');
            const mList = rowCtrls.filter(x => x.service.category === 'MAJOR');
            const active=rowCtrls.filter(x=>x.service.state!=='CLOSED'),assigned=active.filter(x=>x.devSel.value).length;
            sumBox.replaceChildren(el('strong','Assignment Summary'),r530Metrics([['RM',rmSel.value?'Assigned':'Unassigned'],['Assigned',assigned],['Remaining',active.length-assigned],...['PRIMARY','MAJOR'].filter(cat=>active.some(x=>x.service.category===cat)).map(cat=>{const group=active.filter(x=>x.service.category===cat),n=group.filter(x=>x.devSel.value).length;return [cat==='PRIMARY'?'Primary':'Major',n+' assigned / '+(group.length-n)+' remaining'];})],3));
            assignmentDeck?.update('summary',assigned+' assigned · '+(active.length-assigned)+' remaining');
            assignmentDeck?.update('RM',rmSel.selectedOptions[0]?.textContent||'Unassigned');
            for(const [cat,list] of [['PRIMARY',pList],['MAJOR',mList]])assignmentDeck?.update(cat,[...new Set(list.map(x=>x.devSel.selectedOptions[0]?.textContent||'Unassigned'))].join(', '));
          }
          rmSel.addEventListener('change', updSummary);
          updSummary();

          const reasonInp = document.createElement('input'); reasonInp.placeholder = 'Transfer / assignment reason'; reasonInp.maxLength = 500;
          const errEl = el('div', '', 'r4u-err');
          const saveBtn = btn('Save Assignments', () => {}, 'r4c3-btn primary'); saveBtn.type = 'submit';
          form.append(sumBox, fieldWrap('Reason', reasonInp), errEl, el('div', '', 'r4c3-actions'));
          form.lastChild.append(saveBtn);

          form.addEventListener('submit', async e => {
            e.preventDefault(); errEl.textContent = ''; saveBtn.disabled = true;
            try {
              await r5Call('assignments_save', {
                customer_id: project.customer.id,
                ...((rmSel.value||'')!==(ws.common_rm?.rm_user_id||'')?{rm_user_id:rmSel.value||null}:{}),
                reason: reasonInp.value.trim() || 'Service-wise assignments updated',
                assignments: rowCtrls.filter(x => x.eligible).map(x => ({
                  r4_service_id: x.service.id,
                  assignee_id: x.devSel.value || null,
                  cycle_mode: x.cycleSel?.value || 'CONTINUATION',
                  start_date: (x.cycleSel?.value === 'FRESH_START' && x.startDateInp?.value) ? x.startDateInp.value : null
                })),
                idempotency_key: newIdemKey('asg')
              });
              invalidateWorkspace(project.customer.id);
              form.dataset.r5Dirty = 'false';
              host.showMessage?.('Assignments saved. Previous assignee access updated cleanly.');
              if (onDone) await onDone(); else await refresh(true);
            } catch (err) { errEl.textContent = err?.message || 'Unable to save assignments.'; saveBtn.disabled = false; }
          });

          container.append(form);
          const entries=roleEntries();entries.push({id:'summary',title:'Assignment Summary',tone:'slate',iconKey:'clipboard-list',nodes:[sumBox]});
          assignmentDeck=mountWorkspaceDeck(form,entries,{focus:true});updSummary();
          existingWrap.classList.add('wallet-ws-legacy-hidden');
          form.querySelector(':scope > h3')?.remove();
        } else {
          const active=services.filter(s=>s.state!=='CLOSED'),assigned=active.filter(s=>s.assigned_dev?.assignee_id).length;
          const sb=el('div','','r4c3-card');sb.append(r530Metrics([['Assigned',assigned],['Remaining',active.length-assigned],...['PRIMARY','MAJOR'].filter(cat=>active.some(x=>x.category===cat)).map(cat=>{const group=active.filter(x=>x.category===cat),n=group.filter(x=>x.assigned_dev?.assignee_id).length;return [cat==='PRIMARY'?'Primary':'Major',n+' assigned / '+(group.length-n)+' remaining'];})]));existingWrap.append(sb);
          mountWorkspaceDeck(existingWrap,[...roleEntries(),{id:'summary',title:'Assignment Summary',sub:assigned+' assigned · '+(active.length-assigned)+' remaining',tone:'slate',iconKey:'clipboard-list',nodes:[sb]}],{focus:true});
        }

        const hist = (ws.assignment_history || []).filter(h=>!serviceId||h.r4_service_id===serviceId);
        if (hist.length) {
          const det = document.createElement('details'); det.className = 'r5-svc-item';
          det.append(el('summary', `Assignment History (${hist.length})`, 'r5-svc-sum'));
          const hlist = el('div', '', 'r5-svc-body');
          for (const h of hist) {
            hlist.append(el('div', `${h.service_label} · ${h.assignee_name} (${h.role}) · ${fmtStamp(h.assigned_at)}${h.ended_at ? ' → Ended: ' + fmtStamp(h.ended_at) + (h.end_reason ? ' (' + h.end_reason + ')' : '') : ' (Current)'}`, 'r4c3-sub'));
          }
          det.append(hlist);
          container.append(det);
        }
      })
      .catch(err => {
        if (!container.isConnected) return;
        container.replaceChildren(
          el('div', err?.message || 'Unable to load service assignments.', 'r4c3-note err'),
          btn('Retry', () => refresh(true), 'r4c3-btn primary')
        );
      });
    return refresh(!preloadedWs);
  }

  // Sections 14 & 15 — Restore & Extend Original Work Progress Architecture (zero replacement of existing controls/state)
  function isServiceLiveTruth(s, project) {
    if (!s) return false;
    if (s.state === 'CLOSED') return false;
    if (s.original_live || s.primary_work_stage === 'Campaign Live') return true;
    if ((s.campaign_metrics || []).some(c => c.status === 'LIVE')) return true;
    const lbl = s.instance_label || '';
    if (/google/i.test(lbl) && /LIVE/i.test(project?.primary?.google_status || '')) return true;
    if (/meta/i.test(lbl) && /LIVE/i.test(project?.primary?.meta_status || '')) return true;
    return false;
  }
  function serviceStartDateTruth(s, project) {
    if (!s) return null;
    if (s.original_live) return s.original_live;
    const liveMc = (s.campaign_metrics || []).find(c => c.first_live_at);
    if (liveMc?.first_live_at) return String(liveMc.first_live_at).slice(0, 10);
    if (s.active_cycle?.start_date) return s.active_cycle.start_date;
    if (isServiceLiveTruth(s, project) && project?.primary?.campaign_start_date) return project.primary.campaign_start_date;
    return null;
  }

  function mountR5WorkProgress(workHost, project, ws, onDone, sectionMode=null) {
    if (!workHost) return;
    restoreWorkspaceDeck(workHost);
    for(const p of workHost.querySelectorAll(':scope > [data-sw-progress-type]'))p.classList.remove('wallet-ws-legacy-hidden');
    for (const stale of workHost.querySelectorAll('.r5-work-ext')) stale.remove();

    const svcs = Array.isArray(ws?.services) ? ws.services : [];
    if (!svcs.length) {
      if (!workHost.children.length) {
        workHost.append(el('div', 'No services configured yet. Existing project controls appear once operational.', 'r4c3-note r5-work-ext'));
      }
      return;
    }

    const r = roleInfo(host.getUser());
    const canWriteService = s => sectionMode!=='quality'&&sectionMode!=='campaign'&&s.state !== 'CLOSED' && !r.isAudit && (r.isSuperEdit || (r.isDev && s.assigned_dev?.assignee_id === host.getUser()?.id));
    const canApproveCreativeOrDesign = s => (!sectionMode||sectionMode==='quality')&&s.state !== 'CLOSED' && !r.isAudit && r.isAdmin;

    // 14.1 Authoritative Project Summary Card (uses actual campaign + primary_progress + r4 state; zero fabricated defaults)
    const primList = svcs.filter(s => s.category === 'PRIMARY');
    const liveCnt = primList.filter(s => isServiceLiveTruth(s, project)).length;
    const sumCard = el('article', '', 'cp-card r5-work-ext');
    sumCard.dataset.cpTone = 'blue';
    sumCard.append(
      el('h3', `Project Summary · ${textOrDash(ws.project_code || project?.short_code)}`),
      r530Metrics([['Primary',primList.length],['Live',liveCnt],['In Progress',Math.max(0,primList.length-liveCnt)],['Major',svcs.length-primList.length]])
    );
    if(!sectionMode)workHost.prepend(sumCard);
    const workEntries=[{id:'summary',title:'Project Summary',sub:liveCnt+' live · '+Math.max(0,primList.length-liveCnt)+' in progress',tone:'slate',iconKey:'activity',nodes:[sumCard]}];
    const usedGroups=new Set();
    const legacyGroups=[...workHost.querySelectorAll('.d-group')];

    // Index existing crm.js platform cards so we extend IN PLACE rather than deleting original controls!
    const findOriginalGroupCard = (svc) => {
      const lbl = String(svc.instance_label || '').toLowerCase();
      const cards = [...workHost.querySelectorAll('.d-group, .cp-card, fieldset')];
      if (lbl.includes('google')) return cards.find(c => /Google Ads Workspace/i.test(c.textContent || ''));
      if (lbl.includes('meta')) return cards.find(c => /Meta Ads Workspace/i.test(c.textContent || ''));
      const prefix = lbl.split(' ')[0];
      return prefix ? cards.find(c => {const t=(c.querySelector('summary,h3,h4')?.textContent||'').toLowerCase();return t.includes(prefix)&&t.includes('workspace');}) : null;
    };

    for (const s of svcs) {
      const liveNow = isServiceLiveTruth(s, project);
      const liveStart = serviceStartDateTruth(s, project);
      const isGoogle = /google/i.test(s.instance_label || '');
      const isMeta = /meta/i.test(s.instance_label || '');
      const tone = s.state === 'CLOSED' ? 'tone-red' : isGoogle ? 'tone-gold' : isMeta ? 'tone-blue' : s.category === 'MAJOR' ? 'tone-purple' : 'tone-green';

      const ext = document.createElement('details');
      ext.className = `r5-work-card r5-work-ext ${tone}`; ext.dataset.r530Tone = r530ServiceTone(s);
      const sum = document.createElement('summary'); sum.className = 'r5-svc-sum';
      const statusLabel = s.state === 'CLOSED'
        ? 'Permanently Closed'
        : s.category === 'PRIMARY'
          ? (liveNow ? 'LIVE' : textOrDash(s.primary_work_stage || (isGoogle ? project?.primary?.google_status : isMeta ? project?.primary?.meta_status : '') || 'In Progress'))
          : textOrDash(s.major_work?.work_stage || 'In Progress');
      sum.append(
        r530ServiceTitle(s.instance_label || s.short_code, 'Dev: '+(s.assigned_dev?.name || 'Unassigned')+' · '+statusLabel),
        liveNow ? badge('LIVE', 'green') : svcStateBadge(s),
        el('span', '▾', 'r5-svc-arrow')
      );
      ext.append(sum);

      const body = el('div', '', 'r5-svc-body');
      if((!sectionMode||sectionMode==='work')&&window.r9CanOpen?.())body.append(btn(sectionMode?'View / Update Stage':'Live Work Progress',()=>window.runRead(()=>sectionMode?window.r9Quick(s.id,true):window.r10TimelinePage(s.id,()=>window.r9Quick(s.id,true))),'r4c3-btn'));
      if(!sectionMode&&window.r8CanOpen?.())body.append(btn('Quality Review & Customer Approval',()=>window.runRead(()=>window.r8List({id:s.id,label:s.instance_label,customer:project?.customer?.display_name,state:s.state,stage:s.primary_work_stage||s.major_work?.work_stage},'all')),'r4c3-btn'));
      if (s.state === 'CLOSED') {
        body.append(el('div', `Service Permanently Closed (${textOrDash(s.closure_reason)}). Active work updates stopped.`, 'r4c3-note err'));
      }

      if (s.category === 'PRIMARY'&&(!sectionMode||['work','campaign'].includes(sectionMode))) {
        const cyc = s.active_cycle;
        const camps = s.campaign_metrics || [];
        const infoRow = el('div', '', 'r5-cycle-row');
        infoRow.append(
          r530Metrics([['Status',statusLabel],['First Live',liveStart?fmtDate(liveStart):'Not Started'],['Handover',cyc?.cycle_mode==='FRESH_START'?'Fresh Campaign Start':'Continue Existing Campaign'],['Running Days',liveStart?(cyc?.running_days??calcDaysFrom(liveStart)):0]])
        );
        if(sectionMode!=='campaign')body.append(infoRow);

        if ((!sectionMode||sectionMode==='campaign')&&camps.length) {
          const mcCard = el('div', '', 'r4c3-note');
          mcCard.append(el('h4', 'Campaign Information & Performance'));
          for (const mc of camps) {
            mcCard.append(el('div', `${mc.name} (${mc.platform}) · ${mc.status} · Daily Budget: ${fmtINR(mc.daily_budget)} · First Live: ${mc.first_live_at ? fmtDate(String(mc.first_live_at).slice(0, 10)) : 'Not Live'}`, 'r4c3-sub'));
            for (const wr of mc.weekly_reports || []) {
              mcCard.append(el('small', `Weekly (${fmtDate(wr.week_start)}): Leads ${textOrDash(wr.metrics?.leads)} · Conversions ${textOrDash(wr.metrics?.conversions)}`, 'r4c3-sub'));
            }
            for (const mr of mc.monthly_reports || []) {
              mcCard.append(el('small', `Monthly (${mr.reporting_month}): Leads ${textOrDash(mr.metrics?.leads)} · Conversions ${textOrDash(mr.metrics?.conversions)}`, 'r4c3-sub'));
            }
          }
          body.append(mcCard);
        }
      }

      // 14.2 Multi-link Google Drive Creatives & Videos (Watch Video + Edit Link + Creative History + Approval)
      const crList = s.creatives || [];
      const crBox = el('div', '', 'r5-creatives-box');
      crBox.append(el('h4', `Videos & Creatives (${crList.length})`));
      if (!crList.length) crBox.append(el('small', 'No Google Drive links added yet.', 'r4c3-sub'));
      for (const cr of crList) {
        const line = el('div', '', 'r5-creative-row');
        const infoDiv = el('div');
        infoDiv.append(
          el('strong', `${cr.title} (${cr.creative_type || 'VIDEO'})`),
          el('small', `Google Drive · Added by ${textOrDash(cr.uploaded_by_name)} · ${fmtStamp(cr.created_at)}${cr.remarks ? ' · ' + cr.remarks : ''}`, 'r4c3-sub')
        );
        line.append(infoDiv, badge(cr.approval_status === 'APPROVED' ? 'Approved' : cr.approval_status === 'CHANGES_REQUIRED' ? 'Changes Required' : 'Pending', cr.approval_status === 'APPROVED' ? 'green' : cr.approval_status === 'CHANGES_REQUIRED' ? 'orange' : 'sky'));
        const acts = el('div', '', 'r4c3-actions');
        acts.append(btn('▶ Watch Video', () => openGDrivePlayerModal(cr, { customerName: project?.customer?.display_name, projectCode: ws.project_code || project?.short_code, serviceLabel: s.instance_label }), 'r4c3-btn primary'));
        if (canWriteService(s)) {
          acts.append(btn('Edit Link', () => {
            const ef = trackDirty(document.createElement('form')); ef.className = 'r4u-form';
            const tInp = document.createElement('input'); tInp.value = cr.title; tInp.required = true;
            const uInp = document.createElement('input'); uInp.type = 'url'; uInp.value = cr.gdrive_url; uInp.required = true;
            const rInp = document.createElement('input'); rInp.value = cr.remarks || '';
            const sb = btn('Save Creative Link', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
            ef.append(fieldWrap('Creative Name', tInp), fieldWrap('Google Drive URL', uInp), fieldWrap('Remarks', rInp), sb);
            ef.addEventListener('submit', async e => {
              e.preventDefault(); sb.disabled = true;
              await r5Call('creative_edit', { creative_id: cr.id, title: tInp.value.trim(), gdrive_url: uInp.value.trim(), remarks: rInp.value.trim(), idempotency_key: newIdemKey('cre') });
              invalidateWorkspace(ws.customer_id); ef.dataset.r5Dirty = 'false'; closeTopModal(true); if (onDone) await onDone();
            });
            openModal('Edit Creative Link', ef, { level: 3 });
          }));
        }
        if (canApproveCreativeOrDesign(s)) {
          acts.append(
            btn('Approve', async () => { await r5Call('creative_approve', { creative_id: cr.id, approval_status: 'APPROVED', idempotency_key: newIdemKey('ca') }); invalidateWorkspace(ws.customer_id); if (onDone) await onDone(); }),
            btn('Changes Required', async () => { await r5Call('creative_approve', { creative_id: cr.id, approval_status: 'CHANGES_REQUIRED', idempotency_key: newIdemKey('cc') }); invalidateWorkspace(ws.customer_id); if (onDone) await onDone(); })
          );
        }
        line.append(acts);
        crBox.append(line);
      }
      if (canWriteService(s)) {
        const addCr = trackDirty(document.createElement('form')); addCr.className = 'r5-inline-form';
        const tInp = document.createElement('input'); tInp.placeholder = 'Creative Name'; tInp.required = true; tInp.maxLength = 120;
        const uInp = document.createElement('input'); uInp.type = 'url'; uInp.placeholder = 'https://drive.google.com/...'; uInp.required = true;
        const cType = makeSelect([['VIDEO', 'Video'], ['IMAGE', 'Image']], 'VIDEO');
        const remInp = document.createElement('input'); remInp.placeholder = 'Remarks (optional)'; remInp.maxLength = 200;
        const sb = btn('+ Add Link', () => {}, 'r4c3-btn'); sb.type = 'submit';
        addCr.append(tInp, uInp, cType, remInp, sb);
        addCr.addEventListener('submit', async e => {
          e.preventDefault(); sb.disabled = true;
          try {
            await r5Call('creative_save', { r4_service_id: s.id, title: tInp.value.trim(), gdrive_url: uInp.value.trim(), creative_type: cType.value, remarks: remInp.value.trim(), idempotency_key: newIdemKey('cr') });
            invalidateWorkspace(ws.customer_id); addCr.dataset.r5Dirty = 'false'; host.showMessage?.('Creative link added.'); if (onDone) await onDone();
          } catch (err) { host.showMessage?.(err?.message || 'Enter a valid HTTPS Google Drive link.'); sb.disabled = false; }
        });
        const addFold=el('details','','r530-creative-add'); addFold.append(el('summary','Add creative / video link'),addCr); crBox.append(addFold);
      }
      if ((s.creative_history || []).length) {
        const ch = document.createElement('details');
        ch.append(el('summary', `Creative History (${s.creative_history.length})`));
        for (const h of s.creative_history) ch.append(el('div', `${h.action} · ${h.actor_name} · ${fmtStamp(h.created_at)}`, 'r4c3-sub'));
        crBox.append(ch);
      }
      if(!sectionMode||['creative','quality'].includes(sectionMode))body.append(crBox);

      // 15. Major Project Workflow (Website exact 5 stages + Design Approval ONLY + View Design + Open Website + Timeline)
      if (s.category === 'MAJOR'&&(!sectionMode||['work','quality'].includes(sectionMode))) {
        const mw = s.major_work || {};
        const isWeb = /website/i.test(s.instance_label || '');
        const majBox = el('div', '', 'r5-major-box r4u-form');
        majBox.append(
          el('div', `Work Stage: ${textOrDash(mw.work_stage)}${isWeb ? ` · Design Approval: ${mw.design_approval || 'PENDING'}` : ''}`),
          el('small', `Starting Date: ${fmtDate(mw.starting_date)} · Delivery Deadline: ${fmtDate(mw.delivery_deadline)}`, 'r4c3-sub')
        );
        const linkRow = el('div', '', 'r4c3-actions');
        if (mw.design_preview_url) {
          const dv = el('a', 'View Website Design', 'r4c3-btn'); dv.href = mw.design_preview_url; dv.target = '_blank'; dv.rel = 'noopener noreferrer';
          linkRow.append(dv);
        }
        const activeUrl = mw.live_url || mw.staging_url;
        if (activeUrl) {
          const wb = el('a', 'Open Website', 'r4c3-btn primary'); wb.href = activeUrl; wb.target = '_blank'; wb.rel = 'noopener noreferrer';
          linkRow.append(wb);
        }
        if (linkRow.childElementCount) majBox.append(linkRow);

        if (canWriteService(s)) {
          const mf = trackDirty(document.createElement('form')); mf.className = 'r4u-form';
          const stageChoices=window.daProjectStages?.major(s.instance_label,mw.work_stage);
          const stageCtrl = stageChoices
            ? makeSelect([['','Choose stage'],...stageChoices.map(st=>[st,st])],mw.work_stage||'')
            : (() => { const i = document.createElement('input'); i.value = mw.work_stage || ''; i.placeholder = 'Project stage / milestone'; return i; })();
          const dUrl = document.createElement('input'); dUrl.type = 'url'; dUrl.value = mw.design_preview_url || ''; dUrl.placeholder = 'https://... design preview link';
          const stgUrl = document.createElement('input'); stgUrl.type = 'url'; stgUrl.placeholder = 'https://staging...';
          const liveUrl = document.createElement('input'); liveUrl.type = 'url'; liveUrl.placeholder = 'https://live...';
          const sDate = document.createElement('input'); sDate.type = 'date'; sDate.value = mw.starting_date || '';
          const dDate = document.createElement('input'); dDate.type = 'date'; dDate.value = mw.delivery_deadline || '';
          const sb = btn('Save Work Progress', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
          mf.append(
            fieldWrap('Work Progress Stage', stageCtrl),
            ...(isWeb ? [fieldWrap('Design Reference Link', dUrl)] : []),
            fieldWrap('Staging / Demo URL', stgUrl),
            fieldWrap('Live URL', liveUrl),
            fieldWrap('Starting Date', sDate),
            fieldWrap('Delivery Deadline', dDate),
            sb
          );
          mf.addEventListener('submit', async e => {
            e.preventDefault(); sb.disabled = true;
            try {
              await r5Call('major_work_save', {
                r4_service_id: s.id, work_stage: stageCtrl.value,
                ...(isWeb ? { design_preview_url: dUrl.value.trim() || null } : {}),
                staging_url: stgUrl.value.trim() || null, live_url: liveUrl.value.trim() || null,
                starting_date: sDate.value || null, delivery_deadline: dDate.value || null,
                idempotency_key: newIdemKey('maj')
              });
              invalidateWorkspace(ws.customer_id); mf.dataset.r5Dirty = 'false'; host.showMessage?.('Major progress saved.'); if (onDone) await onDone();
            } catch (err) { host.showMessage?.(err?.message || 'Unable to save progress.'); sb.disabled = false; }
          });
          majBox.append(mf);
        }
        if (isWeb && canApproveCreativeOrDesign(s)) {
          const approval = trackDirty(document.createElement('form')); approval.className = 'r4u-form';
          const choice = makeSelect(DESIGN_APPROVALS, mw.design_approval || 'PENDING');
          const save = btn('Save Design Approval', () => {}, 'r4c3-btn primary'); save.type = 'submit';
          approval.append(fieldWrap('Company Design Approval', choice), save);
          approval.addEventListener('submit', async e => {
            e.preventDefault(); save.disabled = true;
            try {
              await r5Call('major_work_save', {r4_service_id:s.id, design_approval:choice.value, idempotency_key:newIdemKey('design')});
              invalidateWorkspace(ws.customer_id); approval.dataset.r5Dirty='false'; host.showMessage?.('Design approval saved.'); if(onDone)await onDone();
            } catch(err){host.showMessage?.(err?.message||'Unable to save approval.');save.disabled=false;}
          });
          majBox.append(approval);
        }
        const links = s.website_links || [];
        if (links.length) {
          const hist = document.createElement('details');
          hist.append(el('summary', `Website Link History (${links.length})`));
          for (const lk of links) hist.append(el('div', `${lk.link_kind}: ${lk.url} (${lk.added_by} · ${fmtStamp(lk.created_at)})`, 'r4c3-sub'));
          majBox.append(hist);
        }
        body.append(majBox);
      }

      if ((!sectionMode||sectionMode==='work')&&(s.work_history || []).length) {
        const wh = document.createElement('details');
        wh.append(el('summary', `Work Progress History (${s.work_history.length})`));
        for (const h of s.work_history) wh.append(el('div', `${h.action.replaceAll('_', ' ')} · ${h.actor_name} (${h.actor_role}) · ${fmtStamp(h.occurred_at)} · ${textOrDash(h.reason)}`, 'r4c3-sub'));
        body.append(wh);
      }

      ext.append(body);
      const origCard = findOriginalGroupCard(s);
      if(sectionMode){
        ext.open=true;
        if(origCard&&!usedGroups.has(origCard)){workHost.append(origCard);origCard.append(ext);usedGroups.add(origCard);if(origCard.tagName==='DETAILS')origCard.open=true;}
        else workHost.append(ext);
      }else if (origCard&&!usedGroups.has(origCard)) {
        origCard.append(ext);usedGroups.add(origCard);
        if(origCard.tagName==='DETAILS')origCard.open=true;
      } else workHost.append(ext);
      workEntries.push({id:s.id,title:s.instance_label||s.short_code,sub:(s.assigned_dev?.name||'Unassigned')+' · '+statusLabel,tone:workspaceServiceTone(s),icon:workspaceServiceIcon(s),nodes:[origCard&&origCard.contains(ext)?origCard:ext]});
    }
    if(!sectionMode)mountWorkspaceDeck(workHost,workEntries,{focus:true});
    else for(const node of workHost.querySelectorAll(':scope > [data-sw-progress-type]'))node.remove();
    for(const group of legacyGroups){
      if(usedGroups.has(group))continue;
      const title=group.querySelector('summary,h3,h4')?.textContent||'';
      if(/Workspace/i.test(title))group.classList.add('wallet-ws-legacy-hidden');
    }
    for(const p of workHost.querySelectorAll(':scope > [data-sw-progress-type]'))p.classList.add('wallet-ws-legacy-hidden');
  }

  // Sections 16 — Restore & Extend Green Project Tracking + Purple Developer Notes / Golden RM Notes
  function mountR5TrackingAndNotes(trackingHost, project, ws, onDone, notesOnly=false) {
    if (!trackingHost || !ws) return;
    const r = roleInfo(host.getUser());
    const services = Array.isArray(ws.services) ? ws.services : [];
    const notes = Array.isArray(ws.notes) ? [...ws.notes].sort((a,b)=>String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||''))) : [];
    restoreWorkspaceDeck(trackingHost);
    for (const stale of trackingHost.querySelectorAll('.r5-track-ext')) stale.remove();

    // 16A. Compact Green Project Tracking Card (honest start date from real campaign/service state)
    const trackCard = el('section', '', 'r5-track-card r5-track-ext');
    const th = el('div', '', 'pv2-head');
    const tipBtn = btn('ⓘ', () => openModal('Campaign Running Formula', el('div', 'Running Days = Whole IST days elapsed since Campaign Starting Date (or Fresh Campaign Start Date). Weeks Completed = floor(Days / 7). Months Completed = floor(Days / 30). Historical start dates and cycles are never overwritten.', 'r4c3-note'), { level: 3 }), 'r5-tip-btn');
    tipBtn.title = 'View calculation rules';
    th.append(el('h3', 'Project Tracking'), tipBtn);
    trackCard.append(th);

    if (!services.length) {
      trackCard.append(el('small', 'No active services tracked yet.', 'r4c3-sub'));
    } else {
      for (const s of services) {
        const startIso = serviceStartDateTruth(s, project);
        const days = startIso ? (s.active_cycle?.running_days ?? calcDaysFrom(startIso)) : 0;
        const weeks = Math.floor(days / 7);
        const months = Math.floor(days / 30);
        const statusTag = s.state === 'CLOSED' ? 'CLOSED' : isServiceLiveTruth(s, project) ? 'LIVE' : 'NOT STARTED';
        const row = el('div', '', 'r5-track-row r530-tracking-service'); row.dataset.r530Tone=r530ServiceTone(s);
        if (s.category === 'PRIMARY') {
          const hd=el('div','','r530-row-head');
          hd.append(r530ServiceTitle(s.instance_label||s.short_code),badge(statusTag,statusTag==='LIVE'?'green':statusTag==='CLOSED'?'red':'grey'));
          row.append(hd,el('small','Campaign Starting Date: '+(startIso?fmtDate(startIso):'Not Set')),r530Metrics([['Days',days],['Weeks',weeks],['Months',months]],3));
        } else {
          const mw = s.major_work || {};
          row.append(
            r530ServiceTitle(s.instance_label||s.short_code,textOrDash(mw.work_stage||s.state)),
            el('span', `Starting Date: ${mw.starting_date ? fmtDate(mw.starting_date) : 'Not Set'} · Delivery Deadline: ${mw.delivery_deadline ? fmtDate(mw.delivery_deadline) : 'Not Set'}`)
          );
        }
        if ((s.cycle_history || []).length) {
          row.append(btn('Tracking History', () => {
            const hBox = el('div', '', 'r4u-form');
            for (const ch of s.cycle_history) {
              hBox.append(el('div', `#${ch.cycle_no} ${ch.cycle_mode} · ${fmtDate(ch.start_date)} → ${ch.end_date ? fmtDate(ch.end_date) : 'Active'} · ${ch.running_days} Days · Dev: ${ch.developer_name || '—'}`, 'r4c3-card'));
            }
            openModal(`Tracking History — ${s.instance_label}`, hBox, { level: 3 });
          }, 'r4c3-btn'));
        }
        trackCard.append(row);
      }
    }

    // 16B. Purple Project Notes & Coordination Outer Card -> Purple Developer Notes + Golden RM Notes
    const noteOuter = el('section', '', 'r5-notes-card r5-track-ext');

    const openAddNoteModal = (channelHint) => {
      const form = trackDirty(document.createElement('form')); form.className = 'r4u-form';
      const activeSvcs = services.filter(s => s.state !== 'CLOSED' && (r.isSuperEdit || r.isRM || s.assigned_dev?.assignee_id === host.getUser()?.id));
      const svcSel = makeSelect([...((r.isSuperEdit || r.isRM) && channelHint==='RM' ? [['', 'General — Customer']] : []), ...activeSvcs.map(s => [s.id, s.instance_label])], activeSvcs[0]?.id || '');
      const txtInp = document.createElement('textarea'); txtInp.rows = 3; txtInp.required = true; txtInp.maxLength = 3000; txtInp.placeholder = 'Write note…';
      const attachPicker = createProofInput(ws.customer_id, 'Optional Screenshot / File Attachment');
      const sb = btn('Save Note', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
      form.append(fieldWrap('Related Service', svcSel), fieldWrap('Note', txtInp), attachPicker.node, el('div', '', 'r4c3-actions'));
      form.lastChild.append(btn('Cancel', () => closeTopModal(false), 'r4c3-btn'), sb);
      form.addEventListener('submit', async e => {
        e.preventDefault(); sb.disabled = true;
        try {
          let att = {};
          if (attachPicker.hasFile()) {
            const up = await attachPicker.upload();
            if (up) att = { attachment_provider: up.proof_provider, attachment_ref: up.proof_ref };
          }
          await r5Call('note_add', {
            customer_id: ws.customer_id,
            r4_service_id: svcSel.value || null,
            note_channel: channelHint,
            note_text: txtInp.value.trim(),
            ...att,
            idempotency_key: newIdemKey('note')
          });
          invalidateWorkspace(ws.customer_id); form.dataset.r5Dirty = 'false'; closeTopModal(true);
          host.showMessage?.('Note saved and team notified.');
          if (onDone) await onDone();
        } catch (err) { host.showMessage?.(err?.message || 'Unable to save note.'); sb.disabled = false; }
      });
      openModal('Add Note', form, { level: 3 });
    };

    const devNotes = notes.filter(n => n.note_channel === 'DEVELOPER');
    const rmNotes = notes.filter(n => n.note_channel === 'RM' || n.note_channel === 'ADMIN');

    const renderNoteSummaryCard = (title, cls, list, channel) => {
      const latest = list[0];
      const box = el('div', '', `r5-note-box ${cls}`);
      const head=el('div','','wallet-ws-note-head');
      const icon=r530Icon(channel==='RM'?'user-round':'notebook-pen');
      icon.classList.add('wallet-ws-note-icon');
      head.append(icon,el('h4',title),el('span',list.length+' Note'+(list.length===1?'':'s'),'wallet-ws-note-count'));
      box.append(head);
      const content=el('div','','wallet-ws-note-content');
      if (latest) {
        content.append(
          el('strong', `${latest.author_name} · ${latest.service_label || 'General'}`),
          el('p', latest.note_text),
          el('small', fmtStamp(latest.updated_at || latest.created_at), 'r4c3-sub')
        );
      } else {
        content.classList.add('wallet-ws-note-empty');
        content.append(r530Icon('notebook-pen'),el('span', 'No notes yet.'));
      }
      box.append(content);
      const ctr = el('div', '', 'r4c3-actions wallet-ws-note-actions');
      const hasAssigned=services.some(s=>s.state!=='CLOSED'&&(r.isSuperEdit||s.assigned_dev?.assignee_id===host.getUser()?.id));
      const canAddThis = !r.isAudit && (channel==='RM'?(r.isSuperEdit||r.isRM)&&(!ws.serviceProjectId||services.some(s=>s.state!=='CLOSED')):(r.isSuperEdit||r.isDev)&&hasAssigned);
      if (canAddThis) ctr.append(r530Action(btn('Add Note', () => openAddNoteModal(channel), 'r4c3-btn primary'),'plus'));
      ctr.append(r530Action(btn(`History (${list.length})`, () => openAllNotesModal(ws, project, channel, onDone), 'r4c3-btn'),'history'));
      box.append(ctr,r530Action(btn(`All Notes History (${notes.length})`, () => openAllNotesModal(ws, project, 'ALL', onDone), 'r4c3-btn wallet-ws-all-notes'),'history'));
      return box;
    };

    const splitGrid = el('div', '', 'r4u-grid');
    splitGrid.append(
      renderNoteSummaryCard('Developer Notes', 'tone-purple', devNotes, 'DEVELOPER'),
      renderNoteSummaryCard('RM Notes', 'tone-gold', rmNotes, 'RM')
    );
    noteOuter.append(splitGrid);

    const origTrack = trackingHost.querySelector('[data-cp-group="tracking"]');
    const origNotes = trackingHost.querySelector('[data-cp-group="notes"]');
    const trackBody=origTrack?.querySelector('.d-groupbody')||origTrack;
    if(trackBody){
      const preservedLinks=[...trackBody.querySelectorAll('.sw-progress-row')].filter(row=>/Sheet/i.test(row.textContent||''));
      trackBody.replaceChildren(...preservedLinks,trackCard);
    }else trackingHost.append(trackCard);
    if(origNotes)origNotes.classList.add('wallet-ws-legacy-hidden');
    trackingHost.append(noteOuter);
    const [devBox,rmBox]=[...splitGrid.children];
    const noteSub=list=>list.length+' notes'+(list[0]?' · '+fmtDate(list[0].updated_at||list[0].created_at):'');
    if(!ws.serviceProjectId)mountWorkspaceDeck(trackingHost,[
      {id:'developer',title:'Developer Notes',sub:noteSub(devNotes),tone:'partialPromise',iconKey:'notebook-pen',nodes:[devBox]},
      {id:'rm',title:'RM Notes',sub:noteSub(rmNotes),tone:'gold',iconKey:'notebook-pen',nodes:[rmBox]},
      ...(!notesOnly?[{id:'tracking',title:'Project Tracking',sub:services.length+' services',tone:'slate',iconKey:'activity',nodes:[origTrack||trackCard]}]:[])
    ],{focus:true});
    if(!ws.serviceProjectId)noteOuter.classList.add('wallet-ws-legacy-hidden');
    if(notesOnly){trackCard.remove();origTrack?.remove();}
  }

  function openAllNotesModal(ws, project, initialFilter = 'ALL', onDone = null) {
    const notes = Array.isArray(ws.notes) ? ws.notes : [];
    const meId = host.getUser()?.id;
    const r = roleInfo(host.getUser());
    const box = el('div', '', 'r4u-form');
    box.append(el('small', `${textOrDash(project?.customer?.display_name)} · ${textOrDash(ws.project_code || project?.short_code)}`, 'r4c3-sub'));
    const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search notes…';
    let activeFilter = initialFilter === 'DEVELOPER' ? 'DEVELOPER' : initialFilter === 'RM' ? 'RM' : 'ALL';
    const filterBar = el('div', '', 'r4c3-actions');
    const fBtns = [['ALL', 'All'], ['DEVELOPER', 'Developer'], ['RM', 'RM']].map(([k, lbl]) => {
      const b = btn(lbl, () => { activeFilter = k; render(); }, activeFilter === k ? 'r4c3-btn primary' : 'r4c3-btn');
      b.dataset.fk = k;
      filterBar.append(b);
      return b;
    });
    const listEl = el('div', '', 'r5-notes-list');

    const render = () => {
      for (const b of fBtns) b.className = b.dataset.fk === activeFilter ? 'r4c3-btn primary' : 'r4c3-btn';
      const q = search.value.trim().toLowerCase();
      const filtered = notes.filter(n => {
        if (activeFilter === 'DEVELOPER' && n.note_channel !== 'DEVELOPER') return false;
        if (activeFilter === 'RM' && !['RM', 'ADMIN'].includes(n.note_channel)) return false;
        return !q || `${n.note_text} ${n.author_name} ${n.service_label || ''}`.toLowerCase().includes(q);
      });
      listEl.replaceChildren();
      if (!filtered.length) return listEl.append(el('div', 'No matching notes.', 'r4c3-empty'));

      let lastDay = '';
      for (const n of filtered) {
        const dayStr = new Date(n.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' });
        if (dayStr !== lastDay) {
          lastDay = dayStr;
          listEl.append(el('h4', dayStr, 'r5-group-lbl'));
        }
        const card = el('div', '', `r5-note-box ${n.note_channel === 'DEVELOPER' ? 'tone-purple' : 'tone-gold'}`);
        card.append(
          el('strong', `${n.author_name} · ${n.author_role}${n.service_label ? ' · ' + n.service_label : ' · General'}`),
          el('p', n.note_text),
          el('small', `${fmtStamp(n.updated_at || n.created_at)} · Version ${n.version}`, 'r4c3-sub')
        );
        const noteService=(ws.services||[]).find(s=>s.id===n.r4_service_id);
        const serviceOpen=!n.r4_service_id||noteService&&noteService.state!=='CLOSED';
        if (!r.isAudit && serviceOpen && (r.isSuperEdit || (n.author_id===meId&&((r.isRM&&n.note_channel==='RM')||(r.isDev&&n.note_channel==='DEVELOPER'&&noteService?.assigned_dev?.assignee_id===meId))))) {
          card.append(btn('Edit Note', async () => {
            const nxt = await r56Prompt('Edit note text:',n.note_text,{title:'Edit note',label:'Note',multiline:true,accept:'Save'});
            if (!nxt || !nxt.trim() || nxt.trim() === n.note_text) return;
            await r5Call('note_edit', { note_id: n.id, note_text: nxt.trim(), idempotency_key: newIdemKey('ne') });
            invalidateWorkspace(ws.customer_id); closeTopModal(true);
            host.showMessage?.('Note updated (previous version preserved).');
            if (onDone) await onDone();
          }, 'r4c3-btn'));
        }
        if (n.revisions?.length > 1) {
          const rev = document.createElement('details');
          rev.append(el('summary', `Edit History (${n.revisions.length})`));
          for (const rv of n.revisions) rev.append(el('div', `v${rv.version}: ${rv.note_text} (${rv.edited_by} · ${fmtStamp(rv.edited_at)})`, 'r4c3-sub'));
          card.append(rev);
        }
        listEl.append(card);
      }
    };
    search.addEventListener('input', render);
    render();
    box.append(filterBar, search, listEl);
    openModal('All Notes History', box, { level: 3 });
  }

  // Section 18 — Developer Panel Service Dashboard (only active assigned services, zero financials)
  function mountRoleServiceDashboard(slot, state) {
    if (!host || !slot) return Promise.resolve();
    const r = roleInfo(host.getUser());
    if (!r.isDev) return Promise.resolve();
    const wantCat = state?.view === 'major' ? 'MAJOR' : 'PRIMARY';
    slot.replaceChildren(el('div', 'Loading assigned services…', 'r4c3-sub'));

    return r5Call('developer_dashboard', {})
      .then(dash => {
        if (!slot.isConnected) return;
        const svcs = (dash?.services || []).filter(s => s.category === wantCat);
        const notices = dash?.closed_notices || [];
        const wrap = el('section', '', 'r4c3-section');
        wrap.append(el('h3', `My Assigned ${wantCat === 'MAJOR' ? 'Major' : 'Primary'} Services (${svcs.length})`));
        for (const n of notices.slice(0, 3)) {
          wrap.append(el('div', `${n.title}: ${n.body}`, 'r5-closed-banner'));
        }
        if (!svcs.length) {
          wrap.append(el('div', 'No services are currently assigned to you in this category.', 'r4c3-empty'));
        } else {
          const grid = el('div', '', 'r4c3-grid-2');
          for (const s of svcs) {
            const card = el('article', '', 'r4c3-svc');
            card.append(
              idPair(s.customer_name, s.business_name),
              el('div', `${s.project_code || ''} · ${s.instance_label}`, 'r4c3-svc-title'),
              el('small', `RM: ${textOrDash(s.rm_name)} · Stage: ${textOrDash(s.work_stage)} · Days: ${s.running_days}`, 'r4c3-sub')
            );
            const flags = el('div', '', 'r4c3-actions');
            flags.append(
              svcStateBadge(s),
              badge(`Advance: ${s.advance_verified ? 'YES' : 'NO'}`, s.advance_verified ? 'green' : 'orange'),
              badge(`Live Gate: ${s.original_live ? 'ALREADY LIVE' : s.full_first_paid === true ? 'OPEN' : 'LOCKED'}`, s.original_live || s.full_first_paid === true ? 'green' : 'red')
            );
            card.append(flags);
            if (s.project_id && host.openServiceProject && (s.id||s.r4_service_id)) {
              card.append(btn('Open Service Workspace', () => host.openServiceProject(s.id||s.r4_service_id), 'r4c3-btn primary'));
            }
            grid.append(card);
          }
          wrap.append(grid);
        }
        slot.replaceChildren(wrap);
      })
      .catch(err => {
        if (!slot.isConnected) return;
        slot.replaceChildren(
          el('div', err?.message || 'Unable to load assigned services.', 'r4c3-note err'),
          btn('Retry', () => mountRoleServiceDashboard(slot, state), 'r4c3-btn primary')
        );
      });
  }

  // Section 17 — RM Customer & Service Tracking Dashboard
  function mountRmDashboard(slot) {
    if (!host || !slot) return Promise.resolve();
    slot.replaceChildren(el('div', 'Loading assigned customers…', 'r4c3-sub'));
    return r5Call('rm_dashboard', {})
      .then(list => {
        if (!slot.isConnected) return;
        if (!Array.isArray(list) || !list.length) {
          slot.replaceChildren(el('div', 'No customers are currently assigned to your RM profile.', 'r4c3-empty'));
          return;
        }
        const wrap = el('section', '', 'r4c3-section');
        wrap.append(el('h3', `My Assigned Customers (${list.length})`));
        const grid = el('div', '', 'r4c3-grid-2');
        for (const c of list) {
          const card = el('article', '', 'r4c3-svc');
          card.append(idPair(c.display_name, c.business_name));
          for (const s of c.services || []) {
            card.append(el('small', `${s.instance_label} · Dev: ${textOrDash(s.developer_name)} · ${s.state === 'CLOSED' ? 'Permanently Closed' : s.original_live ? `${s.running_days} Days` : textOrDash(s.work_stage || s.state)}`, 'r4c3-sub'));
          }
          if (c.project_id && host.openProjectById) {
            card.append(btn('Open Customer Workspace', () => host.openProjectById(c.project_id), 'r4c3-btn primary'));
          }
          grid.append(card);
        }
        wrap.append(grid);
        slot.replaceChildren(wrap);
      })
      .catch(err => {
        if (!slot.isConnected) return;
        slot.replaceChildren(
          el('div', err?.message || 'Unable to load RM customer tracking.', 'r4c3-note err'),
          btn('Retry', () => mountRmDashboard(slot), 'r4c3-btn primary')
        );
      });
  }

  let r5MountSeq = 0;

  // Complete R5.1 Customer Workspace Orchestrator inside drawDetail
  function mountR5CustomerWorkspace({ root, p, registry, servicesHost, teamHost, workHost, trackingHost, paymentHost, overviewHost, earlyWorkspace = null, detailScope=null, serviceProject=null, sectionMode=null, refreshProject }) {
    if (!host || !p?.customer?.id) return;
    const r = roleInfo(host.getUser());
    if (!r.isAdmin && !r.isRM && !r.isDev) return;

    const mountToken = ++r5MountSeq;
    const coreBody = root?.closest?.('#coreBody') || root;
    const assignTarget = teamHost?.querySelector?.('.r5-assignments-host') || teamHost;
    const ledgerEl = root?.querySelector?.('#paymentLedger') || paymentHost?.querySelector?.('#paymentLedger');
    let paymentArea = ledgerEl?.querySelector?.('.pv2-body') || paymentHost?.querySelector?.('.pv2-body') || paymentHost;
    if (coreBody?.dataset) coreBody.dataset.r5Busy = 'true';
    if(r.isDev&&paymentArea)paymentArea.replaceChildren(el('p','Loading assigned service payments…','r4c3-sub'));

    const isStale = () => mountToken !== r5MountSeq || !overviewHost?.isConnected;

    const showPanelError = (target, label, err, retryFn) => {
      if (!target || !target.isConnected || isStale()) return;
      target.replaceChildren(
        el('div', `${label}: ${err?.message || 'Unable to load section.'}`, 'r4c3-note err'),
        btn('Retry', () => retryFn(), 'r4c3-btn primary')
      );
    };

    const loadAll = (force = false) => readWorkspace(p.customer.id, force, earlyWorkspace).then(async ws => {
      if (!ws || isStale()) return;
      const safeMount = async (target, label, fn) => {
        if (!target || !target.isConnected || isStale()) return;
        try { await fn(); }
        catch (panelErr) { showPanelError(target, label, panelErr, () => loadAll(true)); }
      };
      if(!detailScope&&!serviceProject)safeMount(overviewHost, 'Overview', () => mountR5Overview(overviewHost, p, ws, refreshProject));
      const scoped=serviceProject?{...ws,serviceProjectId:serviceProject.id,services:(ws.services||[]).filter(s=>s.id===serviceProject.id),notes:(ws.notes||[]).filter(n=>n.r4_service_id===serviceProject.id||!n.r4_service_id)}:ws;
      if(serviceProject&&!scoped.services.length)throw Error('Selected service is no longer accessible.');
      if (ledgerEl && paymentHost?.isConnected && ledgerEl.parentElement !== paymentHost) {
        paymentHost.replaceChildren(ledgerEl);
      }
      paymentArea = ledgerEl?.querySelector?.('.pv2-body') || paymentHost?.querySelector?.('.pv2-body') || paymentHost;
      await safeMount(paymentArea, 'Payments', () => {
        if (r.isAdmin || r.isRM) return mountUnifiedPayments(paymentArea, p, refreshProject, ws);
        if (r.isDev) return mountDeveloperPaymentHistory(paymentArea,p,()=>!isStale());
      });
      safeMount(servicesHost, 'Services', () => {
        if (registry?.catalog) mountR5Services(servicesHost, p, registry.catalog, ws, refreshProject);
      });
      if(detailScope!=='customer'){
        await safeMount(assignTarget, 'Assignments', () => mountUnifiedAssignments(assignTarget, p, registry?.assignees || [], refreshProject, ws,serviceProject?.id));
        safeMount(workHost, 'Work progress', () => mountR5WorkProgress(workHost, p, scoped, refreshProject,sectionMode));
      }
      safeMount(trackingHost, 'Tracking & notes', () => mountR5TrackingAndNotes(trackingHost, p, scoped, refreshProject,detailScope==='customer'));
    }).catch(err => {
      if (isStale()) return;
      if (overviewHost?.isConnected && err?.message && !String(err.message).includes('Access denied')) {
        overviewHost.prepend(el('div', `Workspace refresh note: ${err.message}`, 'r4c3-note warn'));
      }
      showPanelError(assignTarget, 'Assignments', err, () => loadAll(true));
      if (r.isAdmin || r.isRM || r.isDev) showPanelError(paymentArea, 'Payments', err, () => loadAll(true));
      showPanelError(workHost, 'Work progress', err, () => loadAll(true));
    }).finally(() => {
      if (mountToken === r5MountSeq && overviewHost?.isConnected && coreBody?.contains(overviewHost)) coreBody.dataset.r5Busy = 'false';
    });

    return loadAll(false);
  }

  window.daR4Panel = Object.freeze({
    configure,
    clearCustomerCache,
    renderInlineSection,
    mountCustomerSection,
    mountDeveloperEligibility,
    mountRoleServiceDashboard,
    mountRmDashboard,
    mountWorkspaceDeck,
    syncWalletGroups,
    mountUnifiedPayments,
    mountUnifiedAssignments,
    mountR5Overview,
    mountR5Services,
    mountR5WorkProgress,
    mountR5TrackingAndNotes,
    mountR5CustomerWorkspace,
    prepareCustomerWorkspace,
    readAssignmentSummary,
    renderNotificationBell,
    openUnifiedPaymentEntry,
    openFilteredHistoryModal,
    openGDrivePlayerModal,
    bindTabScroll,
    openUnifiedAddPayment,
    openUnifiedCorrections,
    openAccountsModal,
    handleBack,
    optionBadge,
    animateOptionSelection,
    handlePopstate,
    confirmLeaveDirty,hasDirtyPage
  });
})();
