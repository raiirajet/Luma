const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'limba-theme.js'), 'utf8');
function boot(value, systemDark, blocked = false) {
  const dataset = {};
  const meta = {content: ''};
  vm.runInNewContext(source, {
    localStorage: {getItem(key) {assert.equal(key, 'luma_auto_theme'); if (blocked) throw Error('blocked'); return value;}},
    document: {documentElement: {dataset}, querySelector: () => meta},
    matchMedia: () => ({matches: systemDark})
  });
  return [dataset.theme, meta.content];
}
test('new, corrupt and blocked preferences retain light default even on dark OS', () => {
  for (const value of [null, 'invalid JSON', '"unknown"', '42']) assert.deepEqual(boot(value, true), ['light', '#f5f6fb']);
  assert.deepEqual(boot(null, true, true), ['light', '#f5f6fb']);
});
test('saved explicit and system appearance set chrome before rendering', () => {
  assert.deepEqual(boot('"light"', true), ['light', '#f5f6fb']);
  assert.deepEqual(boot('"dark"', false), ['dark', '#08151f']);
  assert.deepEqual(boot('"system"', false), [undefined, '#f5f6fb']);
  assert.deepEqual(boot('"system"', true), [undefined, '#08151f']);
});
function luminance(hex) {
  const channels = hex.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
  return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
}
function contrast(a,b) {const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
test('Limba Air text, button and control borders meet design contrast thresholds', () => {
  for (const fg of ['17263e','52617a','b74410']) for (const bg of ['ffffff','f5f6fb','ffe5d7','e5efff','e7f4ec','eee8ff']) assert.ok(contrast(fg,bg)>=4.5, fg+'/'+bg);
  for (const fg of ['eff5fa','b1c2d0','7ab9ff']) for (const bg of ['182632','0f1a24','233b50']) assert.ok(contrast(fg,bg)>=4.5, fg+'/'+bg);
  assert.ok(contrast('ffffff','0965d5')>=4.5);
  assert.ok(contrast('78879b','f5f6fb')>=3);
  assert.ok(contrast('8297a9','182632')>=3);
});
test('PWA launch colors match Limba Air and icon identity stays intact', () => {
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
  assert.equal(manifest.background_color,'#f5f6fb');
  assert.equal(manifest.theme_color,'#f5f6fb');
  assert.equal(manifest.icons[0].src,'assets/limba/logos/app-icon.png');
  assert.equal(manifest.id,'./');
  assert.equal(manifest.scope,'./');
});
