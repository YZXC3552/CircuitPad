'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Project = require('../src/project.js');
const Parts = require('../src/parts.js');
const legacy = require('../output/Mod60.json');

const dip = {
  ref: 'U1', type: 'dip', value: '74LS00', a: 'L1-F10', b: 'L1-E16', flip: false,
  pinNames: '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC'.split(' '),
};
const resistor = {
  ref: 'R1', type: 'resistor', value: '4.7 kΩ', a: 'R3-A12', b: 'R3-A18', flip: false, pinNames: [],
};
const wire = { a: 'L1-B03', b: 'L1-B08', color: '#265dea', label: '时钟' };
const tag = { hole: 'L1-F10', color: '#13ad78', label: '输入' };
const doc = { version: 2, model: 'UIB-68', name: '元件测试', wires: [wire], tags: [tag], parts: [dip, resistor] };

test('v2 preserves component orientation, pin names and free tags through JSON round trips', () => {
  const input = { ...doc, parts: [{ ...dip, flip: true, unknown: 'ignore' }, resistor] };
  const clean = Project.validate(input);
  assert.deepEqual(clean, { ...doc, parts: [{ ...dip, flip: true }, resistor] });
  assert.deepEqual(Project.validate(JSON.parse(JSON.stringify(clean))), clean);
  assert.equal(input.parts[0].unknown, 'ignore');
  assert.deepEqual(Project.validate({ ...doc, parts: [] }).parts, []);
});

test('v2 rejects invalid component lists, oversized arrays and placement conflicts', () => {
  for (const parts of [null, undefined, {}, '']) {
    assert.throws(() => Project.validate({ ...doc, parts }), /元件列表/);
  }
  assert.throws(() => Project.validate({ ...doc, parts: Array(2321) }), /容量/);
  for (const invalid of [
    null,
    { ...resistor, ref: 'u1' },
    { ...resistor, type: 'unknown' },
    { ...resistor, a: 'R3-B12' },
    { ...resistor, a: 'L1-F10', b: 'L1-F17' },
    { ...resistor, a: 'L1-B08', b: 'L1-B14' },
    { ...dip, ref: 'U2', a: 'L1-F14', b: 'L1-E20' },
  ]) {
    assert.throws(() => Project.validate({ ...doc, parts: [dip, invalid] }), /第 2 个元件/);
  }
});

test('v2 CSV orders pin locations by physical rotation and protects model fields', () => {
  const data = Project.csv({ ...doc, parts: [
    { ...dip, flip: true }, { ...resistor, flip: true, value: '=A1+"x"' },
  ] });
  assert.ok(data.startsWith('\uFEFF"方案名称"'));
  assert.ok(data.includes('"导线","1","时钟"'));
  assert.ok(data.includes('"孔位标签","1","输入"'));
  assert.ok(data.includes('"U1","DIP-14","74LS00","14"'));
  assert.ok(data.includes('缺口朝右'));
  assert.ok(data.includes('1 1A → L1-E16'));
  assert.ok(data.includes('14 VCC → L1-F16'));
  assert.ok(data.includes('"从右到左","5","6"'));
  assert.ok(data.includes('"R1","电阻","\'=A1+""x"""'));
  assert.ok(data.includes('1 → R3-A18 / 2 → R3-A12'));
  assert.equal(data.trim().split('\r\n').length, 5);
});

test('legacy counter loads unchanged as v1 and also imports and exports as a v2 build list', () => {
  const original = JSON.stringify(legacy);
  const upgraded = Project.validate(Parts.upgrade(Project.validate(legacy)));
  assert.equal(upgraded.version, 2);
  assert.equal(upgraded.parts.length, 36);
  assert.equal(upgraded.tags.length, 6);
  assert.deepEqual(upgraded.wires, legacy.wires);
  assert.equal(JSON.stringify(legacy), original);
  assert.deepEqual(Project.validate(legacy), legacy);
  const data = Project.csv(upgraded);
  assert.equal(data.trim().split('\r\n').length, 1 + 104 + 36 + 6);
  assert.ok(data.includes('1 /CLR → L3-F43'));
  assert.ok(data.includes('16 VCC → L3-E43'));
});
