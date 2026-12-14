const fs=require('node:fs'),path=require('node:path');
const {doc,parts,chips,dir}=require('./layout');
const Board=require('../src/model');
const sortId=(a,b)=>a.id[0]===b.id[0]?Number(a.id.slice(1))-Number(b.id.slice(1)):a.id[0]==='R'?-1:1;
const ordered=[...parts].sort(sortId);
const passiveRows=ordered.map(p=>[p.id,p.value,p.a,p.b,p.role].join(' | ')).join('\n');
const chipRows=chips.map(p=>[p.id,p.model,p.role,p.pins[0].h,p.pins.at(-1).h,p.x+'–'+(p.x+p.pins.length/2-1)].join(' | ')).join('\n');
const wireRows=doc.wires.map((w,i)=>{
  const m=Board.measure(Board.byId.get(w.a),Board.byId.get(w.b));
  return [i+1,w.label,w.a,w.b,m.horizontal?'横':'纵',m.pitch].join(' | ');
}).join('\n');
const guide=`# 模 60 计数器搭建说明

[新版元件布局](Mod60-v2.json) · [旧版孔位标签](Mod60.json) · [高清孔位图](Mod60.png) · [CircuitPad](CircuitPad.html)

在 CircuitPad 点“导入”，选择 Mod60-v2.json 后点“打开”。原草稿如需保留，请先导出。只使用左板 L1–L3。在“元件”清单中搜索 U1、DS2、R15 等位号，点击条目放大定位。要单看导线，可在“显示设置”中暂时关闭元件和孔位标签。

## 电源、时钟与复位

1. 断电搭建。按图接好左板各排电源轨，尤其是 P1–P4 每排 31 列到 34 列的直线。右板和上方接线柱均不用。检查正负轨之间没有短接。
2. 稳压 +5 V 接 LP3-+07，地接 LP3--07。时钟发生器的 0–5 V 方波接 L3-I13，地接 LP4--13。可用 1 Hz 观察每秒加一，若手动单步请使用消抖后的脉冲。时钟源外接。
3. 将常开复位按钮接在 L3-I12 和 LP4--12 之间。也可以用外部低有效复位信号。R22 已提供上拉。**上电后保持复位为低至少经过一次时钟上升沿**，确认显示 00 后，在远离上升沿时释放。两片计数器均同步清零。
4. 从 00 起，依次核验第 9、10、50、59、60 个上升沿对应的 09、10、50、59、00。该方案为静态两位显示，十位前导零保留。

## 安装方向

所有 IC 用双列直插封装，横跨 E、F 两行中间的槽。**缺口一律朝左，1 脚在左下 F 行**，F 行从左向右递增，E 行从右向左递增。1 脚的标签包含型号，其余各脚标明器件编号、脚号和功能。标为“空”或 NC 的孔仅插该引脚，无须接线。

器件 | 型号 | 功能 | 1 脚 | 末脚 | 占用列
---|---|---|---|---|---
${chipRows}

数码管按 [Kingbright SC56-11EWA](https://www.kingbrightusa.com/images/catalog/spec/sc56-11ewa.pdf) 的独立共阴封装布置。左边 DS2 显示十位，右边 DS1 显示个位。小数点均朝右下，C 行从左向右为 10–6 脚，G 行为 1–5 脚，两排间距 15.24 mm。3、8 脚都接地，5 脚小数点留空。若型号不同，请先核对引脚图和排距。

## 电阻和电容

**同一编号的 ①、② 是一个元件的两脚，不能拿导线把它们短接。** CircuitPad v1 的导线只表示直接导通，电阻、电容用成对孔位标签记录。建议用小型 1/8 W 轴向电阻和脚距 2.54 mm 的 100 nF 陶瓷电容。并排电阻应能放入相邻列。跨 L1–L2 的电阻要保留足够长的引脚。

- R1–R14 各为 680 Ω，每个发光段独立限流。
- R15–R21 各为 4.7 kΩ，分别把七根实际使用的 BCD 信号上拉到 +5 V。74LS 输出的保证高电平低于 CD4511B 的高电平输入要求，按 [TI 的 TTL 到 CMOS 接口说明](https://www.ti.com/lit/an/scla007a/scla007a.pdf) 设置上拉。十位只用 A、B、C，U6 的 D 固定接地，U2 的 QD 留空。
- R22 为 4.7 kΩ 复位上拉。C1–C6 各 100 nF，分别对应 U1–U6 的电源去耦。

编号 | 数值 | ① | ② | 用途
---|---|---|---|---
${passiveRows}

## 计数原理

两片 [74LS163](https://www.ti.com/lit/ds/symlink/sn74ls163a.pdf) 的 2 脚共用一个时钟，1 脚共用低有效同步复位，3–6 脚固定为 0000。正常运行时通过 9 脚低有效的并行装载实现回零。以下译码适用于复位后的合法状态。

- 个位为 9 时，QA 和 QD 同时为高。[74LS00](https://www.ti.com/lit/ds/symlink/sn74ls00.pdf) 的 8 脚拉低 U1 的 9 脚，使个位在下一个上升沿装入 0。U4 的 11 脚输出高，允许十位计数。
- 当十位同时为 5 时，其 QA 和 QC 也都为高。[74LS20](https://www.ti.com/lit/ds/symlink/sn74ls20.pdf) 的 8 脚此时拉低 U2 的 9 脚。并行装载优先于计数，所以 59 的下一个状态为 00。
- 两片 [CD4511B](https://www.ti.com/lit/ds/symlink/cd4511b.pdf) 的 3、4 脚接高，5 脚接低，直接译码。a–g 段输出依次为 13、12、11、10、9、15、14 脚。

## 逐线核对

共 ${doc.wires.length} 根板上导线，顺序与 JSON 相同。跨度是两端中心之间的网格孔距，含无孔处和槽宽，裁线时还需为插入孔内的两端留量。LP 表示左板电源轨，列号与信号区对齐，上排为正，下排为负。

序号 | 功能 | 起点 | 终点 | 方向 | 跨度
---|---|---|---|---|---
${wireRows}
`;
fs.writeFileSync(path.join(dir,'Mod60.md'),guide);
