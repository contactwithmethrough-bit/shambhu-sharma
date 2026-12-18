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
