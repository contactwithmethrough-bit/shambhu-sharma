/* Shared service and business identity mapping. Brand graphics remain in
   reference-assets and are rendered by the existing local brand renderer. */
(function(g){
'use strict';
const services={
 meta_ads:['Meta Ads','meta','infinity','blue',10],
 google_ads:['Google Ads','google','chart-no-axes-combined','blue',20],
 social:['Social Media Management',null,'share-2','pink',30],
 gmb:['GMB','googleSearch','store','green',40],
 website:['Website',null,'globe','purple',10],
 crm:['CRM',null,'network','orange',20],
 app:['App Development',null,'smartphone','cyan',30],
 whatsapp_api:['WhatsApp API','whatsapp','message-circle','green',40],
 seo:['SEO',null,'search-check','teal',50],
 other:['Other Services',null,'blocks','slate',99]
};
const norm=v=>String(v||'').trim().toLowerCase().replace(/[ _-]+/g,' ');
const aliases={'meta ads':'meta_ads','facebook ads':'meta_ads','google ads':'google_ads','social media management':'social','social media':'social','social':'social','gmb':'gmb','google my business':'gmb','google business profile':'gmb','website':'website','website development':'website','web design':'website','crm':'crm','crm development':'crm','app':'app','app development':'app','whatsapp':'whatsapp_api','whatsapp api':'whatsapp_api','seo':'seo','other':'other','other services':'other'};
function service(v){const id=aliases[norm(v)];return id?{id,label:services[id][0],brand:services[id][1],glyph:id==='crm'?'contact-round':services[id][2],color:services[id][3],rank:services[id][4]}:null;}
const rules=[
 [/\b(school|academy|vidyalaya)\b/i,'school','blue'],
 [/\b(coaching|institute|tuition|training|college|university)\b/i,'notebook-pen','cyan'],
 [/\b(real estate|property|builder|construction|housing)\b/i,'building-2','gold'],
 [/\b(mobile|phone|electronics|computer)\b/i,'smartphone','teal'],
 [/\b(hospital|clinic|health|dental|doctor|pharmacy|medical)\b/i,'plus-circle','cyan'],
 [/\b(restaurant|cafe|café|food|bakery|hotel)\b/i,'store','orange'],
 [/\b(automobile|auto|car|motor|vehicle)\b/i,'navigation','blue'],
 [/\b(solar|energy)\b/i,'signal','gold'],
 [/\b(salon|spa|beauty)\b/i,'user-round','pink'],
 [/\b(retail|shop|store|boutique|mart)\b/i,'shopping-bag','pink'],
 [/\b(factory|manufacturing|industrial)\b/i,'building-2','slate'],
 [/\b(logistics|transport|delivery)\b/i,'navigation','teal'],
 [/\b(fitness|gym)\b/i,'activity','purple']
];
function business(v){const m=rules.find(r=>r[0].test(String(v||'')));return m?{glyph:m[1],color:m[2]}:{glyph:'briefcase-business',color:'slate'};}
function categorySort(a,b){return (service(a.service_key||a.service_name)?.rank??999)-(service(b.service_key||b.service_name)?.rank??999)||String(a.service_name).localeCompare(String(b.service_name));}
function make(spec,mini=false){const n=document.createElement('span');n.className=mini?'da-id-mini':'crm-option-badge da-id-badge';n.setAttribute('aria-hidden','true');n.dataset.idColor=spec.color;n.dataset.optionColor=spec.color;
 if(spec.brand){n.dataset.optionBrand=spec.brand;g.daReferenceIcons?.appendBrand(n,spec.brand,spec.glyph);}
 else {const svg=g.daReferenceIcons?.create(spec.glyph)||g.daReferenceIcons?.create('briefcase-business');if(svg)n.append(svg);}
 return n;
}
function badge(v,mini=false){const s=service(v);return s?make(s,mini):null;}
function businessBadge(v){return make(business(v));}
g.daServiceIdentity=Object.freeze({service,business,categorySort,badge,businessBadge});
})(window);
