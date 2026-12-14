// The illustration uses exactly the socket coordinates of the exported JSON.
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {createCanvas}=require('@napi-rs/canvas');
const {parts,chips,dir}=require('./layout');
const Board=require('../src/model');
const Project=require('../src/project');
const doc=Project.validate(JSON.parse(fs.readFileSync(path.join(dir,'Mod60.json'),'utf8')));
const Render=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/draw.js'),'utf8')+'\nRender;',
  {Board,document:{createElement:()=>createCanvas(1,1)}});
const pitch=48,W=76,H=92,ox=6.5,oy=13.5;
const canvas=createCanvas(W*pitch,H*pitch),c=canvas.getContext('2d');
const ink='#162941',steel='#526882',blue='#1e55ae',green='#008171',white='#ffffff';
const hole=id=>Board.byId.get(id),at=id=>[hole(id).x,hole(id).y];
const view={ox:ox*pitch,oy:oy*pitch,p:pitch,width:W*pitch,height:H*pitch};
function box(x,y,w,h,r,color,stroke,width=.055){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function dot(x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
}
function line(x,y,X,Y,color,l=.09){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=l;c.lineCap='round';c.strokeStyle=color;c.stroke();
}
function label(s,x,y,f,color=ink,align='left',weight=600,limit){
  // Use normal-sized glyphs for canvas backends with integer font metrics.
  c.save();c.translate(x,y);c.scale(1/pitch,1/pitch);
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
  c.font=weight+' '+(f*pitch)+'px "Microsoft YaHei","Segoe UI",sans-serif';
  if(limit)c.fillText(s,0,0,limit*pitch);else c.fillText(s,0,0);c.restore();
}
function grad(x,y,X,Y,a,b){
  const g=c.createLinearGradient(x,y,X,Y);g.addColorStop(0,a);g.addColorStop(1,b);return g;
}
function shadow(depth=.16){c.shadowColor='#0b213d44';c.shadowOffsetY=depth*pitch;c.shadowBlur=.16*pitch}
function noShadow(){c.shadowColor='transparent';c.shadowOffsetY=0;c.shadowBlur=0}
function dip(ch){
  const n=ch.pins.length,n1=n/2;
  const [x,y]=at(ch.pins[0].h);
  c.save();c.translate(x,y);
  for(let j=0;j<n1;j++){
    const metal=grad(j-.25,0,j+.25,0,'#7f8a99','#eef2f1');
    box(j-.22,-3.21,.44,.72,.045,metal,'#667686');
    box(j-.22,-.5,.44,.72,.045,metal,'#667686');
  }
  shadow();box(-.47,-2.86,n1-.06,2.72,.17,'#0b1628');noShadow();
  box(-.43,-2.84,n1-.14,2.55,.15,grad(0,-3,0,-.35,'#354860','#152336'),'#132033');
  dot(-.45,-1.52,.36,'#ced2d2');dot(-.43,-1.52,.30,'#0b1323');
  dot(.015,-.55,.145,'#ffce61');
  const center=(n1-1)/2;
  box(center-2.77,-2.07,1.4,1.06,.23,ch.color);
  label(ch.id,center-2.07,-1.56,.71,white,'center',700);
  label(ch.model,center+.78,-1.55,.88,'#f2f7ff','center',700,3.9);
  for(let j=0;j<n1;j++){
    label(''+(n-j),j,-2.494,.48,'#c9dcf3','center',600);
    label(''+(j+1),j+(j===0?.27:0),-.657,.49,j===0?'#ffde7f':'#d5e3f4','center',600);
  }
  c.restore();
}
function seven(ch){
  const [x,y]=at(ch.pins[0].h);
  c.save();c.translate(x,y-6);
  shadow(.22);box(-.5,-.74,5,7.48,.17,'#101928');noShadow();
  box(-.45,-.72,4.9,7.25,.14,'#273244','#0e1829');
  box(-.32,-.53,4.64,6.84,.1,'#1a202c');
  for(let i=0;i<5;i++){
    label(''+(10-i),i,-.11,.45,'#ccd5df','center');
    label(''+(1+i),i,5.86,.45,i===0?'#f9d87b':'#ccd5df','center');
  }
  function segment(x,y,angle,len,on=true){
    c.save();c.translate(x,y);c.rotate(angle);
    c.beginPath();c.moveTo(-len/2,0);c.lineTo(.22-len/2,-.22);c.lineTo(len/2-.22,-.22);c.lineTo(len/2,0);
    c.lineTo(len/2-.22,.22);c.lineTo(-len/2+.22,.22);c.closePath();c.fillStyle=on?'#ff5947':'#423136';c.fill();c.restore();
  }
  c.save();c.translate(2,2.92);c.transform(1,0,-.06,1,0,0);
  for(let i=-1;i<=1;i++)segment(0,i*2.22,0,2.42,i!==0);
  for(const dx of [-1.3,1.3])for(const dy of [-1.11,1.11])segment(dx,dy,Math.PI/2,2.02);
  c.restore();dot(3.83,5.05,.18,'#673434');
  c.restore();
}
function passive(part){
  let [x,y]=at(part.a),[X,Y]=at(part.b);
  const vertical=x===X,cap=part.id[0]==='C';
  line(x,y,X,Y,'#32485f',.21);line(x,y,X,Y,'#cdd7da',.10);
  for(const [a,b] of [[x,y],[X,Y]]){
    dot(a,b,.277,'#1d2f46');dot(a,b,.17,'#f1f5fa');
  }
  c.save();c.translate((x+X)/2,(y+Y)/2);
  if(cap){
    shadow(.07);box(-.48,-.335,.96,.67,.22,'#e48a1c','#a66019');noShadow();
    label(part.id,0,-.018,.43,white,'center',700);
  } else {
    if(vertical)c.rotate(-Math.PI/2);
    const fixed=part.value==='680Ω';
    const shade=fixed?'#f9d18e':'#a7def7';
    const body=grad(0,-.36,0,.4,white,shade);
    const edge=fixed?'#995526':'#28688b';
    shadow(.065);box(-1.34,-.384,2.68,.768,.19,body,edge);noShadow();
    for(const dx of [-1.1,1.1])box(dx-.083,-.36,.166,.72,0,edge);
    label(part.id,0,-.02,.53,'#172940','center',700,1.84);
  }
  c.restore();
}
function port(id,title,px,py,color,side=-1,w=4.76){
  const [x,y]=at(id);
  const edge=px-side*w/2;
  line(x,y,edge,py,white,.21);line(x,y,edge,py,color,.09);
  dot(x,y,.4,white);dot(x,y,.31,color);dot(x,y,.12,white);
  box(px-w/2,py-.59,w,1.18,.22,color);
  label(title,px,py-.022,.67,white,'center',700,w-.34);
}
c.scale(pitch,pitch);
box(0,0,W,H,0,'#f2f5fa');
box(2,1.48,1.02,2.29,.18,blue);
label('模 60 计数器',3.7,2.48,2.13,ink);
label('00 到 59 同步循环',18.8,2.71,1.17,steel);
label('CircuitPad   /   UIB-68',74,2.58,1.55,blue,'right');
label('正面视图    ·    只使用左板    ·    六片 IC 缺口均朝左，金色圆点标出 1 脚',2,5.58,1.01,steel,'left',500);
label('104 根直线    /    22 只电阻    /    6 只电容',74,5.58,.92,steel,'right',500);
shadow(.28);box(2,7.4,72,70.9,1.05,'#233e72');noShadow();
label('L     左板',3.6,9.43,1.28,white);
label('十位   DS2',ox+23,9.43,1.21,white,'center');
label('个位   DS1',ox+54,9.43,1.21,white,'center');
c.save();c.beginPath();c.rect(ox-4.36,oy-1.92,69.94,65.01);c.clip();
c.scale(1/pitch,1/pitch);
Render.surface(c,view,{numbers:true});
Render.overlay(c,view,doc,{opts:{wires:true,tags:false},nets:Board.network(doc.wires)});
c.restore();
c.save();c.translate(ox,oy);
for(const ch of chips)ch.k===1?seven(ch):dip(ch);
for(const part of parts)passive(part);
port('LP3-+07','+5 V',6.15,37.95,'#ce3540',0,2.7);
port('LP3--07','GND',6.68,42.89,'#283b57',0,2.7);
port('L3-I12','/RST',7,53.26,'#c55917');
port('L3-I13','CLK ↑',7,56.55,'#037daa');
port('LP4--12','复位地',7,59.68,'#283b57');
port('LP4--13','时钟地',7,62.26,'#283b57');
c.restore();
box(2,79.7,72,10.76,.68,white,'#dce4ee');
const blocks=[
  [3.4,blue,'01    显示与限流',['SC56-11EWA 共阴极，DP 朝右下','R1–R14    680 Ω，每段各一只','R15–R21    4.7 kΩ，BCD 上拉']],
  [27.4,green,'02    时钟与供电',['+5 V  接 LP3-+07，地接 LP3--07','时钟接 L3-I13，与电源共地','C1–C6    100 nF，电源去耦']],
  [51.4,'#ae4815','03    上电与复位',['R22    4.7 kΩ，复位端上拉','L3-I12 接地，送一个时钟上升沿','确认 00 后释放，再继续计数']]
];
for(const [x,color,title,lines] of blocks){
  if(x>10)line(x-1.4,81.08,x-1.4,89.1,'#dae2ed',.055);
  label(title,x,81.73,1.12,color);
  for(let i=0;i<lines.length;i++)label(lines[i],x,84.09+i*2.01,.91,ink,'left',500,21.2);
}
fs.writeFileSync(path.join(dir,'Mod60.png'),canvas.toBuffer('image/png'));
if(process.argv.includes('--preview')){
  const thumb=createCanvas(1292,1564);
  thumb.getContext('2d').drawImage(canvas,0,0,1292,1564);
  process.stdout.write(thumb.toBuffer('image/png').toString('base64'));
}
