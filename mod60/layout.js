// UIB-68, viewed from above. All DIP notches face left, pin 1 is in F.
const fs = require('node:fs');
const path = require('node:path');
const Board = require('../src/model');
const Project = require('../src/project');
const dir = path.join(__dirname,'../output');
const name = '模60计数器 · 00–59';
const wires=[], tags=[], parts=[], chips=[], leads=new Map();
const red='#dc3b42',gnd='#324259',clk='#008ebf',rst='#db5b19',en='#8b54ca',n9='#be3888',n59='#6a43b6';
const bcd=['#245ad6','#00977f','#a049ce','#d77912'];
const seg={a:'#d95f1d',b:'#2b6bd6',c:'#0a9776',d:'#884abb',e:'#d24377',f:'#187eae',g:'#966121'};
const S=(k,row,col)=>'L'+k+'-'+row+String(col).padStart(2,'0');
const P=(k,sign,col)=>'LP'+k+'-'+sign+String(col).padStart(2,'0');
const plus=(k,x)=>P(k,'+',x), minus=(k,x)=>P(k,'-',x);
function tag(hole,label,color) {
  if(!Board.byId.has(hole)) throw Error(hole+' missing '+label);
  if(leads.has(hole))throw Error(hole+' in use by '+leads.get(hole)+' / '+label);
  tags.push({hole,label,color}); leads.set(hole,label);
}
function wire(a,b,label,color){
  const msg=Project.problem(wires,a,b);
  if(msg)throw Error([label,a,b,msg].join(' '));
  for(const h of [a,b]){
    if(leads.has(h))throw Error(h+' in use by '+leads.get(h)+' / '+label);
    leads.set(h,label);
  }
  wires.push({a,b,label,color});
}
function H(k,row,x,y,label,color){wire(S(k,row,x),S(k,row,y),label,color)}
function power(k,row,col,rail,positive,who){
  wire(S(k,row,col),P(rail,positive?'+':'-',col),who+(positive?' · +5V':' · GND'),positive?red:gnd);
}
function part(id,value,a,b,role,color){
  if(!Board.measure(Board.byId.get(a),Board.byId.get(b)))throw Error('component off axis: '+id);
  parts.push({id,value,a,b,role,color});
  tag(a,id+' '+value+' ①',color);tag(b,id+' '+value+' ②',color);
}
const names={
 '74LS163':['/CLR','CLK','A','B','C','D','ENP','GND','/LOAD','ENT','QD','QC','QB','QA','RCO','VCC'],
 '74LS20':['1A','1B','NC','1C','1D','1Y','GND','2Y','2A','2B','NC','2C','2D','VCC'],
 '74LS00':['1A','1B','1Y','2A','2B','2Y','GND','3Y','3A','3B','4Y','4A','4B','VCC'],
 'CD4511':['B','C','/LT','/BL','LE','D','A','VSS','e','d','c','b','a','g','f','VDD'],
 'SC56-11EWA':['e','d','K','c','DP','b','a','K','f','g']
};
function chip(id,model,role,k,x,color){
  const display=k===1, defs=names[model],n=defs.length;
  const pins=defs.map((pin,i)=>{
    const row=i<n/2?(display?'G':'F'):(display?'C':'E');
    const h=S(k,row,x+Math.min(i,n-1-i));
    return {h,pin,i:i+1};
  });
  chips.push({id,model,role,k,x,pins,color});
  for(const {h,pin,i} of pins){
    const prefix=i===1? id+' '+model+' '+role+' · 1':id+'.'+i;
    const unused=pin==='RCO'||pin==='NC'||pin==='DP'||(id==='U2'&&i===11)||(id==='U3'&&i===6)||(id==='U4'&&(i===3||i===6));
    tag(h,prefix+' '+pin+(unused&&pin!=='NC'?' 空':''),i===1?'#112a50':unused?'#64748b':color);
  }
}
chip('U1','74LS163','个位',3,43,'#116bbc');
chip('U2','74LS163','十位',3,12,'#116bbc');
chip('U3','74LS20','判59',3,21,'#7451ad');
chip('U4','74LS00','判9',3,35,'#7451ad');
chip('U5','CD4511','个位',2,46,'#047b70');
chip('U6','CD4511','十位',2,15,'#047b70');
chip('DS1','SC56-11EWA','个位',1,53,'#a04c1b');
chip('DS2','SC56-11EWA','十位',1,22,'#a04c1b');

// Each strip has an insulating break between projection columns 31 and 34.
for(let k=1;k<=4;k++){
  wire(plus(k,31),plus(k,34),'P'+k+' 正轨中点',red);
  wire(minus(k,31),minus(k,34),'P'+k+' 负轨中点',gnd);
  if(k===4)break;
  const x=k===2?5:3;
  wire(plus(k,x),plus(k+1,x),'P'+k+' → P'+(k+1)+' · +5V',red);
  wire(minus(k,x+1),minus(k+1,x+1),'P'+k+' → P'+(k+1)+' · GND',gnd);
}
tag(plus(3,7),'+5V 输入',red); tag(minus(3,7),'GND 输入',gnd);
tag(S(3,'I',13),'CLK ↑ 输入',clk);tag(minus(4,13),'CLK 共地',gnd);
tag(S(3,'I',12),'/RST · 接地复位',rst);tag(minus(4,12),'复位开关 GND',gnd);

