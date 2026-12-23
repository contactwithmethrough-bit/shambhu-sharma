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

  function openModal(title, contentNode) {
    let dlg = document.getElementById('r4c3Dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'r4c3Dialog';
      dlg.className = 'r4c3-dialog';
      const head = el('div', '', 'r4c3-dialog-head');
      const h = el('h3', '', '');
      h.id = 'r4c3DialogTitle';
      const close = btn('✕', () => dlg.close(), 'r4c3-btn');
      close.setAttribute('aria-label', 'Close');
      head.append(h, close);
      const body = el('div', '', 'r4c3-dialog-body');
      body.id = 'r4c3DialogBody';
      dlg.append(head, body);
      document.body.append(dlg);
    }
    document.getElementById('r4c3DialogTitle').textContent = title;
    document.getElementById('r4c3DialogBody').replaceChildren(contentNode);
    if (!dlg.open) dlg.showModal();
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
    return { roles, isAdmin, isRM, isDev, isAudit: user?.auditMode === true };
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
      ? [['overview', 'Overview'], ['billing', 'Customer Billing'], ['overdue', 'Outstanding'], ['renewals', 'Renewals'], ['promises', 'Promises'], ['history', 'Payment History']]
      : r.isRM
        ? [['overdue', 'Assigned Overdue'], ['renewals', 'Renewals'], ['promises', 'Promises']]
        : [['dev_services', 'Assigned Services']];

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

    if (tabs.length > 1) {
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
    add('Total Outstanding', fmtINR(cb.total_outstanding), 'Current balance due', 'violet', 'overdue');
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

    body.append(buildTable(['Customer', 'Business', 'Billed', 'Verified Rcvd', 'Allocated', 'Outstanding', 'Overdue', 'Services', 'Status', 'Action'], rows.map(row => [
      { label: 'Customer', val: row.display_name, span: true },
      { label: 'Business', val: row.business_name },
      { label: 'Billed', val: fmtINR(row.billed), cls: 'num' },
      { label: 'Verified Rcvd', val: fmtINR(row.verified_received), cls: 'num' },
      { label: 'Allocated', val: fmtINR(row.allocated), cls: 'num' },
      { label: 'Outstanding', val: fmtINR(row.outstanding), cls: 'num' },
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
        badge(`Early-Live Approved: ${s.first_live_approved ? 'YES' : 'NO'}`, s.first_live_approved ? 'green' : 'grey'),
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
            badge(`Early-Live Approved: ${s.first_live_approved ? 'YES' : 'NO'}`, s.first_live_approved ? 'green' : 'grey'),
            badge(`Held: ${s.held ? 'YES' : 'NO'}`, s.held ? 'violet' : 'grey')
          );
          card.append(flags);
          if (!r.isAudit && (!s.original_live && (s.full_first_paid || s.first_live_approved))) {
            const actRow = el('div', '', 'r4c3-actions');
            actRow.append(btn('Mark Live', async () => {
              if (!window.confirm(`Mark ${s.short_code} as Live?`)) return;
              try {
                await payCall('service_mark_live', { r4_service_id: s.r4_service_id || s.id, idempotency_key: newIdemKey('live') });
                host.showMessage?.('Service marked Live.');
                mountDeveloperEligibility(slot);
              } catch (e) { host.showMessage?.(e?.message || 'Unable to mark Live.'); }
            }, 'r4c3-btn primary'));
            card.append(actRow);
          } else if (!r.isAudit && s.held && s.resume_authorized) {
            const actRow = el('div', '', 'r4c3-actions');
            actRow.append(btn('Resume Live', async () => {
              if (!window.confirm(`Resume ${s.short_code} as Live?`)) return;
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
  // Unified R4C.4 / R4C.5 Operational Engine (In-Place Inside Existing Screens)
  // ---------------------------------------------------------------------------
  function newIdemKey(prefix = 'r4') {
    const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    return `${prefix}-${rand}`.slice(0, 120);
  }

  function fieldWrap(label, control) {
    const l = el('label', label, 'r4u-field');
    l.append(control);
    return l;
  }

  function verLabel(v) {
    return v === 'VERIFIED' ? 'Verified Payment' : v === 'PENDING' ? 'Pending Verification' : v === 'VOID' ? 'Cancelled Entry' : textOrDash(v);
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

  // Shared single Add Payment + Multi-Service Allocation modal (used by customer & service cards)
  async function openUnifiedAddPayment(customerId, ledger, preselectServiceId, onDone) {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin || r.isAudit) {
      host.showMessage?.('Only Admin or Super Admin may record payments.');
      return;
    }
    let accounts = [];
    try {
      const res = await payCall('accounts_list', {});
      accounts = Array.isArray(res) ? res : (res?.rows || []);
    } catch { accounts = []; }

    const activeAccounts = accounts.filter(a => a.active !== false);
    const services = Array.isArray(ledger?.services) ? ledger.services : [];

    const form = document.createElement('form');
    form.className = 'r4u-form';

    const grid = el('div', '', 'r4u-form-grid');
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
    ], 'UNCONFIRMED');

    const accOpts = activeAccounts.length
      ? activeAccounts.map(a => [a.id, `${a.label} (${a.account_type})`])
      : [['', 'Manual destination (no account saved yet)']];
    const accSel = makeSelect(accOpts, accOpts[0][0]);

    const destInp = document.createElement('input');
    destInp.placeholder = 'Receiving destination (if no account selected)';
    destInp.maxLength = 120;

    const refInp = document.createElement('input');
    refInp.placeholder = 'UTR / Transaction reference';
    refInp.maxLength = 200;

    const taxInp = document.createElement('input');
    taxInp.type = 'number'; taxInp.min = '0'; taxInp.step = '0.01'; taxInp.placeholder = 'Optional taxable amount';

    const gstAmtInp = document.createElement('input');
    gstAmtInp.type = 'number'; gstAmtInp.min = '0'; gstAmtInp.step = '0.01'; gstAmtInp.placeholder = 'Optional GST amount';

    grid.append(
      fieldWrap('Amount received (₹)', amountInp),
      fieldWrap('Payment date', dateInp),
      fieldWrap('Payment mode', modeSel),
      fieldWrap('GST treatment', gstSel),
      fieldWrap('Receiving account', accSel),
      fieldWrap('Transaction ID / UTR', refInp),
      fieldWrap('Taxable amount (optional)', taxInp),
      fieldWrap('GST amount (optional)', gstAmtInp)
    );

    const proofProvSel = makeSelect([
      ['', 'No proof attached'],
      ['SUPABASE_STORAGE', 'Private Storage Key'],
      ['DRIVE_LINK', 'Google Drive Link (HTTPS)'],
      ['EXTERNAL_HTTPS', 'External Proof Link (HTTPS)']
    ], '');
    const proofRefInp = document.createElement('input');
    proofRefInp.placeholder = 'Private object key or https:// link';
    proofRefInp.maxLength = 500;
    const proofNote = el('div', 'Private proof only — never publicly exposed. Storage keys must not start with "/" or contain "..".', 'r4u-proof-note');

    const remarksInp = document.createElement('textarea');
    remarksInp.rows = 2; remarksInp.maxLength = 500; remarksInp.placeholder = 'Optional remarks…';

    const errBox = el('div', '', 'r4u-err');
    const submitBtn = btn('Save for Verification', () => {}, 'r4c3-btn primary');
    submitBtn.type = 'submit';

    form.append(
      grid,
      ...(activeAccounts.length ? [] : [fieldWrap('Receiving destination', destInp)]),
      fieldWrap('Payment proof provider', proofProvSel),
      fieldWrap('Payment proof reference', proofRefInp),
      proofNote,
      fieldWrap('Remarks', remarksInp),
      el('div', 'Saved as Pending Verification. Verify after checking the bank statement before allocating across services.', 'r4c3-note'),
      errBox,
      submitBtn
    );

    if (preselectServiceId && services.some(s => s.id === preselectServiceId)) {
      const target = services.find(s => s.id === preselectServiceId);
      const rem = Number(target.first_balance?.remaining || 0);
      if (rem > 0) amountInp.value = String(rem);
    }

    const idemKey = newIdemKey('rcpt');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errBox.textContent = '';
      const amt = Number(amountInp.value);
      if (!Number.isFinite(amt) || amt <= 0) { errBox.textContent = 'Enter a valid positive amount.'; return; }
      const prov = proofProvSel.value;
      const pref = proofRefInp.value.trim();
      if (prov && !pref) { errBox.textContent = 'Enter the payment proof reference.'; return; }
      if (!prov && pref) { errBox.textContent = 'Select a proof provider.'; return; }

      const payload = {
        customer_id: customerId,
        amount: amt,
        received_date: dateInp.value,
        payment_method: modeSel.value,
        gst_type: gstSel.value,
        transaction_ref: refInp.value.trim() || null,
        notes: remarksInp.value.trim() || null,
        idempotency_key: idemKey
      };
      if (accSel.value) payload.receiving_account_id = accSel.value;
      else payload.destination = destInp.value.trim() || 'Manual entry';
      if (taxInp.value !== '' || gstAmtInp.value !== '') {
        payload.taxable_amount = Number(taxInp.value || 0);
        payload.gst_amount = Number(gstAmtInp.value || 0);
      }
      if (prov && pref) {
        payload.proof_provider = prov;
        payload.proof_ref = pref;
      }

      submitBtn.disabled = true;
      try {
        await payCall('receipt_record', payload);
        document.getElementById('r4c3Dialog')?.close();
        host.showMessage?.('Payment recorded as Pending Verification.');
        if (onDone) await onDone();
      } catch (err) {
        errBox.textContent = err?.message || 'Unable to save payment.';
        submitBtn.disabled = false;
      }
    });

    openModal('Add Payment', form);
  }

  // Allocate one verified receipt across one or multiple same-customer services
  function openAllocateModal(receiptSnap, ledger, onDone) {
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin || r.isAudit) return;
    const c = receiptSnap?.canonical || {};
    const avail = Number(receiptSnap?.balance?.remaining || 0);
    const services = Array.isArray(ledger?.services) ? ledger.services : [];

    const form = document.createElement('form');
    form.className = 'r4u-form';
    form.append(el('div', `Receipt amount: ${fmtINR(c.canonical_amount)} · Available to allocate: ${fmtINR(avail)}`, 'r4c3-note'));

    const allocBox = el('div', '', 'r4u-alloc-box');
    const rows = [];
    for (const s of services) {
      const rem = Number(s.first_balance?.remaining || 0);
      const pid = s.first_balance?.period_id || s.first_period_id || null;
      if (!pid || rem <= 0) continue;
      const row = el('div', '', 'r4u-alloc-row');
      row.append(el('span', `${s.short_code} · ${s.instance_label} (Remaining: ${fmtINR(rem)})`));
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0'; inp.step = '0.01'; inp.max = String(Math.min(rem, avail)); inp.value = '0';
      row.append(inp);
      allocBox.append(row);
      rows.push({ serviceId: s.id, periodId: pid, input: inp, rem });
    }
    if (!rows.length) {
      form.append(el('div', 'No open service billing periods available for allocation.', 'r4c3-empty'));
      return openModal('Allocate Verified Payment', form);
    }

    const sumEl = el('small', '', 'r4c3-sub');
    const errEl = el('div', '', 'r4u-err');
    const reasonInp = document.createElement('input');
    reasonInp.placeholder = 'Reason for allocation (required)'; reasonInp.required = true; reasonInp.maxLength = 500;
    const recalc = () => {
      const total = rows.reduce((s, x) => s + Number(x.input.value || 0), 0);
      sumEl.textContent = `Total allocating: ${fmtINR(total)} · Remaining credit: ${fmtINR(Math.max(0, avail - total))}`;
      errEl.textContent = total > avail ? 'Allocation exceeds available verified receipt balance.' : '';
    };
    rows.forEach(x => x.input.addEventListener('input', recalc));
    recalc();

    const submitBtn = btn('Confirm Allocation', () => {}, 'r4c3-btn primary');
    submitBtn.type = 'submit';
    const idemKey = newIdemKey('alloc');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errEl.textContent = '';
      const allocations = rows
        .map(x => ({ r4_service_id: x.serviceId, r4_period_id: x.periodId, amount: Number(x.input.value || 0) }))
        .filter(a => a.amount > 0);
      if (!allocations.length) { errEl.textContent = 'Enter at least one allocation amount.'; return; }
      const tot = allocations.reduce((s, a) => s + a.amount, 0);
      if (tot > avail) { errEl.textContent = 'Cannot over-allocate receipt balance.'; return; }
      if (!reasonInp.value.trim()) { errEl.textContent = 'Enter a reason.'; return; }
      submitBtn.disabled = true;
      try {
        await payCall('payment_allocate', {
          canonical_receipt_id: c.id,
          allocations,
          reason: reasonInp.value.trim(),
          idempotency_key: idemKey
        });
        document.getElementById('r4c3Dialog')?.close();
        host.showMessage?.('Payment allocated across selected services.');
        if (onDone) await onDone();
      } catch (err) {
        errEl.textContent = err?.message || 'Unable to allocate payment.';
        submitBtn.disabled = false;
      }
    });

    allocBox.append(sumEl);
    form.append(allocBox, fieldWrap('Reason', reasonInp), errEl, submitBtn);
    openModal('Allocate Verified Payment', form);
  }

  // Cancel / reject receipt via supported VOID_RECEIPT correction flow
  function openVoidReceiptModal(receiptId, onDone) {
    const form = document.createElement('form');
    form.className = 'r4u-form';
    const reasonInp = document.createElement('textarea');
    reasonInp.rows = 3; reasonInp.required = true; reasonInp.maxLength = 500;
    reasonInp.placeholder = 'Reason for cancelling this payment entry…';
    const errEl = el('div', '', 'r4u-err');
    const submitBtn = btn('Submit Cancellation Request', () => {}, 'r4c3-btn primary');
    submitBtn.type = 'submit';
    form.append(
      el('div', 'Creates an audited cancellation request (no record is deleted).', 'r4c3-note warn'),
      fieldWrap('Reason', reasonInp),
      errEl,
      submitBtn
    );
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!reasonInp.value.trim()) { errEl.textContent = 'Reason is required.'; return; }
      submitBtn.disabled = true;
      try {
        await payCall('correction_request', {
          canonical_receipt_id: receiptId,
          operation: 'VOID_RECEIPT',
          reason: reasonInp.value.trim(),
          idempotency_key: newIdemKey('void')
        });
        document.getElementById('r4c3Dialog')?.close();
        host.showMessage?.('Cancellation request submitted for confirmation.');
        if (onDone) await onDone();
      } catch (err) {
        errEl.textContent = err?.message || 'Unable to submit cancellation request.';
        submitBtn.disabled = false;
      }
    });
    openModal('Cancel Payment Entry', form);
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
              if (!window.confirm('Confirm applying this audited correction?')) return;
              try {
                await payCall('correction_confirm', { correction_id: c.id, confirmed: true, idempotency_key: newIdemKey('cconf') });
                document.getElementById('r4c3Dialog')?.close();
                host.showMessage?.('Correction confirmed and applied.');
                if (onDone) await onDone();
              } catch (e) { host.showMessage?.(e?.message || 'Unable to confirm correction.'); }
            }, 'r4c3-btn primary'),
            btn('Reject', async () => {
              const why = window.prompt('Rejection reason:');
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

  // Three-dot menu lifecycle operations (promises, fee revision, hold/resume, early-start, installments, history)
  function openServiceLifecycleMenu(s, r, onDone) {
    const box = el('div', '', 'r4u-form');
    box.append(btn('Service Details & History', () => openServiceDetailModal(s.id, r)));
    if ((r.isAdmin || r.isRM) && !r.isAudit && s.first_balance?.period_id) {
      box.append(btn('Set Payment Promise Date', () => {
        const form = document.createElement('form'); form.className = 'r4u-form';
        const dInp = document.createElement('input'); dInp.type = 'date'; dInp.value = istToday(); dInp.required = true;
        const kSel = makeSelect([['FIRST_BALANCE', 'First balance'], ['RENEWAL', 'Renewal'], ['INSTALLMENT', 'Installment']], 'FIRST_BALANCE');
        const whyInp = document.createElement('input'); whyInp.placeholder = 'Reason'; whyInp.required = true;
        const errEl = el('div', '', 'r4u-err');
        const sb = btn('Save Promise', () => {}, 'r4c3-btn primary'); sb.type = 'submit';
        form.append(el('div', 'Changing a promise date does not alter the original billing due date.', 'r4c3-note'), fieldWrap('Promised date', dInp), fieldWrap('Type', kSel), fieldWrap('Reason', whyInp), errEl, sb);
        form.addEventListener('submit', async e => {
          e.preventDefault(); sb.disabled = true;
          try {
            await payCall('service_promise_set', { r4_service_id: s.id, r4_period_id: s.first_balance.period_id, promise_date: dInp.value, promise_kind: kSel.value, reason: whyInp.value.trim(), idempotency_key: newIdemKey('prm') });
            document.getElementById('r4c3Dialog')?.close(); host.showMessage?.('Promise date saved.'); if (onDone) await onDone();
          } catch (err) { errEl.textContent = err?.message || 'Unable to save promise.'; sb.disabled = false; }
        });
        openModal(`Promise Date — ${s.short_code}`, form);
      }));
    }
    if (r.isAdmin && !r.isAudit) {
      if (!s.original_live) {
        box.append(btn(s.first_live_approved ? 'Revoke Early-Start Exception' : 'Approve Early-Start Exception', async () => {
          const why = window.prompt('Reason:');
          if (!why || !why.trim()) return;
          try {
            await payCall(s.first_live_approved ? 'service_first_live_revoke' : 'service_first_live_approve', { r4_service_id: s.id, version: s.version || 1, reason: why.trim(), idempotency_key: newIdemKey('liveex') });
            document.getElementById('r4c3Dialog')?.close(); host.showMessage?.('Early-start setting updated.'); if (onDone) await onDone();
          } catch (err) { host.showMessage?.(err?.message || 'Unable to update exception.'); }
        }));
      }
      box.append(btn(s.held ? 'Authorize Service Resume' : 'Hold Service', async () => {
        const why = window.prompt(s.held ? 'Reason to authorize resume:' : 'Confirm ads are paused and enter hold reason:');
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

  // Upgrade existing Payments tab in place when R4 service-wise records exist
  function mountUnifiedPayments(area, project) {
    if (!host || !area || !project?.customer?.id) return;
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin && !r.isRM) return;

    const slot = el('div', '', 'r4u-unified-slot');
    area.append(slot);

    const refresh = () => payCall('customer_ledger', { customer_id: project.customer.id })
      .then(ledger => {
        if (!slot.isConnected) return;
        const services = Array.isArray(ledger?.services) ? ledger.services : [];
        const receipts = Array.isArray(ledger?.receipts) ? ledger.receipts : [];
        if (!services.length && !receipts.length) {
          slot.replaceChildren(el('p', 'Service-wise billing upgrade is pending setup. Existing payment cards and history above remain active.', 'muted'));
          return;
        }
        slot.replaceChildren();
        const grid = el('div', '', 'r4u-grid');
        for (const s of services) {
          const fb = s.first_balance || {};
          const fee = Number(fb.fee || s.agreed_amount || 0);
          const paid = Number(fb.received || 0);
          const rem = Number(fb.remaining || 0);
          const status = s.held ? 'On hold' : fee > 0 && rem === 0 ? 'Paid' : paid > 0 ? 'Part paid' : 'Awaiting payment';

          const card = el('section', '', 'dp-group sw-current-payment');
          card.dataset.swScope = s.category || 'PRIMARY';
          const hd = el('div', '', 'pv2-head');
          hd.append(el('h3', `${s.instance_label || s.short_code}`), badge(status, status === 'Paid' ? 'green' : status === 'Part paid' || status === 'On hold' ? 'orange' : 'sky'));
          card.append(hd);

          const kg = el('div', '', 'dp-grid pv2-grid');
          const mk = (l, v, tone = '') => { const c = el('div', '', 'dp-kpi ' + tone); c.append(el('span', l, 'dp-label'), el('strong', v)); kg.append(c); };
          mk(s.billing_type === 'ONE_TIME' ? 'Project fee' : 'Monthly fee', fmtINR(fee));
          mk('Verified received', fmtINR(paid), 'dp-paid');
          mk('Remaining balance', fmtINR(rem), rem ? 'dp-due' : '');
          card.append(kg);

          const dates = el('div', '', 'sw-pay-dates');
          const dt = (l, v) => { const d = el('div'); d.append(el('small', l), el('strong', v)); dates.append(d); };
          dt('Campaign start', fmtDate(s.original_live));
          dt('Next payment', s.held ? 'On hold' : fmtDate(s.next_due_date));
          card.append(dates);

          const acts = el('div', '', 'pv2-controls sw-payment-actions');
          if (r.isAdmin && !r.isAudit) acts.append(btn('+ Add payment', () => openUnifiedAddPayment(project.customer.id, ledger, s.id, refresh), 'sw-primary'));
          acts.append(btn('History', () => openServiceDetailModal(s.id, r)));
          acts.append(btn('⋮', () => openServiceLifecycleMenu(s, r, refresh)));
          card.append(acts);
          grid.append(card);
        }
        slot.append(grid);

        // Integrated Recent Payments & Verification
        if (r.isAdmin && receipts.length) {
          const rec = el('section', '', 'dp-group');
          rec.append(el('h3', 'Recent Payments'));
          for (const rx of receipts) {
            const c = rx.canonical || {}, b = rx.balance || {};
            const row = el('div', '', 'pv2-receipt');
            const left = el('div');
            left.append(
              el('strong', `${fmtINR(c.canonical_amount)} · ${fmtDate(c.received_date)}`),
              el('small', `Allocated: ${fmtINR(b.allocated)} · Awaiting Allocation: ${fmtINR(b.remaining)}`, 'dp-label')
            );
            row.append(left, badge(verLabel(c.verification_state), c.verification_state === 'VERIFIED' ? 'green' : c.verification_state === 'PENDING' ? 'orange' : 'red'));
            const ctr = el('div', '', 'pv2-controls');
            if (!r.isAudit && c.verification_state === 'PENDING') {
              ctr.append(
                btn('Verify', async () => {
                  if (!window.confirm('Confirm bank payment check before verifying?')) return;
                  try {
                    await payCall('receipt_verify', { canonical_receipt_id: c.id, confirmed: true, idempotency_key: newIdemKey('ver') });
                    host.showMessage?.('Payment verified.');
                    await refresh();
                  } catch (e) { host.showMessage?.(e?.message || 'Unable to verify payment.'); }
                }, 'sw-primary'),
                btn('Cancel', () => openVoidReceiptModal(c.id, refresh))
              );
            }
            if (!r.isAudit && c.verification_state === 'VERIFIED' && Number(b.remaining || 0) > 0) {
              ctr.append(btn('Allocate', () => openAllocateModal(rx, ledger, refresh), 'sw-primary'));
            }
            ctr.append(btn('Details', () => openReceiptDetail(c.id)));
            row.append(ctr);
            rec.append(row);
          }
          slot.append(rec);
        }

        if (r.isAdmin) {
          const bar = el('div', '', 'r4c3-actions');
          if (!r.isAudit) bar.append(btn('+ Add Payment (Multi-Service)', () => openUnifiedAddPayment(project.customer.id, ledger, null, refresh), 'r4c3-btn primary'));
          bar.append(btn('Payment corrections', () => openUnifiedCorrections(project.customer.id, refresh), 'r4c3-btn'));
          bar.append(btn('Receiving accounts', openAccountsModal, 'r4c3-btn'));
          slot.append(bar);
        }
      })
      .catch(() => {
        if (!slot.isConnected) return;
        slot.replaceChildren(el('p', 'Service-wise billing upgrade is pending setup. Existing payment cards and history above remain active.', 'muted'));
      });
    return refresh();
  }

  // Service-wise developer assignment mounted inside existing Manage Project Assignments
  function mountUnifiedAssignments(container, project, assignees = []) {
    if (!host || !container || !project?.customer?.id) return;
    const user = host.getUser();
    const r = roleInfo(user);
    if (!r.isAdmin || r.isAudit) return;

    const slot = el('div', '', 'r4u-assign-slot');
    container.append(slot);

    const refresh = () => payCall('customer_ledger', { customer_id: project.customer.id })
      .then(ledger => {
        if (!slot.isConnected) return;
        const services = Array.isArray(ledger?.services) ? ledger.services : [];
        if (!services.length) {
          slot.replaceChildren(el('p', 'Service-wise developer assignment is not yet available. Existing assignments remain active.', 'muted'));
          return;
        }
        slot.replaceChildren(el('h4', 'Service-Wise Developer Assignment'));
        const checked = new Set();
        const eligibleDevs = assignees.filter(a => ['PRIMARY_DEV', 'MAJOR_DEV'].includes(a.role) && !a.suspended);

        const bulkBar = el('div', '', 'r4u-bulk-bar');
        const bulkSel = makeSelect(eligibleDevs.map(d => [d.id, `${d.name} (${d.role})`]), eligibleDevs[0]?.id || '');
        const bulkBtn = btn('Assign selected services', async () => {
          if (!checked.size) { host.showMessage?.('Select at least one service.'); return; }
          const dev = eligibleDevs.find(d => d.id === bulkSel.value);
          if (!dev) return;
          for (const sid of checked) {
            try {
              await payCall('assign_developer', { r4_service_id: sid, role: dev.role, assignee_id: dev.id, idempotency_key: newIdemKey('asg') });
            } catch (e) { host.showMessage?.(e?.message || 'Unable to assign one or more services.'); return; }
          }
          host.showMessage?.(`Assigned ${dev.name} to ${checked.size} service(s).`);
          await refresh();
        }, 'r4c3-btn primary');
        bulkBar.append(fieldWrap('Bulk assign developer', bulkSel), bulkBtn);
        slot.append(bulkBar);

        for (const s of services) {
          const row = el('div', '', 'r4u-assign-row');
          const hd = el('div', '', 'r4u-assign-head');
          const lbl = el('label', '', 'r4u-check');
          const cb = document.createElement('input'); cb.type = 'checkbox';
          cb.addEventListener('change', () => { if (cb.checked) checked.add(s.id); else checked.delete(s.id); });
          lbl.append(cb, el('span', `${s.instance_label || s.short_code} (${s.category})`));
          hd.append(lbl, badge(s.state || 'ACTIVE', 'green'));
          row.append(hd);

          const roleKey = s.category === 'MAJOR' ? 'MAJOR_DEV' : 'PRIMARY_DEV';
          const roleDevs = assignees.filter(a => a.role === roleKey && !a.suspended);
          const sel = makeSelect([['', 'Select developer'], ...roleDevs.map(d => [d.id, d.name])], s.developer_id || '');
          const ctr = el('div', '', 'pv2-controls');
          ctr.append(sel, btn('Save assignment', async () => {
            if (!sel.value) { host.showMessage?.('Choose an eligible developer.'); return; }
            try {
              await payCall('assign_developer', { r4_service_id: s.id, role: roleKey, assignee_id: sel.value, idempotency_key: newIdemKey('asg') });
              host.showMessage?.(`${s.short_code} developer updated.`);
              await refresh();
            } catch (e) { host.showMessage?.(e?.message || 'Unable to assign developer.'); }
          }, 'r4c3-btn'));
          row.append(ctr);
          slot.append(row);
        }
      })
      .catch(() => {
        if (!slot.isConnected) return;
        slot.replaceChildren(el('p', 'Service-wise developer assignment is not yet available. Existing assignments remain active.', 'muted'));
      });
    return refresh();
  }

  // Expose only in-place integration hooks (no standalone Payment Management module)
  window.daR4Panel = Object.freeze({
    configure,
    renderInlineSection,
    mountCustomerSection,
    mountDeveloperEligibility,
    mountUnifiedPayments,
    mountUnifiedAssignments,
    bindTabScroll,
    openUnifiedAddPayment,
    openUnifiedCorrections,
    openAccountsModal
  });
})();
