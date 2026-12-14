'use strict';

// Exercise the actual import artifact. No layout generator or wire labels are
// used to decide which pins are connected.
const test = require('node:test');
const assert = require('node:assert/strict');
const Board = require('../src/model.js');
const Project = require('../src/project.js');
const raw = require('../output/Mod60.json');
const { wires, tags } = Project.validate(raw);
const nets = Board.network(wires);
const physicalNet = h => nets.get(h.group)[0];
const sockets = new Map();
const text = new Map();
const pads = {
  '+5V 输入': 'VCC', 'GND 输入': 'GND', 'CLK ↑ 输入': 'CLK', 'CLK 共地': 'CLK.GND',
  '/RST · 接地复位': 'RESET', '复位开关 GND': 'RESET.GND',
};
for (const { hole, label } of tags) {
  const pin1 = label.match(/^(U\d+|DS\d+) (\S+) .+ · 1 (\S+)$/);
  const pin = label.match(/^((?:U|DS)\d+\.\d+) (\S+)(?: 空)?$/);
  const passive = label.match(/^([RC]\d+) (\S+) ([①②])$/);
  let key;
  if (pin1) key = pin1[1] + '.1';
  else if (pin) key = pin[1];
  else if (passive) key = passive[1] + (passive[3] === '①' ? '.1' : '.2');
  else key = pads[label];
  assert.ok(key, 'Unrecognised terminal: ' + label);
  assert.ok(!sockets.has(key), 'Duplicate terminal: ' + key);
  sockets.set(key, Board.byId.get(hole));
  text.set(key, label);
}
function socket(key) {
  assert.ok(sockets.has(key), 'Missing terminal: ' + key);
  return sockets.get(key);
}
const net = key => physicalNet(socket(key));

test('Mod60 imports without loss; all package pins and notch labels match their physical footprints', () => {
  assert.deepEqual(Project.validate(raw), raw);
  const packages = {
    '74LS163': '/CLR CLK A B C D ENP GND /LOAD ENT QD QC QB QA RCO VCC',
    '74LS20': '1A 1B NC 1C 1D 1Y GND 2Y 2A 2B NC 2C 2D VCC',
    '74LS00': '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC',
    'CD4511': 'B C /LT /BL LE D A VSS e d c b a g f VDD',
    'SC56-11EWA': 'e d K c DP b a K f g',
  };
  const models = { U1: '74LS163', U2: '74LS163', U3: '74LS20', U4: '74LS00',
    U5: 'CD4511', U6: 'CD4511', DS1: 'SC56-11EWA', DS2: 'SC56-11EWA' };
  for (const [id, model] of Object.entries(models)) {
    const labels = packages[model].split(' ');
    const start = socket(id + '.1');
    const display = id.startsWith('DS');
    assert.equal(start.row, display ? 'G' : 'F');
    assert.ok(text.get(id + '.1').startsWith(id + ' ' + model + ' '));
    labels.forEach((name, i) => {
      const key = id + '.' + (i + 1);
      const offset = Math.min(i, labels.length - i - 1);
      const rise = i < labels.length / 2 ? 0 : display ? 6 : 3;
      assert.equal(socket(key), Board.at(start.x + offset, start.y - rise), key);
      assert.equal(text.get(key).replace(/ 空$/, '').split(' ').at(-1), name, key);
    });
  }
  assert.ok(socket('DS2.1').x < socket('DS1.1').x, 'Tens must appear on the left');
});

test('Mod60 leaves occupied holes clear of wire runs and respects passive lead spacing', () => {
  const taken = new Set(tags.map(t => t.hole));
  const runs = [];
  for (const { a, b } of wires) {
    for (const id of [a, b]) {
      assert.ok(!taken.has(id), 'Lead collision at ' + id);
      taken.add(id);
    }
    runs.push([Board.byId.get(a), Board.byId.get(b)]);
  }
  for (let i = 1; i <= 22; i++) {
    const key = 'R' + i;
    const ohms = i <= 14 ? '680Ω' : '4.7kΩ';
    assert.equal(text.get(key + '.1'), key + ' ' + ohms + ' ①');
    assert.equal(text.get(key + '.2'), key + ' ' + ohms + ' ②');
    const a = socket(key + '.1'), b = socket(key + '.2');
    const distance = Board.measure(a, b)?.pitch;
    assert.ok(distance >= 4 && distance <= 10, key + ' lead spacing');
    runs.push([a, b]);
  }
  for (let i = 1; i <= 6; i++) {
    const key = 'C' + i;
    assert.equal(text.get(key + '.1'), key + ' 100nF ①');
    assert.equal(text.get(key + '.2'), key + ' 100nF ②');
    const a = socket(key + '.1'), b = socket(key + '.2');
    const vcc = socket('U' + i + ([3, 4].includes(i) ? '.14' : '.16'));
    assert.equal(Board.measure(a, b)?.pitch, 1, key + ' lead spacing');
    assert.ok(Math.hypot(a.x - vcc.x, a.y - vcc.y) < 10, key + ' near VCC');
    runs.push([a, b]);
  }
  // Include interstitial spaces, e.g. checks at the DIP channels or rail gaps.
  const points = new Map();
  for (const [a, b] of runs) {
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    const length = Board.measure(a,b).pitch;
    for(let j=0;j<=length;j++){
      const xy = [a.x+j*dx,a.y+j*dy].join(',');
      assert.ok(!points.has(xy), a.id+' → '+b.id+' intersects '+points.get(xy));
      points.set(xy, a.id+' → '+b.id);
    }
    for (let i = 1; i < Board.measure(a, b).pitch; i++) {
      const p = Board.at(a.x + i * dx, a.y + i * dy);
      assert.ok(!p || !taken.has(p.id), a.id + ' → ' + b.id + ' crosses ' + p?.id);
    }
  }
});

