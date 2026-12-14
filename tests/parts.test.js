'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Board = require('../src/model');
const Parts = require('../src/parts');
const old = require('../output/Mod60.json');
const dip = { type: 'dip', ref: 'U1', value: '74LS00', a: 'R2-F10', b: 'R2-E16' };
const display = { type: 'display', ref: 'DS1', value: 'SC56-11EWA', a: 'L1-G22', b: 'L1-C26' };
const resistor = { type: 'resistor', ref: 'R1', value: '680Ω', a: 'L1-A07', b: 'L1-A12' };
const ids = part => Parts.pins(part).map(h => h.id);

test('DIP numbering turns 180° without moving the footprint, on either board', () => {
  const forward = ['R2-F10','R2-F11','R2-F12','R2-F13','R2-F14','R2-F15','R2-F16',
    'R2-E16','R2-E15','R2-E14','R2-E13','R2-E12','R2-E11','R2-E10'];
  assert.deepEqual(ids(dip), forward);
  assert.deepEqual(ids({ ...dip, flip: true }), forward.slice(7).concat(forward.slice(0, 7)));
  assert.equal(Parts.pins({ ...dip, a: 'L3-F45', b: 'L3-E64' }).length, 40);
  assert.equal(Parts.pins({ ...dip, a: 'L1-F01', b: 'L1-E02' }).length, 4);
  for (const patch of [{ b:'R2-E10' }, { b:'R2-E30' }, { a:'L2-F10' }, { a:'R1-F10' },
    { b:'R2-D16' }, { a:'R2-F19' }, { a:'RP2-+10' }, { a:'R2-F65' }]) {
    assert.throws(() => Parts.clean({ ...dip, ...patch }));
    assert.deepEqual(ids({ ...dip, ...patch }), []);
  }
});

test('wide DIP numbering and collision checks cover the entire C/G or D/H footprint', () => {
  for (const [bottom, top] of [['G','C'],['H','D']]) {
    const a = 'R2-' + bottom + '45', b = 'R2-' + top + '64';
    const wide = Parts.clean({ ...dip, a, b, value:'DIP-40', pinNames:Array(40).fill('') });
    const pins = ids(wide);
    assert.equal(pins.length, 40);
    assert.deepEqual([pins[0], pins[19], pins[20], pins[39]], [a, 'R2-' + bottom + '64', b, 'R2-' + top + '45']);
    assert.deepEqual(ids({ ...wide, flip:true }), pins.slice(20).concat(pins.slice(0,20)));
    assert.equal(ids({ ...dip, a, b:'R2-' + top + '46' }).length, 4);
    assert.match(Parts.wireProblem([wide], 'R2-D44', 'R2-D55'), /U1/);
    assert.equal(Parts.wireProblem([wide], 'R2-B44', 'R2-B55'), '');
    assert.equal(Parts.hit([wide], Board.byId.get('R2-G53').x, Board.byId.get('R2-G53').y), wide);
  }
  for (const [a,b] of [['G10','D16'],['H10','C16'],['F10','B16'],['I10','E16'],['G10','C10'],['H10','D30']]) {
    assert.throws(() => Parts.clean({ ...dip, a:'R2-' + a, b:'R2-' + b }), /DIP/);
  }
});

test('display has two supported row pairs, two-pin parts preserve orientation and axis', () => {
  assert.deepEqual(ids(display), ['L1-G22','L1-G23','L1-G24','L1-G25','L1-G26',
    'L1-C26','L1-C25','L1-C24','L1-C23','L1-C22']);
  assert.equal(ids({ ...display, flip: true, a:'R3-H60', b:'R3-D64' })[0], 'R3-D64');
  for (const patch of [{ b:'L1-C27' }, { a:'L1-F22', b:'L1-B26' }, { a:'L1-H22' }]) {
    assert.throws(() => Parts.clean({ ...display, ...patch }), /数码管/);
  }
  for (const type of ['diode', 'led', 'capacitor', 'resistor']) {
    const p = Parts.clean({ ...resistor, type, a: 'LP1-+05', b: 'LP1--05' });
    assert.deepEqual(ids(p), [p.a, p.b]);
    assert.deepEqual(ids({ ...p, flip: true }), [p.b, p.a]);
    assert.throws(() => Parts.clean({ ...p, b:p.a }), /不同孔位/);
    assert.throws(() => Parts.clean({ ...p, b:'L1-E06' }), /同一行/);
  }
});

