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
