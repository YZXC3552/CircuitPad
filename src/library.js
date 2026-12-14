// Templates describe package geometry only. No part creates a direct connection.
const Library=(()=>{
  'use strict';
  const board=typeof module!=='undefined'&&module.exports?require('./model'):Board;
  const types={
    dip:{name:'DIP 芯片',prefix:'U',default:'DIP-16',values:['74LS163','74LS20','74LS00','CD4511'],label:'型号'},
    display:{name:'数码管',prefix:'DS',default:'SC56-11EWA',values:['SC56-11EWA','共阴数码管','共阳数码管'],label:'型号'},
    resistor:{name:'电阻',prefix:'R',default:'1kΩ',values:['100Ω','220Ω','330Ω','470Ω','680Ω','1kΩ','4.7kΩ','10kΩ','100kΩ'],label:'阻值'},
    capacitor:{name:'电容',prefix:'C',default:'100nF',values:['22pF','1nF','10nF','100nF','1μF','10μF','100μF'],label:'容值'},
    led:{name:'LED',prefix:'LED',default:'红色',values:['红色','绿色','蓝色','黄色','白色'],label:'颜色或型号'},
    diode:{name:'二极管',prefix:'D',default:'1N4148',values:['1N4148','1N4007','1N5819'],label:'型号'}
  };
  // Pin designations are in numerical order, starting at pin 1.
  const pinouts={
    '74LS163':'/CLR CLK A B C D ENP GND /LOAD ENT QD QC QB QA RCO VCC',
    '74LS20':'1A 1B NC 1C 1D 1Y GND 2Y 2A 2B NC 2C 2D VCC',
    '74LS00':'1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC',
    'CD4511':'B C /LT /BL LE D A VSS e d c b a g f VDD',
    'SC56-11EWA':'e d K c DP b a K f g'
  };
  const packageType=t=>t==='dip'||t==='display';
  function defaultNames(type,value){
    if(type==='diode'||type==='led')return ['A 阳极','K 阴极'];
    const key=value.toUpperCase().trim();
    if(!types[type].values.includes(key))return [];
    return pinouts[key]?.split(' ')||[];
  }
  function nextRef(parts,type){
    const base=types[type].prefix;
    const used=new Set(parts.map(p=>p.ref.toUpperCase()));
    let n=1;while(used.has(base+n))n++;
    return base+n;
  }
  function spec(part){
    if(part.type!=='dip')return types[part.type].name;
    const a=board.byId.get(part.a),b=board.byId.get(part.b);
    return 'DIP-'+(Math.abs(a.x-b.x)+1)*2+(a.y-b.y===6?' 宽':'');
  }
  // Snap the left column to the selected column, with the body spanning the channel.
  function snap(type,n,x,y,pitch=3){
    if(type==='dip'&&(!Number.isInteger(n)||n<4||n>40||n%2||(pitch!==3&&pitch!==6)))return null;
    const col=Math.round(x);
    const i=Math.round((y-10.5)/20),dy=y-i*20;
    if(i<0||i>2||dy<3||dy>18)return null;
    const display=type==='display',wide=display||pitch===6;
    const lower=wide?(dy>=10.5?14:13):12;
    const a=board.at(col,i*20+lower),b=board.at(col+(display?4:n/2-1),i*20+lower-(wide?6:3));
    return a&&b&&a.side===b.side?{a:a.id,b:b.id}:null;
  }
  function move(part,dx,dy){
    const a=board.byId.get(part.a),b=board.byId.get(part.b);
    if(packageType(part.type))return snap(part.type,2*(b.x-a.x+1),a.x+dx,(a.y+b.y)/2+dy,a.y-b.y);
    const A=board.at(a.x+dx,a.y+dy),B=board.at(b.x+dx,b.y+dy);
    return A&&B?{a:A.id,b:B.id}:null;
  }
  return {types,packageType,defaultNames,nextRef,spec,snap,move};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Library;
