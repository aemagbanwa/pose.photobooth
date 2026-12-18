const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const source = fs.readFileSync(path.join(root,'assets/js/app.js'),'utf8');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');

function element(value='') {
  const listeners = {};
  const children = {};
  const parent = {};
  return {
    value, checked:false, disabled:false, hidden:false, dataset:{},
    addEventListener(type, cb){ (listeners[type] ||= []).push(cb); },
    dispatch(type='change'){ for(const cb of listeners[type] || []) cb(); },
    closest(){ return parent; },
    querySelector(selector){ return children[selector] ||= element(); },
  };
}
const nodes = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>[match[1],element()]));
const doc = {querySelector: s=>nodes[s.slice(1)], getElementById: id=>nodes[id]};
const ctx = vm.createContext({document:doc, packageSelect:nodes.packageSelect, form:element(), setTimeout});
const registry = source.slice(source.indexOf('const POSE_PACKAGES'),source.indexOf('const serviceSelect'));
vm.runInContext(registry,ctx);
assert.equal(vm.runInContext("posePackageById.get('Keychain Photobooth').price",ctx),7999);
assert.equal(vm.runInContext("posePackageById.get('Keychain Photobooth').extraHourRate",ctx),3000);

// Execute the website's real finder and calculator code with simulated DOM inputs.
nodes.finderGoal.value='keychains';
nodes.finderBudget.value='mid';
const finder = source.slice(source.indexOf('// Small, client-side guide'),source.indexOf('// V2.1: optional conversion'));
vm.runInContext(finder,ctx);
for(const budget of ['low','mid','high']){
  nodes.finderBudget.value=budget; nodes.finderBudget.dispatch();
  assert.match(nodes.finderResult.querySelector('span').textContent,/₱7,999/);
  assert.equal(nodes.finderInquire.dataset.package,'Keychain Photobooth');
  assert.equal(nodes.finderInquire.dataset.service,'Keychain Photobooth');
}
assert.match(nodes.finderResult.querySelector('span').textContent,/₱3,000\/hour/);
nodes.packageSelect.value='Keychain Photobooth';
nodes.quoteExtraHours.value='0';
nodes.quoteSignatureFormat.value='4R';
nodes.quoteSignatureLayouts.value='0';
vm.runInContext(source.slice(source.indexOf('// V2.2: transparent')),ctx);
const base=['₱7,999','₱10,999','₱13,999','₱16,999'];
const magnets=['₱8,999','₱12,499','₱15,999','₱19,499'];
for(let i=0;i<4;i++){
  nodes.quoteExtraHours.value=String(i); nodes.quoteExtraHours.dispatch();
  nodes.addonStandardMagnet.checked=false; nodes.addonStandardMagnet.dispatch();
  assert.equal(nodes.quoteTotal.textContent,base[i]);
  assert.equal(nodes.quoteEstimateField.value,base[i]);
  nodes.addonStandardMagnet.checked=true; nodes.addonStandardMagnet.dispatch();
  assert.equal(nodes.quoteTotal.textContent,magnets[i]);
  assert.equal(nodes.quoteEstimateField.value,magnets[i]);
  assert.match(nodes.quoteAddonsField.value,new RegExp('strip only.*'+(i+2)+' booked hours'));
  assert.equal(nodes.quoteExtraHoursField.value,String(i));
}
assert.match(nodes.standardMagnetPrice.textContent,/₱500.*strip only/);
assert.match(nodes.quoteHourRate.textContent,/₱3,000/);
assert.equal(nodes.addonStandardMagnet.disabled,false);
assert.equal(nodes.quoteSignatureFormat.disabled,true);
// Existing Classic Strip rates are not affected.
nodes.packageSelect.value='Photobooth Strip'; nodes.quoteExtraHours.value='0';
nodes.addonStandardMagnet.checked=true; nodes.packageSelect.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱4,499');
for(const line of html.split(/\r?\n/).filter(l=>/class="mt-service-card".*Keychain Photobooth|id="keychain-highlight"|scope="row">Keychain Photobooth|class="price-card".*Keychain Photobooth/.test(l))){
  assert.match(line,/₱7,999/);
  assert.doesNotMatch(line,/₱5,499|₱300\/booked hour/);
}
console.log('PASS: keychain finder, base price, 2–5 hour quotes, magnetic strip upgrade, inquiry estimate fields and Classic Strip regression.');