for(const [i,k,x] of [[1,3,44],[2,3,13],[3,3,23],[4,3,36],[5,2,44],[6,2,13]]){
  part('C'+i,'100nF',plus(k,x),minus(k,x),'U'+i+' 电源去耦','#687685');
}
for(const [i,x] of [[1,43],[2,12]]){
  const u='U'+i;
  power(3,'A',x,3,true,u+'.16');
  power(3,'A',x+6,3,true,u+'.10 ENT');
  power(3,'J',x+7,4,false,u+'.8');
  H(3,'I',x+2,x+3,u+'.3–4 装入 0',gnd);
  for(let j=3;j<=5;j++)power(3,'J',x+j,4,false,u+'.'+(j+1)+' 装入 0');
}
power(3,'J',49,4,true,'U1.7 ENP');
H(3,'H',12,43,'/RST · U2.1 ↔ U1.1',rst);
H(3,'G',13,44,'CLK · U2.2 ↔ U1.2',clk);
part('R22','4.7kΩ',S(3,'J',12),plus(4,12),'同步复位上拉',rst);
power(3,'A',21,3,true,'U3.14');
power(3,'A',25,3,true,'U3.10 固定高');
for(const j of [21,22,24,25,27])power(3,'J',j,4,false,'U3.'+(j-20));
power(3,'A',35,3,true,'U4.14');
H(3,'C',35,37,'U4.12 固定高',red);
for(const j of [35,36,38,41])power(3,'J',j,4,false,'U4.'+(j-34));
H(3,'I',38,39,'U4.4–5 固定低',gnd);

// U4.8 = not(OA & OD). U4.11 = not(U4.8 & 1).
H(3,'B',45,39,'个位 QA → U4.10',bcd[0]);
H(3,'C',48,40,'个位 QD → U4.9',bcd[3]);
H(3,'A',41,36,'/9 · U4.8 → U4.13',n9);
H(3,'D',41,50,'/9 → U1.9 同步置零',n9);
H(3,'B',38,32,'进位 · U4.11 → 分接列',en);
H(3,'C',32,26,'进位 → U3.9',en);
wire(S(3,'E',32),S(3,'F',32),'进位 · 跨槽',en);
H(3,'I',32,18,'进位 → U2.7 ENP',en);
// U3.8 = not(TA & TC & 1 & carry).
H(3,'B',14,22,'十位 QA → U3.13',bcd[0]);
H(3,'C',16,23,'十位 QC → U3.12',bcd[2]);
H(3,'D',27,19,'/59 → U2.9 同步置零',n59);
// Twin BCD channels. The tens digit only needs A,B,C. D is tied low at U6.
for(const [i,c] of [[1,46],[2,15]]){
  const u='U'+(i+4),digit=i===1?'个位':'十位', r=i===1?15:19;
  const digitWire=(letter)=>digit+' '+letter;
  power(2,'A',c,2,true,u+'.16');
  power(2,'J',c+7,3,false,u+'.8');
  H(2,'G',c+2,c+3,u+'.3–4 /LT、/BL',red);
  power(2,'J',c+2,3,true,u+'.3–4');
  power(2,'J',c+4,3,false,u+'.5 LE');
  H(2,'I',c+6,c-1,digitWire('A · 译码输入'),bcd[0]);
  for(let j=0;j<3;j++){
    const x=c-1+j;
    wire(S(3,'A',x),S(2,'J',x),digitWire('Q'+'ABC'[j]+' → '+'ABC'[j]),bcd[j]);
  }
  if(i===1){
    H(3,'B',c+2,c+5,'个位 QD → 分接列',bcd[3]);
    wire(S(3,'A',c+5),S(2,'J',c+5),'个位 QD → D',bcd[3]);
  }else H(2,'G',c+4,c+5,'十位 D 固定低',gnd);
  for(const [j,row,off,to] of [[0,'H',6,12],[1,'H',0,-6],[2,'G',1,-5],[3,'G',5,13]]){
    if(j===3&&i===2)continue;
    part('R'+(r+j),'4.7kΩ',S(2,row,c+off),S(2,row,c+to),digitWire('ABCD'[j]+' 上拉'),bcd[j]);
    power(2,'J',c+to,3,true,'R'+(r+j)+' 上拉');
  }
  // Seven independent series resistors. C and G rows are six pitches apart.
  const ds='DS'+i;
  const segPart=(s,a,b)=>part('R'+(1+(i-1)*7+'abcdefg'.indexOf(s)),'680Ω',a,b,digitWire(s+' 段限流'),seg[s]);
  power(1,'A',c+9,1,false,ds+'.8 共阴');
  power(1,'J',c+9,2,false,ds+'.3 共阴');
  for(const [s,row,start,end] of [['f','A',8,1],['g','B',7,2],['a','A',10,14],['b','B',11,15]]){
    segPart(s,S(1,row,c+start),S(1,row,c+end));
    wire(S(1,'C',c+end),S(2,'A',c+end),digitWire(s+' 段'),seg[s]);
  }
  H(2,'D',c+3,c+14,digitWire('a 段输出'),seg.a);
  H(2,'C',c+4,c+15,digitWire('b 段输出'),seg.b);
  H(2,'B',c+5,c+10,digitWire('c 段输出'),seg.c);
  H(1,'I',c+6,c+8,digitWire('d 段输入'),seg.d);
  for(const [s,offset] of [['c',10],['d',6],['e',7]])
    segPart(s,S(1,'J',c+offset),S(2,'A',c+offset));
}
const doc=Project.validate({name,model:'UIB-68',version:1,wires,tags});
if(require.main===module){
  fs.writeFileSync(path.join(dir,'Mod60.json'),JSON.stringify(doc,null,2)+'\n');
  console.log(wires.length,'wires,',tags.length,'tags,',parts.length,'passives');
}
module.exports={doc,parts,chips,dir,S,P,plus,minus,leads};
