// UIB-68. Coordinates are in hole pitches, with (0, 0) at the upper left.
const Board = (() => {
  'use strict';

  const holes = [];
  const byId = new Map();
  const groups = new Map();
  const grid = [];
  const signalRows = 'ABCDEFGHIJ';

  function add(hole) {
    holes.push(hole);
    byId.set(hole.id, hole);
    if (!groups.has(hole.group)) groups.set(hole.group, []);
    groups.get(hole.group).push(hole);
    if (!grid[hole.y]) grid[hole.y] = [];
    grid[hole.y][hole.x] = hole;
  }

  for (const side of ['L', 'R']) {
    const origin = side === 'L' ? 0 : 68;
    for (let index = 1; index <= 4; index++) {
      const top = (index - 1) * 20;
      // Each rail has two isolated halves of five banks of five sockets.
      for (const row of ['+', '-']) {
        const y = top + (row === '+' ? 0 : 1);
        const prefix = `${side}P${index}-${row}`;
        for (let bank = 0; bank < 10; bank++) {
          const right = bank >= 5;
          const group = prefix + (right ? 'R' : 'L');
          const firstCol = 3 + 6 * bank + (right ? 1 : 0);
          for (let col = firstCol; col < firstCol + 5; col++) {
            const id = prefix + String(col).padStart(2, '0');
            add({ id, x: origin + col - 1, y, side, kind: 'rail', index, row, col, group });
          }
        }
      }
      if (index === 4) break;

      // A–E and F–J are separate clips on either side of the DIP channel.
      for (let r = 0; r < signalRows.length; r++) {
        const row = signalRows[r];
        const y = top + 5 + r + (r >= 5 ? 2 : 0);
        const prefix = `${side}${index}-`;
        for (let col = 1; col <= 64; col++) {
          const number = String(col).padStart(2, '0');
          const id = prefix + row + number;
          const group = prefix + (r < 5 ? 'AE' : 'FJ') + number;
          add({ id, x: origin + col - 1, y, side, kind: 'signal', index, row, col, group });
        }
      }
    }
  }

  function at(x, y) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) return undefined;
    return grid[y]?.[x];
  }

  function aligned(a, b) {
    return a && b && (a.x === b.x) !== (a.y === b.y);
  }

  function measure(a, b) {
    if (!aligned(a, b)) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const pitch = Math.abs(dx) + Math.abs(dy);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    // Count actual sockets strictly between the ends, skipping blank pitches.
    let between = 0;
    for (let i = 1; i < pitch; i++) {
      if (at(a.x + i * sx, a.y + i * sy)) between++;
    }
    return { horizontal: dy === 0, pitch, between };
  }

  function network(wires = []) {
    const parent = new Map();
    for (const group of groups.keys()) parent.set(group, group);
    function find(group) {
      while (parent.get(group) !== group) {
        const next = parent.get(parent.get(group));
        parent.set(group, next);
        group = next;
      }
      return group;
    }
    for (const wire of wires) {
      const a = byId.get(wire?.a);
      const b = byId.get(wire?.b);
      if (!aligned(a, b)) continue;
      parent.set(find(a.group), find(b.group));
    }

    // All groups on one net share a single member list, including singletons.
    const members = new Map();
    const result = new Map();
    for (const group of groups.keys()) {
      const root = find(group);
      if (!members.has(root)) members.set(root, []);
      const list = members.get(root);
      list.push(group);
      result.set(group, list);
    }
    return result;
  }

  return { holes, byId, groups, at, measure, network };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Board;
