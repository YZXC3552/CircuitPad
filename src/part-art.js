// Component artwork is drawn in hole pitches, centered on the footprint.
// Both the on-board drawing and the library thumbnails use the same geometry.
const PartArt = (() => {
  'use strict';

  const white='#ffffff', gold='#ffd866', dark='#111c2c';
  const digits={
    0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',
    7:'abc',8:'abcdefg',9:'abcdfg',A:'abcefg',B:'cdefg',C:'adef',
    D:'bcdeg',E:'adefg',F:'aefg','-':'g'
  };
  function fill(c,color,edge,weight=.05){
    c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=weight;c.stroke()}
  }
  function box(c,x,y,w,h,r,color,edge,weight){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(c,color,edge,weight);
  }
  function dot(c,x,y,r,color,edge,weight){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);fill(c,color,edge,weight);
  }
  function grad(c,x,y,X,Y,...stops){
    const g=c.createLinearGradient(x,y,X,Y);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g;
  }
  // Font sizes <1px are rounded by some engines. Scale larger glyphs instead.
  function text(c,s,x,y,size,color,maxWidth,compact=false){
    if(!s||maxWidth<=0)return;
    c.save();c.translate(x,y);c.scale(size/48,size/48);
    c.fillStyle=color;c.font='bold 48px "Segoe UI","Microsoft YaHei",Arial,sans-serif';
    const limit=maxWidth*48/size;
    if(compact&&c.measureText(s).width*.64>limit){
      // Keep both the family prefix and the distinguishing suffix legible.
      const chars=Array.from(s);
      for(let n=chars.length-2;n>=2;n--){
        const candidate=chars.slice(0,Math.floor(n/2)).join('')+'…'+chars.slice(-Math.ceil(n/2)).join('');
        s=candidate;
        if(c.measureText(s).width*.64<=limit)break;
      }
    }
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,0,-1,limit);
    c.restore();
  }

  function dip(c,n,part,numbers,icon,spanY=3){
    const l=(1-n)/2,dir=part.flip?-1:1;
    const left=-n/2+.035;
    // Widen the case at its center, keeping the lead and lettering sizes fixed.
    const extra=spanY===6?1.5:0;
    // Stamped leads and recessed plastic bevel.
    for(let i=0;i<n;i++){
      const x=l+i;
      const metal=grad(c,x-.24,0,x+.24,0,'#677180','#c6cdd6','#ffffff','#85919f');
      for(const y of [-1.76-extra,1.08+extra]){
        box(c,x-.24,y,.48,.68,.055,metal,'#657488',.055);
      }
    }
    box(c,left,-1.23-extra,n-.07,2.79+2*extra,.22,'#0b172744');
    box(c,left,-1.37-extra,n-.07,2.76+2*extra,.18,'#0a1424','#061123');
    box(c,left+.055,-1.325-extra,n-.18,2.56+2*extra,.13,grad(c,0,-1.3-extra,0,1.3+extra,'#36475c','#1a293e','#122033'));
    box(c,left+.15,-1.31-extra,n-.37,.055,.025,'#92abc576');
    // Place the semicircular notch on the pin-1 end without rotating the text.
    c.save();c.scale(dir,dir);
    c.beginPath();c.arc(left,0,.335,-Math.PI/2,Math.PI/2);
    fill(c,'#07101b','#a3afbd',.045);
    dot(c,l-.10,.91+extra,.158,gold,'#7b4f20',.03);
    c.restore();
    if(numbers){
      for(let i=0;i<n;i++){
        const x=(l+i)*dir;
        text(c,String(i+1),x+(i===0?.21*dir:0),dir*(.91+extra),.49,i===0?gold:'#ecf3ff',.91);
        text(c,String(2*n-i),x,-dir*(.91+extra),.49,'#d7e2f2',.91);
      }
    }
    const model=part.value||'DIP-'+n*2;
    const accent=/^CD/i.test(model)?'#008579':/^74(?:LS|HC|HCT)?(?:00|20)$/i.test(model)?'#7755b5':'#126dc8';
    if(icon){
      text(c,model,0,0,1.23,'#f5f9ff',n-1);
    }else if(extra){
      const badge=Math.min(n-.42,.6+part.ref.length*.49);
      box(c,-badge/2,-1.28,badge,1.07,.21,accent);
      text(c,part.ref,0,-.745,Math.min(.79,n*.29),white,badge-.19,true);
      text(c,model,0,.67,Math.min(1.13,n*.27),white,n-.48,true);
    }else if(n<5||part.ref.length>Math.floor(n*.65)||model.length>n*1.6){
      const h=numbers?.54:Math.min(.92,.26*n);
      text(c,part.ref,.12*dir,-h/2,h*.92,'#95d2ff',n-.68,true);
      text(c,model,.12*dir,h/2,h,white,n-.68,true);
    }else{
      const h=numbers?1:1.25;
      const groupWidth=Math.min(n-.99,Math.max(4,model.length*.56+part.ref.length*.44+1));
      const badge=Math.min(groupWidth*.35,.56+part.ref.length*.44);
      const start=(dir*.18-groupWidth)/2;
      box(c,start,-h/2,badge,h,.21,accent);
      text(c,part.ref,start+badge/2,0,h*.73,white,badge-.16);
      text(c,model,start+(groupWidth+badge+.21)/2,0,h*.89,'#f5f8ff',groupWidth-badge-.21);
    }
  }

  function display(c,part,numbers,icon){
    const digit=String(part.value||'').trim().toUpperCase();
    const lit=digits[digit]||digits[0],dir=part.flip?-1:1;
    box(c,-2.47,-3.48,4.94,7.25,.18,'#07132155');
    box(c,-2.47,-3.65,4.94,7.30,.18,'#0c1421','#0a1322');
    box(c,-2.39,-3.58,4.78,7.06,.14,grad(c,0,-3.5,0,3.5,'#273046','#171e2b','#1a202c'),'#414c5d');
    for(let i=0;numbers&&i<5;i++){
      const x=dir*(i-2);
      text(c,String(10-i),x,-dir*3.07,.49,'#dbe2ed',.9);
      text(c,String(1+i),x,dir*3.07,.49,i===0?gold:'#dbe2ed',.9);
    }
    function bar(name,x,y,angle,len){
      const r=len/2;
      c.save();c.translate(x,y);c.rotate(angle);
      c.beginPath();c.moveTo(-r,0);c.lineTo(-r+.22,-.22);
      c.lineTo(r-.22,-.22);c.lineTo(r,0);c.lineTo(r-.22,.22);c.lineTo(-r+.22,.22);
      c.closePath();fill(c,lit.includes(name)?'#ff513f':'#4a343b');
      c.restore();
    }
    c.save();c.scale(dir,dir);c.transform(1,0,-.06,1,0,0);
    bar('a',0,-2.19,0,2.46);bar('g',0,0,0,2.46);bar('d',0,2.19,0,2.46);
    bar('f',-1.31,-1.1,Math.PI/2,2.03);bar('b',1.31,-1.1,Math.PI/2,2.03);
    bar('e',-1.31,1.1,Math.PI/2,2.03);bar('c',1.31,1.1,Math.PI/2,2.03);
    dot(c,2.06,2.03,.205,'#793331');c.restore();
    if(!numbers&&!icon)text(c,part.ref,0,dir*2.99,.75,'#dbe5f8',3.8);
  }

  function leads(c,len,icon){
    box(c,-len/2,-.12,len,.24,.09,'#455569');
    box(c,-len/2,-.06,len,.115,.05,'#dbe5ec');
    if(!icon)for(const x of [-len/2,len/2]){
      dot(c,x,0,.295,'#283b52');dot(c,x,0,.172,'#f4f7fa');
    }
  }
  function resistor(c,len,part,icon){
    const w=Math.min(2.7,Math.max(.89,len-.6)),kilo=/[kM兆千]/.test(part.value);
    const edge=kilo?'#316684':'#9a5529',tint=kilo?'#aee3fe':'#f9d59f';
    const body=grad(c,0,-.39,0,.39,tint,'#fffdf7',tint);
    box(c,-w/2,-.32,w,.81,.17,'#21385542');
    box(c,-w/2,-.39,w,.78,.17,body,edge,.072);
    if(icon){
      ['#994525','#20232c','#ef7029','#c29430'].forEach((color,i)=>{
        box(c,[-.91,-.54,-.17,.72][i],-.38,.165,.76,0,color);
      });
    }else{
      for(const dx of [-1,1])box(c,w*dx*.41-w*.031,-.36,w*.062,.72,0,edge);
      text(c,part.ref,0,0,.56,dark,w*.69);
    }
  }
  function ceramic(c,len,part){
    const w=Math.min(1.72,len-.07);
    box(c,-w/2,-.26,w,.7,.21,'#512e0844');
    box(c,-w/2,-.38,w,.76,.22,grad(c,0,-.37,0,.37,'#ffda66','#f7a726','#e7801a'),'#a55813');
    text(c,part.ref,0,0,.49,'#4c270c',w-.09);
  }
  function diode(c,len,part,cathode,icon){
    const w=Math.min(2.57,Math.max(.88,len-.58));
    box(c,-w/2,-.35,w,.82,.13,'#1c284045');
    box(c,-w/2,-.41,w,.82,.14,grad(c,0,-.41,0,.41,'#131e32','#485566','#202e40','#111725'),'#111726');
    box(c,cathode*w*.32-w*.06,-.4,w*.12,.8,0,'#d6e1e9');
    if(!icon)text(c,part.ref,-cathode*w*.09,0,.5,white,w*.6);
  }
  function led(c,len,part,cathode){
    const value=part.value||'';
    const [color,rim]=/绿|green/i.test(value)?['#0cba74','#005b40']
      :/蓝|blue/i.test(value)?['#286cf0','#163070']
      :/黄|yellow/i.test(value)?['#f6ac14','#a64c12']
      :/白|white/i.test(value)?['#f6fbff','#7898ae']:['#f33240','#842235'];
    const g=c.createRadialGradient(-.13,-.13,.01,0,0,.44);
    g.addColorStop(0,white);g.addColorStop(.42,color);g.addColorStop(1,rim);
    dot(c,0,0,.47,white,'#39485e');dot(c,0,0,.417,g);
    dot(c,-.13,-.15,.082,white);
    // Pin 1 is the anode. Retain the polarity mark even for adjacent holes.
    const x=-cathode*len/2;
    dot(c,x,0,.289,'#263753','#f8fbff');
    box(c,x-.177,-.05,.354,.10,.012,white);
    box(c,x-.05,-.177,.10,.354,.012,white);
  }
  function highlight(c,w,h,p,options){
    const color=options.invalid?'#ec3544':options.ghost?'#00a378':'#1469ff';
    const stroke=Math.max(.071,1.75/p);
    box(c,-w/2-.14,-h/2-.14,w+.28,h+.28,.28,color+'1c',color,stroke);
  }
  function draw(c,view,part,options={}){
    const a=Board.byId.get(part.a),b=Board.byId.get(part.b);
    if(!a||!b)return;
    const {ox,oy,p,width,height}=view;
    const x=ox+p*(a.x+b.x)/2,y=oy+p*(a.y+b.y)/2;
    const dx=b.x-a.x,dy=b.y-a.y,spanX=Math.abs(dx),spanY=Math.abs(dy);
    if(x+p*(spanX/2+1)<0||y+p*(spanY/2+1)<0||x-p*(spanX/2+1)>width||y-p*(spanY/2+1)>height)return;
    const numbers=options.numbers!==false&&p>=10;
    const mark=options.focus||options.ghost||options.invalid;
    const chip=part.type==='dip',screen=part.type==='display';
    if(!chip&&!screen&&dx&&dy){
      // Invalid two-pin previews must not suggest a diagonal placement.
      c.save();
      if(options.invalid)for(const h of [a,b]){
        dot(c,ox+p*h.x,oy+p*h.y,p*.46,'#f13a4638','#e42e3a',1.8);
      }
      c.restore();
      return;
    }
    c.save();c.translate(x,y);c.scale(p,p);
    if(options.ghost)c.globalAlpha*=.76;
    if(chip||screen){
      if(chip)dip(c,spanX+1,part,numbers,false,spanY);
      else display(c,part,numbers,false);
      if(mark)highlight(c,spanX+1,chip?spanY+.54:7.36,p,options);
    }else{
      // The local x-axis always runs left to right or bottom to top. Only the
      // polarity markings change when the order of the two leads is reversed.
      if(!dx)c.rotate(-Math.PI/2);
      const len=spanX+spanY,cathode=(part.flip?-1:1)*Math.sign(dx||-dy);
      leads(c,len,false);
      if(part.type==='resistor')resistor(c,len,part,false);
      if(part.type==='capacitor'){
        if(!dx&&len===1){c.rotate(Math.PI/2);ceramic(c,len,part);c.rotate(-Math.PI/2)}
        else ceramic(c,len,part);
      }
      if(part.type==='diode')diode(c,len,part,cathode,false);
      if(part.type==='led')led(c,len,part,cathode);
      if(mark)highlight(c,len+.64,1,p,options);
    }
    c.restore();
  }
  function icon(c,width,height,type){
    c.save();c.clearRect(0,0,width,height);c.translate(width/2,height/2);
    const w=width*.89,h=height*.87;
    function scale(x,y){const s=Math.min(w/x,h/y);c.scale(s,s)}
    if(type==='dip'){
      scale(7.25,3.8);dip(c,7,{value:'DIP'},false,true);
    }else if(type==='display'){
      scale(5.2,7.7);display(c,{value:'8'},false,true);
    }else if(type==='resistor'||type==='diode'){
      scale(4.85,1.25);leads(c,4.8,true);
      if(type==='resistor')resistor(c,4.8,{},true);
      else diode(c,4.8,{},1,true);
    }else if(type==='capacitor'||type==='led'){
      scale(2.35,3.34);
      for(const x of [-.46,.46])box(c,x-.088,-.17,.176,1.72,.045,'#7d8a9d');
      if(type==='capacitor'){
        box(c,-1.07,-1.49,2.14,1.92,.42,grad(c,0,-1.5,0,.45,'#ffda66','#f8ad29','#dc6e16'),'#aa5a13',.083);
        text(c,'104',0,-.49,.67,'#623209',1.75);
      }else{
        const lens=grad(c,-.94,0,.94,0,'#ef1a2f','#ff6670','#fb3141','#c90928');
        box(c,-.89,-1.58,1.78,1.95,[.89,.89,.13,.13],lens,'#a71e30',.07);
        box(c,-1.06,.18,2.12,.35,.105,lens,'#b61831',.07);
        box(c,-.56,-1.16,.27,.85,.135,'#fffb');
      }
    }
    c.restore();
  }
  return {draw,icon};
})();
