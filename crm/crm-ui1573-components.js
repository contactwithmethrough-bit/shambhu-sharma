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
