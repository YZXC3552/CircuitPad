'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Library = require('../src/library');
const Parts = require('../src/parts');

test('DIP snap follows the nearest column in all six channels and stays on one board', () => {
  for (const [side, x] of [['L', 0], ['R', 68]]) {
    for (let i = 1; i <= 3; i++) {
      const channel = (i - 1) * 20 + 10.5;
      const section = side + i;
      for (const count of [4, 8, 14, 16, 20, 28, 40]) {
        const pos = Library.snap('dip', count, x + 9.6, channel - 5);
        assert.deepEqual(pos, {a:section + '-F11', b:section + '-E' + (10 + count / 2)});
        assert.deepEqual(Library.snap('dip', count, x + 10.4, channel + 5), pos);
        const part = {type:'dip', ref:'U1', value:'测试', ...pos};
        assert.equal(Parts.pins(part).length, count);
        assert.equal(Library.spec(part), 'DIP-' + count);
      }
    }
  }
  assert.deepEqual(Library.snap('dip', 16, 56, 10), {a:'L1-F57', b:'L1-E64'});
  for (const x of [-1, 57, 63, 64, 67, 125, 132]) {
    assert.equal(Library.snap('dip', 16, x, 10), null);
  }
  for (const y of [-10, 0, 1, 20, 21, 40, 41, 60, 61, 70]) {
    assert.equal(Library.snap('dip', 16, 8, y), null);
  }
});

test('wide DIP snap, spec and move preserve both pitch and pin count across boards', () => {
  for (let n = 4; n <= 40; n += 2) {
    const pos = Library.snap('dip', n, 44, 10, 6);
    assert.deepEqual(pos, {a:'L1-G45', b:'L1-C' + (44 + n / 2)});
    const p = {type:'dip', ...pos, flip:true};
    assert.equal(Library.spec(p), 'DIP-' + n + ' 宽');
    assert.equal(Parts.pins(p).length, n);
    assert.deepEqual(Library.move(p, 0, 0), pos);
    const moved = Library.move(p, 68, 41);
    assert.deepEqual(moved, {a:'R3-H45', b:'R3-D' + (44 + n / 2)});
    assert.deepEqual(moved, Library.snap('dip', n, 112, 11 + 40, 6));
    assert.deepEqual(Library.move({...p, ...moved}, -68, -41), pos);
    assert.equal(Parts.pins({...p, ...moved})[0].id, moved.b);
    assert.deepEqual(Library.snap('dip', n, 44, 10, 3), Library.snap('dip', n, 44, 10));
  }
  assert.equal(Library.snap('dip', 40, 45, 10, 6), null);
  for (const n of [2, 7, 42]) assert.equal(Library.snap('dip', n, 0, 10, 6), null);
  assert.equal(Library.snap('dip', 14, 0, 10, 5), null);
});

test('display snap selects C/G or D/H, and rejects footprints beyond the final column', () => {
  assert.deepEqual(Library.snap('display', 10, 21, 9), {a:'L1-G22', b:'L1-C26'});
  assert.deepEqual(Library.snap('display', 10, 21, 12), {a:'L1-H22', b:'L1-D26'});
  assert.deepEqual(Library.snap('display', 10, 127, 50), {a:'R3-G60', b:'R3-C64'});
  assert.equal(Library.snap('display', 10, 128, 50), null);
  assert.equal(Library.snap('display', 10, 61, 12), null);
});

test('moving a flipped package preserves its footprint, orientation and physical pin order', () => {
  const p = Object.freeze({type:'dip', ref:'U1', value:'74LS20', a:'L1-F10', b:'L1-E16', flip:true});
  const moved = {...p, ...Library.move(p, 68, 40)};
  assert.deepEqual([moved.a, moved.b], ['R3-F10', 'R3-E16']);
  assert.equal(Library.spec(moved), 'DIP-14');
  assert.equal(Parts.pins(moved)[0].id, 'R3-E16');
  assert.equal(Parts.pins(moved)[13].id, 'R3-F16');
  assert.equal(Library.move(p, 0, -10), null);
  assert.equal(Library.move(p, 54, 20), null);
  const display = {type:'display', a:'L1-G22', b:'L1-C26'};
  assert.deepEqual(Library.move(display, 5, 21), {a:'L2-H27', b:'L2-D31'});
  assert.deepEqual(Library.move(display, 0, 0), {a:display.a, b:display.b});
});

test('two-terminal moves preserve signed lead spacing and reject missing rail sockets', () => {
  const diode = {type:'diode', a:'L1-A07', b:'L1-A03'};
  assert.deepEqual(Library.move(diode, 0, -5), {a:'LP1-+07', b:'LP1-+03'});
  assert.equal(Library.move(diode, 1, -5), null); // Column 8 has no rail socket.
  assert.equal(Library.move(diode, 0, 5), null);  // The channel has no sockets.
  const cap = {type:'capacitor', a:'LP3-+44', b:'LP3--44'};
  assert.deepEqual(Library.move(cap, 68, 20), {a:'RP4-+44', b:'RP4--44'});
  assert.equal(Library.move(cap, 68, 21), null);
});

test('standard pin names are numbered from pin 1, scoped by type and independently editable', () => {
  const expected = {
    '74LS163':'/CLR CLK A B C D ENP GND /LOAD ENT QD QC QB QA RCO VCC',
    '74LS00':'1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC',
    '74LS20':'1A 1B NC 1C 1D 1Y GND 2Y 2A 2B NC 2C 2D VCC',
    'CD4511':'B C /LT /BL LE D A VSS e d c b a g f VDD'
  };
  for (const [model, names] of Object.entries(expected)) {
    const selected = Library.defaultNames('dip', ' ' + model.toLowerCase() + ' ');
    assert.deepEqual(selected, names.split(' '));
    selected[0] = '自定义';
    assert.deepEqual(Library.defaultNames('dip', model), names.split(' '));
  }
  assert.deepEqual(Library.defaultNames('display', 'SC56-11EWA'), 'e d K c DP b a K f g'.split(' '));
  assert.deepEqual(Library.defaultNames('dip', 'SC56-11EWA'), []);
  assert.deepEqual(Library.defaultNames('dip', 'DIP-40'), []);
  assert.deepEqual(Library.defaultNames('display', 'CD4511'), []);
  for (const type of ['diode', 'led']) {
    assert.deepEqual(Library.defaultNames(type, Library.types[type].default), ['A 阳极','K 阴极']);
  }
});

test('automatic designators fill gaps case-insensitively without confusing device families', () => {
  const prefixes = {dip:'U', display:'DS', resistor:'R', capacitor:'C', led:'LED', diode:'D'};
  const parts = [{ref:'u1'}, {ref:'U3'}, {ref:'R1'}, {ref:'R2'}, {ref:'DS1'}, {ref:'Led1'}];
  const next = {dip:'U2', display:'DS2', resistor:'R3', capacitor:'C1', led:'LED2', diode:'D1'};
  for (const [type, prefix] of Object.entries(prefixes)) {
    assert.equal(Library.packageType(type), type === 'dip' || type === 'display');
    assert.equal(Library.nextRef([], type), prefix + '1');
    assert.equal(Library.nextRef(parts, type), next[type]);
  }
});
