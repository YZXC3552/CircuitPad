'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { holes, byId, groups, at, measure, network } = require('../src/model.js');

function hole(id) {
  const value = byId.get(id);
  assert.ok(value, 'Unknown socket ' + id);
  return value;
}

const group = id => hole(id).group;
const wire = (a, b) => ({ a, b });

test('UIB-68 has 4,640 uniquely addressable sockets and 800 isolated clips', () => {
  assert.equal(holes.length, 4640);
  assert.equal(byId.size, holes.length);
  assert.equal(groups.size, 800);
  const clips = [...groups.values()];
  assert.equal(clips.filter(c => c.length === 5).length, 768);
  assert.equal(clips.filter(c => c.length === 25).length, 32);
  for (const h of holes) {
    assert.equal(byId.get(h.id), h);
    assert.equal(at(h.x, h.y), h);
    assert.ok(groups.get(h.group).includes(h));
  }
  const initial = network();
  for (const key of groups.keys()) assert.deepEqual(initial.get(key), [key]);
});

test('all six signal areas have 64 columns of independent A–E and F–J clips', () => {
  for (const x0 of [0, 68]) {
    for (const y0 of [5, 25, 45]) {
      for (let x = x0; x < x0 + 64; x++) {
        for (const [offset, rows] of [[0, 'ABCDE'], [7, 'FGHIJ']]) {
          const clip = groups.get(at(x, y0 + offset).group);
          assert.equal(clip.length, 5);
          for (const [i, row] of [...rows].entries()) {
            const h = at(x, y0 + offset + i);
            assert.equal(h.kind, 'signal');
            assert.equal(h.row, row);
            assert.ok(clip.includes(h));
          }
        }
        assert.equal(at(x, y0 + 5), undefined);
        assert.equal(at(x, y0 + 6), undefined);
      }
    }
  }
  assert.equal(at(0, 5).id, 'L1-A01');
  assert.equal(at(131, 56).id, 'R3-J64');
  for (let x = 64; x <= 67; x++) {
    for (let y = 0; y <= 61; y++) assert.equal(at(x, y), undefined);
  }
});

test('each rail has ten five-hole banks and a single electrical break at its midpoint', () => {
  // First hole of each bank, numbered by the aligned signal column in the photo.
  const starts = [3, 9, 15, 21, 27, 34, 40, 46, 52, 58];
  const railGroups = new Set();
  for (const x0 of [0, 68]) {
    for (const y of [0, 1, 20, 21, 40, 41, 60, 61]) {
      for (let col = 1; col <= 64; col++) {
        const h = at(x0 + col - 1, y);
        if (!starts.some(start => col >= start && col < start + 5)) {
          assert.equal(h, undefined);
          continue;
        }
        assert.equal(h.kind, 'rail');
        assert.equal(h.col, col);
        assert.equal(h.group, at(x0 + (col <= 31 ? 2 : 33), y).group);
        assert.equal(groups.get(h.group).length, 25);
        railGroups.add(h.group);
      }
    }
  }
  assert.equal(railGroups.size, 32);
});

test('measure counts only real sockets strictly between endpoints in either direction', () => {
  for (const [a, b, horizontal, pitch, between] of [
    ['L1-A01', 'L1-A02', true, 1, 0],
    ['L1-A01', 'L1-A08', true, 7, 6],
    ['L1-A03', 'L1-E03', false, 4, 3],
    ['L1-E03', 'L1-F03', false, 3, 0],
    ['LP1-+07', 'LP1-+09', true, 2, 0],
    ['LP1-+31', 'LP1-+34', true, 3, 0],
    ['RP4--03', 'RP4--62', true, 59, 48],
    ['L1-A64', 'R1-A01', true, 5, 0],
    ['L1-A01', 'R1-A64', true, 131, 126],
    ['LP1-+03', 'RP1-+62', true, 127, 98],
    ['L1-E01', 'L2-A01', false, 16, 5], // No rail socket in column 1.
    ['L1-E03', 'L2-A03', false, 16, 7],
    ['LP1-+03', 'LP4--03', false, 61, 36],
  ]) {
    const expected = { horizontal, pitch, between };
    assert.deepEqual(measure(hole(a), hole(b)), expected, a + ' → ' + b);
    assert.deepEqual(measure(hole(b), hole(a)), expected, b + ' → ' + a);
  }
});

test('invalid coordinates, missing endpoints, self-wires and diagonals are rejected', () => {
  for (const [x, y] of [[-1, 5], [132, 5], [2, 62], [0.5, 5], [2, NaN], ['2', 5]]) {
    assert.equal(at(x, y), undefined);
  }
  const a = hole('L1-A01');
  for (const b of [a, undefined, null, hole('L1-B02'), hole('R3-J64')]) {
    assert.equal(measure(a, b), null);
    assert.equal(measure(b, a), null);
  }
  assert.deepEqual(network([
    null, {}, wire('unknown', a.id), wire(a.id, a.id), wire(a.id, 'L1-B02'),
  ]), network());
});

test('connections propagate through clips, while wire crossings and unused rail halves stay isolated', () => {
  const chain = [
    wire('LP1-+03', 'L1-A03'),
    wire('L1-B03', 'L1-B42'),
    wire('L1-E42', 'L1-F42'),
  ];
  const crossing = wire('L1-A20', 'L1-F20');
  const nets = network([...chain, crossing]);
  const expected = ['LP1-+31', 'L1-E03', 'L1-A42', 'L1-J42'].map(group);
  for (const key of expected) {
    assert.deepEqual(new Set(nets.get(key)), new Set(expected));
  }
  assert.deepEqual(new Set(nets.get(group('L1-B20'))),
    new Set([group('L1-A20'), group('L1-F20')]));
  for (const id of ['LP1-+34', 'LP1--03', 'RP1-+03']) {
    assert.deepEqual(nets.get(group(id)), [group(id)]);
  }
  const split = network([chain[0], chain[2], crossing]);
  assert.ok(!split.get(group('LP1-+03')).includes(group('L1-F42')));
});

test('explicit bridges join rail halves and both boards without merging intermediate clips', () => {
  const bridge = wire('LP1-+31', 'LP1-+34');
  const seam = wire('LP1-+62', 'RP1-+03');
  const expected = new Set(['LP1-+03', 'LP1-+58', 'RP1-+31'].map(group));
  const nets = network([bridge, seam, wire('RP1-+09', 'LP1-+27')]);
  assert.deepEqual(new Set(nets.get(group('RP1-+03'))), expected);
  assert.deepEqual(nets.get(group('RP1-+34')), [group('RP1-+34')]);
  const direct = network([wire('LP1-+03', 'RP1-+62')]);
  assert.deepEqual(new Set(direct.get(group('RP1-+34'))),
    new Set([group('LP1-+31'), group('RP1-+62')]));
});
