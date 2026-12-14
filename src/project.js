const Project = (() => {
  'use strict';
  const board = typeof module !== 'undefined' && module.exports ? require('./model.js') : Board;
  // Original v1 documents are also read by the standalone board utilities.
  const partModel = () => typeof module !== 'undefined' && module.exports ? require('./parts.js') : Parts;

  // Only endpoints consume sockets. Perpendicular wires may pass one another.
  function problem(wires, a, b) {
    const start = board.byId.get(a);
    const end = board.byId.get(b);
    if (!start || !end) return '请选择面包板上有效的孔位';
    if (start === end) return '请选择两个不同的孔位';
    const horizontal = start.y === end.y;
    if (!horizontal && start.x !== end.x) return '只能连接同一行或同一列的孔位';

    const axis = horizontal ? 'x' : 'y';
    const fixed = horizontal ? 'y' : 'x';
    const lo = Math.min(start[axis], end[axis]);
    const hi = Math.max(start[axis], end[axis]);
    for (const w of wires) {
      if (a === w.a || a === w.b) return `孔位 ${a} 已被导线占用`;
      if (b === w.a || b === w.b) return `孔位 ${b} 已被导线占用`;
      const p = board.byId.get(w.a);
      const q = board.byId.get(w.b);
      if (p[fixed] !== start[fixed] || q[fixed] !== start[fixed]) continue;
      if (Math.min(p[axis], q[axis]) < hi && Math.max(p[axis], q[axis]) > lo) {
        return '与已有导线重叠，请换一行或一列';
      }
    }
    return '';
  }

  function readText(value, field, limit, optional = false) {
    if (typeof value !== 'string') throw new Error(field + '应为文本');
    const text = value.trim();
    if (!optional && !text) throw new Error(field + '不能为空');
    if (text.length > limit) throw new Error(`${field}不能超过 ${limit} 个字符`);
    return text;
  }

  function readColor(color, field) {
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
      throw new Error(field + '的颜色应为 #RRGGBB 格式');
    }
    return color.toLowerCase();
  }

  function validate(raw) {
    if (![1, 2].includes(raw?.version) || raw.model !== 'UIB-68') {
      throw new Error('仅支持版本 1 或 2 的 UIB-68 方案');
    }
    const name = readText(raw.name, '方案名称', 40);
    if (!Array.isArray(raw.wires) || !Array.isArray(raw.tags)) {
      throw new Error('方案必须包含导线和孔位标签列表');
    }
    if (raw.version === 2 && !Array.isArray(raw.parts)) throw new Error('版本 2 的方案必须包含元件列表');
    // Each lead needs its own hole, while a tag can share a lead's hole.
    const count = raw.version === 2 ? raw.parts.length : 0;
    if (2 * (count + raw.wires.length) > board.holes.length || raw.tags.length > board.holes.length) {
      throw new Error('导线、元件或标签数量超出面包板容量');
    }
    const wires = [];
    const tags = [];
    const tagged = new Set();
    for (const wire of raw.wires) {
      const field = `第 ${wires.length + 1} 条导线`;
      const issue = problem(wires, wire?.a, wire?.b);
      if (issue) throw new Error(field + '，' + issue);
      const color = readColor(wire.color, field);
      const label = readText(wire.label, field + '的标签', 36, true);
      wires.push({ a: wire.a, b: wire.b, color, label });
    }
    for (const tag of raw.tags) {
      const field = `第 ${tags.length + 1} 个孔位标签`;
      const hole = tag?.hole;
      if (!board.byId.has(hole)) throw new Error(field + '的孔位无效');
      if (tagged.has(hole)) throw new Error(`孔位 ${hole} 重复标注`);
      tagged.add(hole);
      const color = readColor(tag.color, field);
      const label = readText(tag.label, field, 36);
      tags.push({ hole, color, label });
    }
    const doc = { version: raw.version, model: 'UIB-68', name, wires, tags };
    if (raw.version === 1) return doc;
    const model = partModel();
    const parts = [];
    for (const item of raw.parts) {
      try {
        const part = model.clean(item);
        const issue = model.problem(parts, wires, part);
        if (issue) throw new Error(issue);
        parts.push(part);
      } catch (error) {
        throw new Error(`第 ${parts.length + 1} 个元件，${error.message}`);
      }
    }
    return { ...doc, parts };
  }

  function csvCell(value) {
    let text = String(value);
    // Quoting alone does not stop spreadsheet applications evaluating a formula.
    if (/^[\s\x00-\x1f]*[=+@\-＝＋＠－]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }

  function csv(doc) {
    const { name, wires, tags, parts } = validate(doc);
    const rows = [['方案名称', '类型', '序号', '标签', '起点或标注孔位', '终点孔位', '方向', '间隔孔数（不含两端）', '跨度（孔距）', '颜色']];
    for (const [i, w] of wires.entries()) {
      const m = board.measure(board.byId.get(w.a), board.byId.get(w.b));
      rows.push([name, '导线', i + 1, w.label, w.a, w.b, m.horizontal ? '横向' : '纵向', m.between, m.pitch, w.color]);
    }
    for (const [i, t] of tags.entries()) {
      rows.push([name, '孔位标签', i + 1, t.label, t.hole, '', '', '', '', t.color]);
    }
    if (parts) {
      const extra = ['位号', '封装或类别', '型号或数值', '引脚数', '引脚与孔位（按脚号排列）'];
      rows[0].push(...extra);
      for (let i = 1; i < rows.length; i++) rows[i].push(...extra.map(() => ''));
      const model = partModel();
      const kinds = { display: '一位数码管', resistor: '电阻', capacitor: '电容', led: 'LED', diode: '二极管' };
      for (const [i, part] of parts.entries()) {
        const pins = model.pins(part);
        const wide = part.type === 'dip' && Math.abs(pins[0].y - pins.at(-1).y) === 6;
        const kind = part.type === 'dip' ? 'DIP-' + pins.length + (wide ? ' 宽' : '') : kinds[part.type];
        const [a, b] = pins;
        const distance = pins.length === 2 ? board.measure(a, b) : null;
        let orientation;
        if (part.type === 'dip') orientation = part.flip ? '缺口朝右' : '缺口朝左';
        else if (part.type === 'display') orientation = part.flip ? '小数点左上' : '小数点右下';
        else if (a.y === b.y) orientation = a.x < b.x ? '从左到右' : '从右到左';
        else orientation = a.y < b.y ? '从上到下' : '从下到上';
        const mapping = pins.map((pin, index) => {
          const label = part.pinNames[index];
          return (index + 1) + (label ? ' ' + label : '') + ' → ' + pin.id;
        }).join(' / ');
        rows.push([name, '元件', i + 1, '', a.id, distance ? b.id : '', orientation,
          distance?.between ?? '', distance?.pitch ?? '', '', part.ref, kind, part.value, pins.length, mapping]);
      }
    }
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  return { validate, problem, csv };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Project;
