// All physical coordinates below are in pitches. Screen-space text and handles
// are kept large enough to read even when the full board is in view.
const Render = (() => {
  'use strict';
  const area = {x:-4.5, y:-6.5, w:140, h:72};
  const clip = (n, lo, hi) => Math.min(hi, Math.max(lo,n));
  const hole = id => Board.byId.get(id);
  function rect(c,x,y,w,h,r,fill) {
    if (r) {c.beginPath(); c.roundRect(x,y,w,h,r)}
    c.fillStyle=fill;
    if(r) c.fill(); else c.fillRect(x,y,w,h);
  }
  function dot(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fillStyle=fill; c.fill();
  }
  function line(c,a,b,width,color) {
    c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(b.x,b.y);
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function gradient(c,x,y,X,Y,...stops) {
    const g=c.createLinearGradient(x,y,X,Y);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function screw(c,x,y,theta) {
    c.save(); c.translate(x,y); c.rotate(theta);
    dot(c,0,.07,.84,'#102760');
    dot(c,0,-.03,.74,gradient(c,-.4,-.7,.35,.65,'#fff','#b3bccc','#64738b','#e1e6ed'));
    dot(c,0,-.03,.58,gradient(c,.52,-.5,-.5,.48,'#7e8b9e','#e8eff5','#96a4b5'));
    rect(c,-.1,-.46,.2,.84,.04,'#435066');
    rect(c,-.42,-.14,.84,.2,.04,'#435066');
    c.restore();
  }
  function section(c,x,side,show) {
    const l=x-2.4, w=67.8, red='#e65f64', blue='#4583df';
    const ink='#68727e';
    c.textAlign='center'; c.textBaseline='middle';
    for(let i=0;i<4;i++){
      const y=i*20;
      const top=y-1.8;
      rect(c,l,top,w,4.72,.18,gradient(c,l,top,l,top+4.72,'#ffffff','#f4f3f0','#eeeee9','#fafaf7'));
      rect(c,l+.12,y+2.76,w-.24,.13,0,'#c1c4c2');
      for (const d of [0,31]){
        // The two clearly visible breaks coincide with the insulated bus clips.
        rect(c,x+1.35+d,y-1.03,29.3,.145,.05,red);
        rect(c,x+1.35+d,y+1.88,29.3,.145,.05,blue);
      }
      for (const dx of [.1,62.9]) {
        c.font='bold 1.42px Arial';
        c.fillStyle=red; c.fillText('+',x+dx,y-.19);
        c.fillStyle=blue; c.fillText('−',x+dx,y+1.28);
      }
      if(show){
        c.font='bold .96px Arial'; c.fillStyle=ink;
        c.fillText('P'+(i+1),l+1.02,y+.55);
        c.fillText('P'+(i+1),l+w-1.02,y+.55);
      }
      if(i===3) break;
      rect(c,l,y+2.91,w,15.29,.13,gradient(c,0,y+2.91,0,y+18.2,'#fafaf7','#efefec','#f8f8f5','#efefec','#fafaf7'));
      rect(c,l+.04,y+3.02,w-.08,.14,0,'#fff');
      rect(c,l+.04,y+17.99,w-.08,.2,0,'#c5c7c5');
      // Recessed DIP channel with a highlight on the bottom lip.
      rect(c,l+.03,y+9.94,w-.06,1.16,.12,gradient(c,0,y+9.94,0,y+11.1,'#9b9e9e','#c5c6c2','#dcdedb','#ecece6','#babdbb'));
      rect(c,l+.05,y+11.1,w-.1,.14,0,'white');
      for(let dx=3;dx<62;dx+=8){
        rect(c,x+dx-.64,y+10.15,1.27,.6,.08,'#b1b4b14d');
      }
      if(!show)continue;
      c.fillStyle=ink; c.font='600 1.02px Arial';
      for(let col=1;col<=64;col++){
        if(col!==1&&col!==64&&col%5)continue;
        c.fillText(String(col),x+col-1,y+3.86);
        c.fillText(String(col),x+col-1,y+17.19);
      }
      c.font='bold .91px Arial';
      for(let j=0;j<10;j++){
        const row='ABCDEFGHIJ'[j], py=y+5.05+j+(j>=5?2:0);
        c.fillText(row,x-1.33,py);
        c.fillText(row,x+64.33,py);
      }
      c.fillStyle='#eef5ff'; c.font='bold 1.27px Arial';
      c.save(); c.translate(side==='L'?-3.43:134.43,y+10.5);
      c.rotate(-Math.PI/2); c.fillText(side+(i+1),0,0); c.restore();
    }
  }
  function surface(c,view,opts) {
    const {p,ox,oy,width,height}=view;
    const {x,y,w,h}=area;
    c.save(); c.translate(ox,oy); c.scale(p,p);
    const dpr=c.getTransform().a/p;
    c.shadowColor='#162c572d'; c.shadowOffsetY=1.4*p*dpr; c.shadowBlur=2.8*p*dpr;
    rect(c,x,y+.36,w,h,1.65,'#162e60');
    c.shadowColor='#0000';
    rect(c,x,y,w,h,1.65,gradient(c,0,y,0,y+h,'#375690','#233f79','#24427b','#1d3870'));
    c.strokeStyle='#122d61'; c.lineWidth=.11; c.stroke();
    rect(c,x+.2,y+.18,w-.4,h-.47,1.46,gradient(c,x,y,x+w,y+h,'#ffffff12','#fff0','#00000012'));
    c.strokeStyle='#ffffff36'; c.lineWidth=.12; c.stroke();
    rect(c,-2.64,-2.02,136.28,65.18,.33,'#152e5f');
    rect(c,-2.51,-1.9,136.02,64.9,.23,'#8c929a');
    rect(c,65.4,-1.86,.2,64.8,0,'#777f8e');
    c.fillStyle='#f6faff'; c.textBaseline='middle'; c.textAlign='left';
    c.font='bold 2.2px Arial'; c.fillText('UIB-68',.45,-4.03);
    rect(c,9.25,-5,.1,1.8,0,'#ffffff65');
    c.font='600 1.34px Arial';
    c.fillStyle='#e2ebff';
    const spaced=(s,x,gap)=>{
      for(const ch of s){c.fillText(ch,x,-4.06);x+=c.measureText(ch).width+gap}
    };
    spaced('UNIVERSAL INTERFACE BREADBOARD',11,.125);
    c.textAlign='right';c.fillStyle='#dfeafe';c.font='bold 1.43px Arial';
    c.fillText('4,640 TIE POINTS',125.1,-4.04);
    c.save(); c.translate(126.5,-5); c.transform(1,0,-.36,1,0,0);
    for(let i=0;i<4;i++)rect(c,1.32*i,0,.82,1.78,0,['#93b5ee','#afcdfa','#d4e4ff','#f3f8ff'][i]);
    c.restore();
    for(const sx of [-2.25,133.25]){
      screw(c,sx,-4.15,sx*.15);
      screw(c,sx,64.12,sx*.22);
    }
    section(c,0,'L',opts.numbers); section(c,68,'R',opts.numbers);
    if(opts.clips){
      c.lineCap='round';
      for(const group of Board.groups.values()){
        const first=group[0],last=group.at(-1);
        line(c,first,last,.85,first.kind==='rail'?'#e7a63a87':'#56b9be65');
      }
    }
    // Socket bevels are stamped from a single high-resolution tile.
    const tile=document.createElement('canvas'); tile.width=tile.height=64;
    const t=tile.getContext('2d');
    rect(t,7,9,50,50,6,'#fff');
    rect(t,7,6,50,49,7,gradient(t,16,6,36,54,'#7e8388','#a7a7a4','#c9c9c5'));
    rect(t,13,13,38,38,4,gradient(t,0,14,0,52,'#242831','#4a4b4a','#646562'));
    rect(t,18,17,28,26,2,'#252930');
    const minX=-ox/p-1,maxX=(width-ox)/p+1,minY=-oy/p-1,maxY=(height-oy)/p+1;
    for(const a of Board.holes){
      if(a.x<minX||a.x>maxX||a.y<minY||a.y>maxY)continue;
      c.drawImage(tile,a.x-.418,a.y-.418,.836,.836);
    }
    c.restore();
  }

  function wire(c,a,b,color,w,focus=false){
    const hor=a.y===b.y;
    c.save(); c.lineCap='round';
    if(focus){
      line(c,a,b,w+5,'#fff');
      line(c,a,b,w+3,'#3f8dff');
    }
    c.shadowOffsetY=w*.25; c.shadowBlur=w*.45; c.shadowColor='#16223e63';
    line(c,a,b,w*1.06,'#2634449e');
    c.shadowColor='transparent'; line(c,a,b,w,color);
    const r=w*.5, x=a.x,y=a.y;
    line(c,a,b,w,gradient(c,hor?x:x-r,hor?y-r:y,hor?x:x+r,hor?y+r:y,'#0001','#ffffff48','#ffffff06','#00000010','#00000048'));
    for (const q of [a,b]) {
      dot(c,q.x,q.y,w*.85,'#15264487');
      dot(c,q.x,q.y,w*.78,'white');
      dot(c,q.x,q.y,w*.62,color);
      dot(c,q.x,q.y,w*.26,'#fffffff7');
    }
    c.restore();
  }
  function screen(view,a){
    return {x:view.ox+view.p*a.x,y:view.oy+view.p*a.y};
  }
  function labelColor(color) {
    const n=parseInt(color.slice(1),16);
    return ((n>>16)*.299+((n>>8)&255)*.587+(n&255)*.114)>162?'#14213b':'#fff';
  }
  // Place callouts in free space around each anchor without moving the anchor.
  function tags(c,view,doc,w,boxes,focus,state) {
    const {p,width,height}=view;
    const font=clip(p*1.38,12,24), ht=font*1.85;
    const data=doc.tags;
    const obstacles=[];
    if(optsParts(state))for(const part of doc.parts||[]){
      const a=screen(view,hole(part.a)),b=screen(view,hole(part.b));
      obstacles.push({x:Math.min(a.x,b.x)-p*.5,y:Math.min(a.y,b.y)-p*.5,
        w:Math.abs(a.x-b.x)+p,h:Math.abs(a.y-b.y)+p,part:true});
    }
    if(state.opts.wires)for(const item of doc.wires){
      const a=screen(view,hole(item.a)),b=screen(view,hole(item.b));
      obstacles.push({x:Math.min(a.x,b.x)-w,y:Math.min(a.y,b.y)-w,
        w:Math.abs(a.x-b.x)+2*w,h:Math.abs(a.y-b.y)+2*w});
    }
    if(data.length<250)for(const item of data){
      const q=screen(view,hole(item.hole));
      obstacles.push({x:q.x-w,y:q.y-w,w:w*2,h:w*2});
    }
    const intersects=(b,left,top,tw,gap)=>b.x<left+tw+gap&&b.x+b.w>left-gap&&b.y<top+ht+gap&&b.y+b.h>top-gap;
    c.save(); c.font=`600 ${font}px "Segoe UI","Microsoft YaHei",sans-serif`;
    c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
    for(const tag of data){
      const {x,y}=screen(view,hole(tag.hole));
      if(x<0||y<0||x>width||y>height) continue;
      const limit=Math.min(width-14,font*20);
      let title=tag.label;
      if(c.measureText(title).width>limit-font){
        while(title.length&&c.measureText(title+'…').width>limit-font)title=title.slice(0,-1);
        title+='…';
      }
      const tw=c.measureText(title).width+font*1.24;
      const stem=Math.max(w*1.2,font*.68);
      let box, fallback, best=Infinity;
      const levels=data.length<65?[0,1,2,3]:[0];
      search:for(const level of levels)for(const off of [0,1,-1,2,-2,3,-3]){
        for(const side of [-1,1]){
          const left=clip(x-tw/2+off*(tw*.5+font*.9),3,width-3-tw);
          const top=(side===-1?y-stem-ht:y+stem)+level*side*(ht+4);
          if(top<2||top+ht>height-2) continue;
          if(boxes.some(b=>intersects(b,left,top,tw,3)))continue;
          const candidate={x:left,y:top,w:tw,h:ht,tag,side};
          // A short leader over a few wires is preferable to concealing an IC.
          let cost=0;
          for(const b of obstacles){
            if(!intersects(b,left,top,tw,0))continue;
            cost+=b.part?100:1;
            if(cost>=best)break;
          }
          if(!cost){box=candidate;break search}
          if(cost<best){best=cost;fallback=candidate}
        }
      }
      box ||= fallback;
      if(!box)box={x:clip(x-tw/2,2,width-2-tw),y:clip(y-stem-ht,2,height-ht-2),w:tw,h:ht,tag,side:-1};
      boxes.push(box);
      const tx=clip(x,box.x+6,box.x+tw-6),ty=box.y+(box.side<0?ht:0);
      c.save();
      // Uncover the actual socket the user is pointing at while placing a wire.
      if((state.mode==='connect'||state.mode==='parts')&&state.hover){
        const q=screen(view,state.hover);
        if(intersects(box,q.x,q.y,0,0)&&q.y>=box.y)c.globalAlpha=.16;
      }
      c.shadowColor='#0e234826';c.shadowOffsetY=2;c.shadowBlur=5;
      rect(c,box.x,box.y,tw,ht,font*.45,tag.color);
      c.shadowColor='#0000';
      if(focus===tag){c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}
      if(Math.abs(tx-x)<font*.6&&Math.abs(ty-y)<stem+1){
        c.beginPath(); c.moveTo(tx-font*.36,ty+box.side);
        c.lineTo(tx+font*.36,ty+box.side);c.lineTo(x,y+box.side*w*.42);
        c.fillStyle=tag.color;c.fill();
      }else{
        line(c,{x:tx,y:ty},{x,y},font*.15,tag.color);
      }
      dot(c,x,y,w*.86,'#fff');dot(c,x,y,w*.65,tag.color);dot(c,x,y,w*.25,'#fff');
      c.fillStyle=labelColor(tag.color);c.fillText(title,box.x+tw/2,box.y+ht*.51);
      c.restore();
    }
    c.restore();
  }
  function optsParts(state){return state.opts.parts!==false}
  function overlay(c,v,doc,state){
    const {p}=v;
    const point=a=>screen(v,a);
    const {focus,hover,start,mode,opts,color,nets}=state;
    const focusHole=focus?.type?state.pin:focus?hole(focus.a||focus.hole):hover;
    const boxes=[];
    const w=clip((doc.parts?.length ? .48 : .68)*p,3.25,18);
    c.save();c.lineCap='round';
    let linked=[];
    if(focusHole&&!start){
      linked=nets.get(focusHole.group);
      for(const g of linked){
        const group=Board.groups.get(g),first=point(group[0]),last=point(group.at(-1));
        line(c,first,last,p*1.12+2,'#377bff55');
        line(c,first,last,p*.8,'#92e3ffad');
        for(const h of group){
          const q=point(h);dot(c,q.x,q.y,p*.235,'#175cb2');
        }
      }
    }
    if(start){
      c.save(); c.strokeStyle='#265dea';c.setLineDash([4,4]);
      for(const [dx,dy] of [[1,0],[0,1]]){
        const a=point({x:dx?0:start.x,y:dy?0:start.y}),b=point({x:dx?131:start.x,y:dy?61:start.y});
        line(c,a,b,1.3,'#235ff4b8');
      }
      c.restore();
      for(const h of Board.holes)if(h.x===start.x||h.y===start.y)
        dot(c,point(h).x,point(h).y,p*.4,'#236af265');
    }
    if(opts.wires){
      for (const item of doc.wires){
        const a=hole(item.a),b=hole(item.b);
        if(focus===item)continue;
        if(linked.includes(a.group))line(c,point(a),point(b),w+3,'#65bdff');
        wire(c,point(a),point(b),item.color,w);
      }
      if(focus?.a&&!focus.type)wire(c,point(hole(focus.a)),point(hole(focus.b)),focus.color,w,true);
    }
    if(optsParts(state))for(const part of doc.parts||[]){
      if(state.ghost&&part===state.moving)continue;
      PartArt.draw(c,v,part,{focus:focus===part,numbers:opts.pins});
    }
    if(opts.tags)tags(c,v,doc,w,boxes,focus,state);
    if(start){
      const a=point(start);
      if(mode==='connect'&&Board.measure(start,hover)&&!state.blocked){
        c.save();c.globalAlpha=.77;
        wire(c,a,point(hover),color,w); c.restore();
      }
      dot(c,a.x,a.y,w*1.25,'#fff'); dot(c,a.x,a.y,w,mode==='parts'?'#265dea':color); dot(c,a.x,a.y,w*.42,'#fff');
    }
    if(state.ghost){
      PartArt.draw(c,v,state.ghost,{ghost:true,invalid:!!state.blocked,numbers:true});
    }else if(state.pin||hover && (!focus||start||mode==='tag')){
      const q=point(state.pin||hover),r=Math.max(4.2,p*.45);
      c.lineWidth=2; c.strokeStyle=state.blocked||start&&hover!==start&&!Board.measure(start,hover)?'#df4144':'#2358f6';
      dot(c,q.x,q.y,r,'#fff9');c.stroke();dot(c,q.x,q.y,r*.38,c.strokeStyle);
    }
    c.restore();return boxes;
  }
  // Export the complete board, independently of the interactive camera.
  function printBoard(doc){
    const canvas=document.createElement('canvas'),p=doc.parts?.length?36:24;
    const width=canvas.width=(area.w+6)*p,height=canvas.height=(area.h+7)*p;
    const view={p,ox:(3-area.x)*p,oy:(3-area.y)*p,width,height};
    const c=canvas.getContext('2d');
    c.fillStyle='#f4f7fc';c.fillRect(0,0,width,height);
    const opts={wires:true,tags:true,numbers:true,clips:false};
    surface(c,view,opts);
    overlay(c,view,doc,{nets:Board.network(doc.wires),opts});
    return canvas;
  }
  return {area,surface,overlay,screen,clip,printBoard};
})();