// V4.10: unlimited AI Photobooth replaces the fixed-cap AI package.
assert.equal(vm.runInContext("POSE_PACKAGES.filter(p=>p.category==='AI Photobooth').map(p=>p.id).join(',')",ctx),'AI Photobooth');
assert.doesNotMatch(html,/AI Essential|AI Premium|Up to 150 AI portraits|150 total|fixed per booking/);
assert.match(source,/if \(id === 'AI Premium'\) id = 'AI Photobooth'/);
assert.equal((html.match(/class="price-card/g)||[]).length,12);
assert.equal((html.match(/data-package="AI Photobooth"/g)||[]).length,3);
nodes.packageSelect.value='AI Photobooth';
const aiBase=['₱24,999','₱29,999','₱34,999','₱39,999'];
const aiMagnets=['₱27,999','₱33,999','₱39,999','₱45,999'];
for(let i=0;i<4;i++){
  nodes.quoteExtraHours.value=String(i); nodes.quoteExtraHours.dispatch();
  nodes.addonStandardMagnet.checked=false; nodes.packageSelect.dispatch();
  assert.equal(nodes.quoteTotal.textContent,aiBase[i]);
  assert.equal(nodes.quoteEstimateField.value,aiBase[i]);
  nodes.addonStandardMagnet.checked=true; nodes.addonStandardMagnet.dispatch();
  assert.equal(nodes.quoteTotal.textContent,aiMagnets[i]);
  assert.equal(nodes.quoteEstimateField.value,aiMagnets[i]);
  assert.match(nodes.quoteAddonsField.value,new RegExp((i+3)+' booked hours'));
  assert.equal(nodes.quoteExtraHoursField.value,String(i));
}
assert.match(nodes.standardMagnetPrice.textContent,/₱1,000/);
assert.match(nodes.quoteHourRate.textContent,/₱5,000/);
assert.equal(nodes.addonStandardMagnet.disabled,false);
assert.match(html,/<h3>AI Photobooth<\/h3>\s*<p class="price">₱24,999<\/p>/);
console.log('PASS: unlimited AI package, 3–6 hour estimates, magnet totals, legacy link, public price and inquiry fields.');

// V4.11: unlimited Trading Card Photobooth, three-hour base and unchanged extras.
const trading = vm.runInContext("posePackageById.get('Trading Card Photobooth')",ctx);
assert.equal(trading.price,12999);
assert.equal(trading.extraHourRate,2000);
assert.match(trading.label,/Unlimited sessions/);
assert.doesNotMatch(html,/up to 75 (?:finished|personalized|trading|laminated) cards|capped at 75 finished cards/i);
assert.match(html,/<h3>Trading Card Photobooth<\/h3>\s*<p class="price">₱12,999<\/p>/);
assert.equal((html.match(/data-package="Trading Card Photobooth"/g)||[]).length,2);
nodes.packageSelect.value='Trading Card Photobooth';
for(let i=0;i<4;i++){
  nodes.quoteExtraHours.value=String(i);
  nodes.packageSelect.dispatch();
  const price='₱'+(12999+i*2000).toLocaleString('en-PH');
  assert.equal(nodes.quoteTotal.textContent,price);
  assert.equal(nodes.quoteEstimateField.value,price);
  assert.equal(nodes.quoteExtraHoursField.value,String(i));
}
assert.equal(nodes.addonStandardMagnet.disabled,true);
assert.match(nodes.quoteHourRate.textContent,/₱2,000/);
assert.deepEqual(fs.readFileSync(path.join(root,'assets/images/trading-card-photobooth.webp')),fs.readFileSync(path.join(root,'assets/images/trading-card-highlight-generated.webp')));
console.log('PASS: unlimited trading card pricing, extensions, inquiry estimates and removal of outdated poster.');

// V4.12: 360 Video Booth new base and extension, enclosure per booking.
const booth360=vm.runInContext("posePackageById.get('360 Package')",ctx);
assert.equal(booth360.price,14999);
assert.equal(booth360.extraHourRate,3000);
assert.doesNotMatch(html,/₱12,000/);
assert.match(html,/<h3>360 Package<\/h3>\s*<p class="price">₱14,999<\/p>/);
nodes.finderGoal.value='video';
for(const budget of ['low','mid','high']){
  nodes.finderBudget.value=budget; nodes.finderBudget.dispatch();
  assert.match(nodes.finderResult.querySelector('span').textContent,/₱14,999/);
  assert.equal(nodes.finderInquire.dataset.package,'360 Package');
  assert.equal(nodes.finderInquire.dataset.service,'360 Video Booth');
}
nodes.packageSelect.value='360 Package';
const standard360=['₱14,999','₱17,999','₱20,999','₱23,999'];
const enclosure360=['₱19,999','₱22,999','₱25,999','₱28,999'];
for(let i=0;i<4;i++){
  nodes.quoteExtraHours.value=String(i);
  nodes.addonEnclosure.checked=false; nodes.packageSelect.dispatch();
  assert.equal(nodes.quoteTotal.textContent,standard360[i]);
  assert.equal(nodes.quoteEstimateField.value,standard360[i]);
  assert.equal(nodes.quoteExtraHoursField.value,String(i));
  nodes.addonEnclosure.checked=true; nodes.addonEnclosure.dispatch();
  assert.equal(nodes.quoteTotal.textContent,enclosure360[i]);
  assert.equal(nodes.quoteEstimateField.value,enclosure360[i]);
  assert.match(nodes.quoteAddonsField.value,/360 LED enclosure.*₱5,000/);
}
assert.equal(nodes.addonEnclosure.disabled,false);
assert.match(nodes.quoteHourRate.textContent,/₱3,000/);
nodes.packageSelect.value='Keychain Photobooth';
nodes.quoteExtraHours.value='0'; nodes.packageSelect.dispatch();
assert.equal(nodes.addonEnclosure.checked,false);
assert.equal(nodes.quoteTotal.textContent,'₱7,999');
console.log('PASS: 360 finder, 3–6 hours, enclosure, inquiry fields, and no enclosure charge after switching packages.');

// V4.13: compare all bookable prices and extra-hour totals with the public catalogue.
const catalogue = [
 ['Photobooth 4R',2999,1000],['Photobooth Strip',3499,1000],
 ['Photobooth Dedication',3499,1000],['Photobooth Polaroid',3999,1500],
 ['Signature Booth',4999,1500],['Photoman Unlimited',4999,1500],
 ['Photoman Premium',7499,2000],['360 Package',14999,3000],
 ['Studio Promo',9999,2000],['Keychain Photobooth',7999,3000],
 ['Trading Card Photobooth',12999,2000],['AI Photobooth',24999,5000]
];
const fmt=n=>'₱'+n.toLocaleString('en-PH');
const cards=[...html.matchAll(/<article class="price-card[^"]*">[\s\S]*?<\/article>/g)].map(m=>m[0]);
assert.equal(cards.length,catalogue.length);
for(const [id,base,extra] of catalogue){
 const item=vm.runInContext('posePackageById.get('+JSON.stringify(id)+')',ctx);
 assert.equal(item.price,base); assert.equal(item.extraHourRate,extra);
 const card=cards.find(c=>c.includes('data-package="'+id+'"'));
 assert.ok(card,id+' pricing card'); assert.ok(card.includes('<p class="price">'+fmt(base)+'</p>'));
 assert.ok(card.includes('+'+fmt(extra)),id+' extension');
 nodes.packageSelect.value=id;
 for(const opt of ['addonProjector','addonEnclosure','addonMagnets','addonStandardMagnet','addonVideoGuestbook','addonPhotography']) nodes[opt].checked=false;
 nodes.quoteSignatureFormat.value='4R'; nodes.quoteSignatureLayouts.value='0';
 nodes.quoteExtraHours.value='0'; nodes.packageSelect.dispatch();
 assert.equal(nodes.quoteTotal.textContent,fmt(base),id);
 nodes.quoteExtraHours.value='1'; nodes.quoteExtraHours.dispatch();
 assert.equal(nodes.quoteTotal.textContent,fmt(base+extra),id+' extension');
}
nodes.packageSelect.value='Signature Booth'; nodes.quoteExtraHours.value='1'; nodes.quoteSignatureFormat.value='4R'; nodes.packageSelect.dispatch();
nodes.addonStandardMagnet.checked=true; nodes.addonStandardMagnet.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱7,999');
nodes.quoteSignatureFormat.value='Polaroid'; nodes.quoteSignatureFormat.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱9,999');
nodes.quoteSignatureLayouts.value='2'; nodes.quoteSignatureLayouts.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱10,999');
nodes.packageSelect.value='Studio Promo'; nodes.packageSelect.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱12,999');
assert.match(nodes.quoteHourRate.textContent,/₱2,000/);
nodes.packageSelect.value='Photobooth Dedication'; nodes.quoteExtraHours.value='0'; nodes.addonStandardMagnet.checked=false; nodes.packageSelect.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱3,499');
nodes.addonStandardMagnet.checked=true; nodes.addonStandardMagnet.dispatch();
assert.equal(nodes.quoteTotal.textContent,'₱4,499');
assert.match(html,/1 regular photo strip \+ 1 message strip/);
console.log('PASS: all 12 public prices and extensions, Signature magnets and extra layouts, Studio extension and magnet, Dedication optional magnet.');
