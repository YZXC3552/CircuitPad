'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validate, problem, csv } = require('../src/project.js');
const { byId, network } = require('../src/model.js');

const wire = (a = 'L1-B01', b = 'L1-B08') => ({ a, b, color: '#00aaff', label: '' });
const tag = (hole = 'L1-B01') => ({ hole, color: '#dd0022', label: '时钟' });
const doc = (fields = {}) => ({
  version: 1, model: 'UIB-68', name: '计数器', wires: [wire()], tags: [tag()], ...fields,
});

test('import strips unknown fields, trims names and allows a tag on a wire endpoint', () => {
  const raw = doc({
    name: '  计数器  ', ignore: 123,
    wires: [{ ...wire(), color: '#00aaFF', label: '   ', bad: true }],
    tags: [{ ...tag(), label: ' 时钟 ', bad: true }],
  });
  const clean = validate(raw);
  assert.deepEqual(clean, doc());
  assert.equal(raw.tags[0].label, ' 时钟 ');
  assert.equal(raw.wires[0].color, '#00aaFF');
  assert.deepEqual(validate(JSON.parse(JSON.stringify(clean))), clean);
  const full = doc({ name: '名'.repeat(40), wires: [{ ...wire(), label: '字'.repeat(36) }] });
  assert.deepEqual(validate(full), full);
  assert.deepEqual(validate(doc({ wires: [], tags: [] })), doc({ wires: [], tags: [] }));
});

test('invalid schemas, labels, colors and sockets give Chinese validation errors', () => {
  const bad = [
    null, 0, {}, doc({ model: 'other' }), doc({ version: '1' }), doc({ name: null }),
    doc({ name: '   ' }), doc({ name: '名'.repeat(41) }), doc({ wires: {} }), doc({ tags: null }),
    doc({ wires: [null] }), doc({ tags: [null] }), doc({ wires: [wire('L1-A00')] }),
    doc({ tags: [tag('RP2-+32')] }), doc({ tags: [tag(), tag()] }),
    doc({ tags: [{ ...tag(), label: ' ' }] }),
  ];
  for (const fields of [
    { label: 12 }, { label: null }, { label: '字'.repeat(37) }, { color: '#abc' },
    { color: '#12345678' }, { color: 'red' }, { color: '#1122gg' }, { color: ['#ffee11'] },
  ]) {
    bad.push(doc({ tags: [{ ...tag(), ...fields }] }), doc({ wires: [{ ...wire(), ...fields }] }));
  }
  for (const raw of bad) assert.throws(() => validate(raw), /[\u4e00-\u9fff]/);
});

test('interactive and imported layouts reject self-wires, diagonal wires and shared endpoints', () => {
  for (const [a, b] of [
    ['R1-B01', 'R1-B01'], ['L2-A01', 'L2-B02'], ['LP1-+08', 'LP1-+09'],
    ['L1-B08', 'L1-C08'], ['L1-A01', 'L1-B01'], ['L1-B08', 'L1-B01'],
  ]) {
    assert.ok(problem([wire()], a, b));
    assert.throws(() => validate(doc({ wires: [wire(), wire(a, b)] })), /第 2 条导线/);
  }
});

test('collinear overlap is rejected in both directions, disjoint and parallel spans are allowed', () => {
  for (const [a, b, c, d] of [
    ['L1-A10', 'L1-A20', 'L1-A08', 'L1-A14'],
    ['R2-E11', 'R2-E33', 'R2-E12', 'R2-E21'],
    ['L1-B52', 'R1-B03', 'L1-B60', 'R1-B05'],
    ['LP1--03', 'LP3--03', 'L2-E03', 'L3-J03'],
  ]) {
    for (const prev of [wire(a, b), wire(b, a)]) {
      for (const next of [wire(c, d), wire(d, c)]) {
        assert.match(problem([prev], next.a, next.b), /重叠/);
        assert.match(problem([next], prev.a, prev.b), /重叠/);
        assert.throws(() => validate(doc({ wires: [prev, next] })), /重叠/);
      }
    }
  }
  assert.equal(problem([wire()], 'L1-B09', 'R1-B06'), '');
  assert.equal(problem([wire()], 'L1-C01', 'L1-C08'), '');
});

test('crossings do not introduce an electrical connection', () => {
  const cross = wire('L1-A04', 'L1-J04');
  assert.equal(problem([wire()], cross.a, cross.b), '');
  const nets = network(validate(doc({ wires: [wire(), cross] })).wires);
  assert.ok(!nets.get(byId.get(cross.a).group).includes(byId.get(wire().a).group));
});

test('Excel CSV includes wire lengths across gaps, tagged holes, quoted text and formula protection', () => {
  const data = csv(doc({
    name: '=1+1',
    wires: [{ ...wire('LP1-+31', 'LP1-+34'), label: '电源,"正极"' }, wire('L1-A03', 'L1-E03')],
    tags: [{ ...tag(), label: ' @test' }],
  }));
  assert.ok(data.startsWith('\uFEFF"方案名称"'));
  assert.ok(data.includes(`"'=1+1","导线","1","电源,""正极""","LP1-+31","LP1-+34","横向","0","3","#00aaff"`));
  assert.ok(data.includes('"纵向","3","4"'));
  assert.ok(data.includes(`"孔位标签","1","'@test","L1-B01"`));
  assert.equal(data.split('\r\n').length, 5);
  for (const op of ['=', '+', '-', '@']) {
    const text = csv(doc({ wires: [{ ...wire(), label: '\t' + op + '42' }] }));
    assert.ok(text.includes(`"'${op}42"`));
  }
});
