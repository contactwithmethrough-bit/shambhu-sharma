import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
class Element {
  constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.hidden=false;this.events={};}
  setAttribute(k,v){this.attrs[k]=v;}
  append(n){n.parent=this;this.children.push(n);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  addEventListener(k,fn){this.events[k]=fn;}
}
const window={};
const document={createElementNS:(_,tag)=>new Element(tag),createElement:tag=>new Element(tag)};
vm.runInNewContext(fs.readFileSync('crm/crm-reference-icons.js','utf8'),{window,document});
const {create,appendBrand}=window.daReferenceIcons;
assert.equal(create('circle-check').tag,'svg');
assert.equal(create('circle-check').attrs['aria-hidden'],'true');
assert.ok(create('circle-check').children.length>=2);
assert.equal(create('__proto__'),null);
assert.equal(create('not-an-icon'),null);
for(const [brand,filename] of Object.entries({meta:'meta-icon.svg',google:'google-ads.svg',googleSearch:'google-icon.svg',whatsapp:'whatsapp-icon.svg'})){
  assert.match(fs.readFileSync('crm/reference-assets/'+filename,'utf8'),/<svg\b/);
  const box=new Element('span');appendBrand(box,brand,'globe');
  assert.equal(box.children.length,2);
  const [fallback,img]=box.children;
  assert.equal(img.hidden,true);assert.equal(img.src,'./reference-assets/'+filename+'?v=r526-reference-1');
  img.events.load();assert.deepEqual(box.children,[img]);assert.equal(img.hidden,false);
  const failed=new Element('span');appendBrand(failed,brand,'globe');
  failed.children[1].events.error();assert.equal(failed.children.length,1);assert.equal(failed.children[0].tag,'svg');
}
const css=fs.readFileSync('crm/crm-exact-ui.css','utf8');
assert.doesNotMatch(css,/\[data-theme\s*=/);
assert.match(css,/\[data-da77-theme=light\]/);
assert.match(css,/\[data-da77-theme=co\]/);
assert.match(css,/\[data-da77-theme=dark\]/);
const index=fs.readFileSync('crm/index.html','utf8');
assert.ok(index.indexOf('crm-reference-icons.js')<index.indexOf('r4-payment-panel.js'));
assert.ok(index.indexOf('crm-reference-icons.js')<index.indexOf('crm.js?'));
console.log('PASS: local platform icon loading/fallback, safe icon creation, and actual theme attribute bindings.');