test('sanitization strips unknown keys, trims display text and rejects invalid fields', () => {
  const clean = Parts.clean({ ...resistor, ref:' R1 ', value:' 680Ω ', pinNames:[' ① ', '  '], extra:'data' });
  assert.deepEqual(clean, { ...resistor, pinNames:['①',''], flip:false });
  for (const patch of [{ type:'arbitrary' }, { ref:'12' }, { ref:'U abc' }, { ref:'ABCDEFGHIJK' },
    { value:'  ' }, { value:'x'.repeat(25) }, { flip:'false' }, { pinNames: [1,2] },
    { pinNames:'invalid' }, { pinNames:['A'] }, { pinNames:['', 'x'.repeat(17)] }]) {
    assert.throws(() => Parts.clean({ ...resistor, ...patch }));
    assert.ok(Parts.problem([], [], { ...resistor, ...patch }));
  }
});

test('placement checks both directions, including gaps, wire interiors and package bodies', () => {
  const wire = { a:'R2-C12', b:'R2-H12' };
  assert.match(Parts.problem([], [wire], dip), /导线/);
  assert.match(Parts.wireProblem([dip], wire.a, wire.b), /U1/);
  assert.match(Parts.wireProblem([dip], dip.a, 'R2-J10'), /U1/);
  assert.equal(Parts.wireProblem([dip], 'R2-G01', 'R2-G50'), '');
  assert.equal(Parts.problem([dip], [], dip, dip), '');
  assert.match(Parts.problem([dip], [], dip, { ...dip }), /位号/);
  assert.match(Parts.problem([dip], [], { ...resistor, ref:'u1' }), /位号/);
  assert.match(Parts.problem([dip], [], { ...resistor, ...wire }), /U1/);
  assert.match(Parts.problem([resistor], [], { ...dip, a:'LP1--09', b:'L1-F09', type:'diode' }), /R1/);
  assert.equal(Parts.problem([resistor], [], dip), '');
  assert.equal(Parts.hit([dip], 80.3, 30.72), dip);
  assert.equal(Parts.hit([display], 23.1, 9), display);
  assert.equal(Parts.hit([resistor], 7.7, 5.1), resistor);
  assert.equal(Parts.hit([resistor], 7.7, 5.8), null);
});

test('Mod60 upgrade reconstructs all 36 parts and exactly the original occupied sockets', () => {
  const copy = JSON.stringify(old);
  const upgraded = Parts.upgrade(old);
  assert.equal(JSON.stringify(old), copy);
  assert.equal(upgraded.version, 2);
  assert.equal(Parts.upgrade(upgraded), upgraded);
  assert.deepEqual(upgraded.wires, old.wires);
  assert.equal(upgraded.tags.length, 6);
  assert.equal(upgraded.parts.length, 36);
  const used = upgraded.tags.map(tag => tag.hole);
  for (const part of upgraded.parts) {
    assert.deepEqual(Parts.clean(part), part);
    assert.equal(Parts.problem(upgraded.parts, upgraded.wires, part, part), '');
    used.push(...ids(part));
    if (part.pinNames.length) {
      const first = Board.byId.get(part.a);
      assert.equal(first, Parts.pins(part)[0]);
      Parts.pins(part).forEach((pin, i) => {
        const label = old.tags.find(tag => tag.hole === pin.id).label;
        assert.ok(label.endsWith(part.pinNames[i]));
        assert.ok(label.startsWith(i ? part.ref + '.' + (i + 1) + ' ' : part.ref + ' ' + part.value + ' '));
      });
    }
  }
  assert.deepEqual(used.sort(), old.tags.map(t => t.hole).sort());
});

test('legacy migration is conservative for unrelated, incomplete, misplaced and obstructed labels', () => {
  const chip = old.tags.filter(tag => /^U1[ .]/.test(tag.label));
  const cap = old.tags.filter(tag => /^C1 /.test(tag.label));
  const replace = (tags, i, patch) => tags.map((t, j) => i === j ? {...t, ...patch} : t);
  for (const tags of [chip.slice(1), chip.slice(0, -1), replace(chip, 4, { hole:'L3-F22' }),
    cap.slice(1), replace(cap, 0, { label:'C1 22nF ①' }), [old.tags.find(tag => tag.label.includes('CLK ↑'))]]) {
    const d = Parts.upgrade({ ...old, tags });
    assert.deepEqual(d.parts, []);
    assert.deepEqual(d.tags, tags);
  }
  assert.deepEqual(Parts.upgrade({ ...old, tags:chip, wires:[{ a:'L3-D43', b:'L3-J43' }] }).parts, []);
  assert.equal(Parts.upgrade({ ...old, tags:chip.slice().reverse() }).parts[0].ref, 'U1');
});
