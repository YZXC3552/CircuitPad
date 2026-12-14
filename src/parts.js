// Passive geometry only. A package reserves its footprint but never joins nets.
const Parts = (() => {
  'use strict';
  const board = typeof module !== 'undefined' && module.exports ? require('./model.js') : Board;
  const types = new Set(['dip', 'display', 'resistor', 'capacitor', 'led', 'diode']);
  const hole = id => board.byId.get(id);

  // a/b stay at the lower left and upper right on a dual-row package.
  // A 180° turn swaps those corners, not the order of numbering around the case.
  function geometry(part) {
    if (!types.has(part?.type)) return '不支持该元件类型';
    const a = hole(part.a), b = hole(part.b);
    if (!a || !b) return '元件超出面包板或引脚未对准孔位';
    if (part.type === 'dip' || part.type === 'display') {
      if (a.kind !== 'signal' || b.kind !== 'signal' || a.side !== b.side || a.index !== b.index) {
        return '双排封装必须位于同一信号区';
      }
      const width = b.col - a.col + 1;
      const wide = (a.row === 'G' && b.row === 'C') || (a.row === 'H' && b.row === 'D');
      if (part.type === 'dip') {
        if (!wide && (a.row !== 'F' || b.row !== 'E')) return 'DIP 封装需跨 E、F 行，宽体可跨 C、G 行或 D、H 行';
        if (width < 2 || width > 20) return 'DIP 封装每侧应有 2–20 脚';
      } else if (width !== 5 || !wide) {
        return '数码管需占 5 列，跨 C、G 行或 D、H 行';
      }
    } else if (!board.measure(a, b)) {
      return '两脚元件需选择同一行或同一列的两个不同孔位';
    }
    return '';
  }

  function pins(part) {
    if (geometry(part)) return [];
    const a = hole(part.a), b = hole(part.b);
    if (part.type !== 'dip' && part.type !== 'display') return part.flip ? [b, a] : [a, b];
    const [first, opposite] = part.flip ? [b, a] : [a, b];
    const step = part.flip ? -1 : 1;
    const result = [];
    for (let i = 0; i <= b.x - a.x; i++) result.push(board.at(first.x + i * step, first.y));
    for (let i = 0; i <= b.x - a.x; i++) result.push(board.at(opposite.x - i * step, opposite.y));
    return result;
  }

  function clean(part) {
    const issue = geometry(part);
    if (issue) throw new Error(issue);
    const { type, a, b, flip = false, pinNames = [] } = part;
    if (typeof part.ref !== 'string' || !/^[a-z][a-z0-9_-]{0,9}$/i.test(part.ref.trim())) {
      throw new Error('位号应以字母开头，限 1–10 位字母、数字、下划线或短横线');
    }
    if (typeof part.value !== 'string' || !part.value.trim() || part.value.trim().length > 24) {
      throw new Error('元件型号或数值需填写 1–24 个字符');
    }
    if (typeof flip !== 'boolean') throw new Error('元件朝向无效');
    if (!Array.isArray(pinNames) || (pinNames.length && pinNames.length !== pins(part).length)) {
      throw new Error('引脚名称数量应与封装脚数一致');
    }
    const names = Array.from(pinNames, name => {
      if (typeof name !== 'string' || name.trim().length > 16) throw new Error('引脚名称限 16 个字符');
      return name.trim();
    });
    return { type, ref: part.ref.trim(), value: part.value.trim(), a, b, flip, pinNames: names };
  }

  // Rectangles include the plastic body, not just occupied sockets. Orthogonal
  // two-terminal parts and wires reduce to a line in the same grid.
  function bounds(item) {
    const a = hole(item.a), b = hole(item.b);
    return {
      left: Math.min(a.x, b.x), right: Math.max(a.x, b.x),
      top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y)
    };
  }

  function intersects(a, b) {
    return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom;
  }

  function problem(parts, wires, part, ignorePart) {
    let candidate;
    try { candidate = clean(part); } catch (e) { return e.message; }
    const box = bounds(candidate);
    for (const other of parts) {
      if (other === ignorePart) continue;
      if (other.ref.toUpperCase() === candidate.ref.toUpperCase()) return '位号 ' + candidate.ref + ' 已使用';
      if (intersects(box, bounds(other))) return '位置与 ' + other.ref + ' 重叠，请换一个位置';
    }
    for (const wire of wires) {
      if (intersects(box, bounds(wire))) return '元件与导线 ' + wire.a + ' → ' + wire.b + ' 重叠';
    }
    return '';
  }

  function wireProblem(parts, a, b) {
    if (!board.measure(hole(a), hole(b))) return '只能连接同行或同列的两个不同孔位';
    const box = bounds({ a, b });
    for (const part of parts) {
      if (intersects(box, bounds(part))) return '导线经过 ' + part.ref + ' 占用的区域，请换一个位置';
    }
    return '';
  }

  function hit(parts, x, y) {
    const tolerance = 0.48;
    const point = { left: x - tolerance, right: x + tolerance, top: y - tolerance, bottom: y + tolerance };
    return parts.find(part => intersects(point, bounds(part))) || null;
  }

  // Recognize the v1 Mod60 tag convention only when every pin is present,
  // numbered and located exactly as specified. Ambiguous tags remain editable.
  function fromTags(ref, entries) {
    entries.sort((a, b) => a.number - b.number);
    if (!entries.every((e, i) => e.number === i + 1)) return null;
    const first = entries[0];
    if (!first.value) return null;
    const { type, value } = first;
    if (type === 'dip' || type === 'display') {
      const n = entries.length;
      if (n < 4 || n > 40 || n % 2) return null;
      const flip = hole(first.tag.hole).row < 'F';
      const corners = [first.tag.hole, entries[n / 2].tag.hole];
      const [a, b] = flip ? corners.reverse() : corners;
      const part = { type, ref, value, a, b, flip, pinNames: entries.map(e => e.name) };
      const feet = pins(part);
      if (feet.length !== n || !feet.every((h, i) => h.id === entries[i].tag.hole)) return null;
      return part;
    }
    if (entries.length !== 2 || entries[1].value !== value) return null;
    return { type, ref, value, a: first.tag.hole, b: entries[1].tag.hole };
  }

  function upgrade(doc) {
    if (doc.version === 2) return doc;
    if (doc.version !== 1) throw new Error('不支持此方案版本');
    const groups = new Map(), parts = [], consumed = new Set();
    for (const tag of doc.tags) {
      if (!hole(tag.hole)) continue;
      const first = /^(U\d+|DS\d+)\s+(\S+)(?:\s+.*?)?\s*·\s*1\s+(.+)$/.exec(tag.label);
      const pin = /^(U\d+|DS\d+)\.(\d+)\s+(.+)$/.exec(tag.label);
      const pair = /^([RC]\d+)\s+(\S+)\s+([①②])$/.exec(tag.label);
      const ref = (first || pin || pair)?.[1];
      if (!ref) continue;
      if (!groups.has(ref)) groups.set(ref, []);
      const entries = groups.get(ref);
      if (first) {
        entries.push({ tag, number: 1, type: ref.startsWith('DS') ? 'display' : 'dip', value: first[2], name: first[3] });
      } else if (pin) {
        entries.push({ tag, number: Number(pin[2]), name: pin[3] });
      } else {
        entries.push({ tag, number: pair[3] === '①' ? 1 : 2, type: ref[0] === 'R' ? 'resistor' : 'capacitor', value: pair[2] });
      }
    }
    for (const [ref, entries] of groups) {
      const part = fromTags(ref, entries);
      if (!part || problem(parts, doc.wires, part)) continue;
      parts.push(clean(part));
      for (const entry of entries) consumed.add(entry.tag);
    }
    return { ...doc, version: 2, parts, tags: doc.tags.filter(tag => !consumed.has(tag)) };
  }

  return { pins, clean, problem, wireProblem, hit, upgrade };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Parts;