test('Mod60 actual copper partitions match every IC, LED, resistor, capacitor and external pad', () => {
  // Each row lists logical net names in physical pin order. A dash means
  // a distinct, deliberately isolated NC, unused output or decimal point.
  const expected = new Map();
  function pins(id, row) {
    row.split(' ').forEach((name, i) => {
      const pin = id + '.' + (i + 1);
      expected.set(pin, name === '-' ? 'open:' + pin : name);
    });
  }
  pins('U1', 'RST CLK G G G G V G /9 V OD OC OB OA - V');
  pins('U2', 'RST CLK G G G G CY G /59 V - TC TB TA - V');
  pins('U3', 'G G - G G - G /59 CY V - TC TA V');
  pins('U4', 'G G - G G - G /9 OD OA CY V /9 V');
  pins('U5', 'OB OC V V G OD OA G Oe Od Oc Ob Oa Og Of V');
  pins('U6', 'TB TC V V G G TA G Te Td Tc Tb Ta Tg Tf V');
  pins('DS1', 'Le Ld G Lc - Lb La G Lf Lg');
  pins('DS2', 'He Hd G Hc - Hb Ha G Hf Hg');
  for (const [i, segment] of [...'abcdefg'].entries()) {
    pins('R' + (1 + i), 'L' + segment + ' O' + segment);
    pins('R' + (8 + i), 'H' + segment + ' T' + segment);
  }
  ['OA', 'OB', 'OC', 'OD', 'TA', 'TB', 'TC', 'RST'].forEach((name, i) => pins('R' + (15 + i), name + ' V'));
  for (let i = 1; i <= 6; i++) pins('C' + i, 'V G');
  for (const [id, name] of Object.entries({
    VCC: 'V', GND: 'G', CLK: 'CLK', 'CLK.GND': 'G', RESET: 'RST', 'RESET.GND': 'G',
  })) expected.set(id, name);
  assert.equal(expected.size, sockets.size);

  // Both directions matter: an open splits one expected network and a
  // short merges different expected networks, even across rail breaks.
  const logical = new Map(), physical = new Map();
  for (const [key, name] of expected) {
    const actual = net(key);
    if (logical.has(name)) assert.equal(actual, logical.get(name), key + ' open on ' + name);
    if (physical.has(actual)) assert.equal(name, physical.get(actual), key + ' short at ' + socket(key).id);
    if (name.startsWith('open:')) assert.equal(nets.get(socket(key).group).length, 1, key + ' must be isolated');
    logical.set(name, actual);
    physical.set(actual, name);
  }
  for (const h of Board.holes) {
    if (h.side === 'L' && h.kind === 'rail') assert.equal(physicalNet(h), net(h.row === '+' ? 'VCC' : 'GND'), h.id);
  }
  for (const w of wires) assert.ok(physical.has(physicalNet(Board.byId.get(w.a))), 'Floating wire: ' + w.a);
});

test('Mod60 physical NAND and enable connections count 00–59 twice and clear synchronously', () => {
  function tick(ones, tens, reset) {
    const values = new Map([[net('VCC'), 1], [net('GND'), 0], [net('RESET'), reset ? 0 : 1]]);
    const put = (key, value) => {
      assert.ok(!values.has(net(key)), key + ' drives an occupied net');
      values.set(net(key), value);
    };
    const read = key => {
      assert.ok(values.has(net(key)), key + ' is undriven');
      return values.get(net(key));
    };
    for (let i = 0; i < 4; i++) {
      put('U1.' + (14 - i), (ones >> i) & 1);
      put('U2.' + (14 - i), (tens >> i) & 1);
    }
    const nand = (chip, out, inputs) => put(chip + '.' + out, 1 - inputs.map(p => read(chip + '.' + p)).every(Boolean));
    nand('U4', 8, [9, 10]);
    nand('U4', 11, [12, 13]);
    nand('U3', 8, [9, 10, 12, 13]);
    const number = (id, inputs) => inputs.reduce((v, p, i) => v | (read(id + '.' + p) << i), 0);
    if (!reset) {
      assert.equal(number('U5', [7, 1, 2, 6]), ones);
      assert.equal(number('U6', [7, 1, 2, 6]), tens);
    }
    function next(id, current) {
      assert.equal(net(id + '.2'), net('CLK'));
      if (!read(id + '.1')) return 0;
      if (!read(id + '.9')) return number(id, [3, 4, 5, 6]);
      return (current + (read(id + '.7') & read(id + '.10'))) & 15;
    }
    return [next('U1', ones), next('U2', tens)];
  }
  for (let i = 0; i < 256; i++) assert.deepEqual(tick(i & 15, i >> 4, true), [0, 0]);
  let state = [0, 0];
  for (let n = 1; n <= 120; n++) {
    state = tick(...state, false);
    assert.deepEqual(state, [n % 10, Math.floor((n % 60) / 10)], 'Clock ' + n);
  }
});
