(() => {
'use strict';
const $=id=>document.getElementById(id);
const all=sel=>Array.from(document.querySelectorAll(sel));
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const clip=Render.clip, hole=id=>Board.byId.get(id);
const [red,orange,yellow,green,blue,purple,black]=['#ef4444','#f58b19','#edbd22','#13ad78','#2863eb','#8956ed','#344155'];
const colors=[red,orange,yellow,green,blue,purple,black];
const colorNames=['红色','橙色','黄色','绿色','蓝色','紫色','深灰'];
const key='circuitpad.uib68.v2';
const decode=raw=>Parts.upgrade(Project.validate(raw));
function blank(name='未命名方案'){return {model:'UIB-68',version:2,name,wires:[],tags:[],parts:[]}}
function demo(){
  const d=blank('数电布线示例');
  const wire=(a,b,color,label)=>d.wires.push({a,b,color,label});
  const tag=(hole,color,label)=>d.tags.push({hole,color,label});
  wire('LP1-+10','L1-D10',red,'VCC');
  wire('L1-C21','L1-C34',blue,'CLK');
  wire('L1-H14','L1-H32',green,'DATA');
  wire('L2-C12','L2-C33',orange,'IN A');
  wire('L2-H48','R2-H16',purple,'BUS');
  wire('R1-H12','R1-H34',blue,'OUT A');
  wire('RP1-+49','R1-E49',red,'VCC');
  wire('R2-C29','R2-C53',green,'OUT B');
  wire('L3-B16','L3-I16',purple,'RESET');
  wire('L3-H26','L3-H48',blue,'IN B');
  wire('R3-D12','R3-D36',orange,'EN');
  wire('R3-G50','RP4--50',black,'GND');
  tag('L1-D10',red,'VCC');tag('L1-C21',blue,'CLK');tag('L2-C12',orange,'IN A');
  tag('R1-H34',blue,'OUT A');tag('R2-C53',green,'OUT B');tag('R3-G50',black,'GND');
  function add(type,ref,value,a,b){
    d.parts.push({type,ref,value,a,b,pinNames:Library.defaultNames(type,value)});
  }
  add('dip','U1','74LS163','L3-F26','L3-E33');
  add('dip','U2','74LS163','R3-F28','R3-E35');
  add('dip','U3','74LS20','L3-F43','L3-E49');
  add('dip','U4','74LS00','R3-F11','R3-E17');
  add('dip','U5','CD4511','L2-F26','L2-E33');
  add('dip','U6','CD4511','R2-F29','R2-E36');
  add('display','DS1','SC56-11EWA','L1-G43','L1-C47');
  add('display','DS2','SC56-11EWA','R1-G18','R1-C22');
  add('resistor','R1','680Ω','L1-A38','L1-A44');
  add('resistor','R2','680Ω','R1-A19','R1-A25');
  add('resistor','R3','4.7kΩ','L2-H34','L2-H41');
  add('resistor','R4','4.7kΩ','R2-H20','R2-H27');
  add('capacitor','C1','100nF','LP3-+24','LP3--24');
  add('capacitor','C2','100nF','RP3-+29','RP3--29');
  add('led','LED1','红色','L1-H56','L1-H59');
  add('led','LED2','绿色','R1-H55','R1-H58');
  return Project.validate(d);
}
function saveStatus(ok){
  $('sync').classList.toggle('failed',!ok);
  $('saveState').textContent=ok?'已保存到本地':'本地保存失败，请导出';
}
function persist(){
  try{localStorage.setItem(key,JSON.stringify(doc));saveStatus(true)}
  catch{saveStatus(false)}
}
function restore(){
  try{const old=localStorage.getItem(key)||localStorage.getItem('circuitpad.uib68.v1'); if(old)return decode(JSON.parse(old))}
  catch{saveStatus(false)}
  return demo();
}
let doc=restore(),nets=Board.network(doc.wires);
let mode='connect',tab='wires',color=blue,tagColor=blue,focus=null,start=null,hover=null,pinned=null;
const past=[],future=[];
const stage=$('stage'),canvas=$('overlay'),base=$('base'),tip=$('tip');
let zoom=1,dx=0,dy=0,v,boxes=[],pending=false,bgDirty=true;
let opts={parts:true,pins:true,tags:true,wires:true,numbers:true,clips:false};
let placing=null,ghost=null,blocked='',pin=null,priorPointer=null;
let drag=null,timer;
const coords=it=>it.a?it.a+(it.type?' ↔ ':' → ')+it.b:it.hole;
const measure=it=>Board.measure(hole(it.a),hole(it.b));
const itemName=it=>it.type?it.ref+' · '+it.value:it.label||'导线 '+(doc.wires.indexOf(it)+1);
const wireIssue=(a,b)=>Project.problem(doc.wires,a,b)||Parts.wireProblem(doc.parts,a,b);
function notify(s,ms=2300){
  clearTimeout(timer);$('notice').textContent=s;$('notice').hidden=false;
  timer=setTimeout(()=>$('notice').hidden=true,ms);
}
function draw(dirty=false){
  bgDirty ||= dirty;
  if(!pending){pending=true;requestAnimationFrame(paint)}
}
function paint(){
  pending=false;
  if(!v)return;
  if(bgDirty){
    const c=base.getContext('2d');
    c.clearRect(0,0,v.width,v.height);
    Render.surface(c,v,opts);bgDirty=false;
  }
  const c=canvas.getContext('2d');
  c.clearRect(0,0,v.width,v.height);
  boxes=Render.overlay(c,v,doc,{focus:focus||pinned,hover,start,mode,opts,color,nets,
    ghost,blocked,pin,moving:placing?.original});
}
function updateView(){
  const a=Render.area;
  v.p=v.unit*zoom;
  const radiusX=Math.max(0,(v.p*a.w+v.width)*.5-70);
  const radiusY=Math.max(0,(v.p*a.h+v.height)*.5-93);
  dx=clip(dx,-radiusX,radiusX); dy=clip(dy,-radiusY,radiusY);
  v.ox=v.width/2+dx-(a.x+a.w/2)*v.p;
  v.oy=v.height/2+dy-(a.y+a.h/2)*v.p;
  $('scale').textContent=Math.round(zoom*100)+'%';
  $('minus').disabled=zoom<=.45;
  $('plus').disabled=zoom>=10;
  stage.classList.toggle('moved',zoom>1.06||Math.abs(dx)+Math.abs(dy)>12);
  draw(true);
}
function resize(){
  const width=stage.clientWidth,height=stage.clientHeight;
  if(!width||!height)return;
  const pad=width<680?22:Math.min(82,width*.066);
  const bars=height>690?167:height>490?146:103;
  const unit=Math.max(1,Math.min((width-pad)/Render.area.w,(height-bars)/Render.area.h));
  const dpr=Math.min(3,Math.max(1,Math.min(Math.max(2,devicePixelRatio),Math.sqrt(10500000/(width*height)))));
  for(const target of [canvas,base]){
    target.width=Math.round(width*dpr);target.height=Math.round(height*dpr);
    target.getContext('2d').setTransform(target.width/width,0,0,target.height/height,0,0);
  }
  if(v){dx*=unit/v.unit;dy*=unit/v.unit}
  v={width,height,unit};
  resetHover();updateView();
}
function zoomAt(n,x=v.width/2,y=v.height/2){
  n=clip(n,.45,10);
  dx=(x-v.width/2)*(1-n/zoom)+dx*n/zoom;
  dy=(y-v.height/2)*(1-n/zoom)+dy*n/zoom;
  zoom=n;resetHover();updateView();
}
function fit(){zoom=1;dx=dy=0;resetHover();updateView()}
$('fit').onclick=fit;$('scale').onclick=fit;
$('plus').onclick=()=>zoomAt(zoom*1.25);
$('minus').onclick=()=>zoomAt(zoom/1.25);
function locate(it){
  const a=hole(it.a||it.hole),b=it.b?hole(it.b):a;
  if(it.type){$('showParts').checked=opts.parts=true}
  else if(it.a&&!opts.wires){$('showWires').checked=opts.wires=true}
  if(!it.a&&!opts.tags){$('showTags').checked=opts.tags=true}
  const q=Render.screen(v,a),r=Render.screen(v,b);
  const visible=t=>t.x>20&&t.x<v.width-20&&t.y>75&&t.y<v.height-75;
  if(!visible(q)||!visible(r)||v.p<(it.type?18:6)){
    const p=Math.min(v.width/(Math.abs(a.x-b.x)+9),Math.max(90,v.height-150)/(Math.abs(a.y-b.y)+8));
    zoom=clip(Math.min(p,Math.max(v.p,it.type?24:14))/v.unit,.45,10);
    dx=(65.5-(a.x+b.x)/2)*v.unit*zoom;dy=(29.5-(a.y+b.y)/2)*v.unit*zoom;
    updateView();
  }
}
function refresh(){
  nets=Board.network(doc.wires);
  start=pinned=focus=hover=ghost=pin=priorPointer=null;blocked='';tip.hidden=true;
  $('projectName').textContent=doc.name;
  document.title=doc.name+' · CircuitPad';
  $('redo').disabled=!future.length;$('undo').disabled=!past.length;
  $('totals').innerHTML=`<i class="divider"></i>${doc.parts.length} 个元件<i class="divider"></i>${doc.wires.length} 条导线<i class="divider"></i>${doc.tags.length} 个标签`;
  renderList();status();draw();
}
function commit(next){
  past.push(doc);if(past.length>100)past.shift();
  future.length=0;doc=next;persist();refresh();
}
function historyMove(back){
  const from=back?past:future,to=back?future:past;
  if(!from.length)return;
  endPlace();to.push(doc);doc=from.pop();refresh();persist();
  notify(back?'已撤销':'已重做',900);
}
$('redo').onclick=()=>historyMove(false);$('undo').onclick=()=>historyMove(true);
function palette(el,initial,change){
  function mark(newColor){
    el.querySelectorAll('button').forEach(b=>{
      const on=b.dataset.color===newColor;
      b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);
      b.innerHTML=on?icon('check'):'';
    });
    const custom=el.querySelector('label');
    custom.classList.toggle('selected',!colors.includes(newColor));
    custom.style.setProperty('--color',newColor);
    el.querySelector('input').value=newColor;
  }
  el.innerHTML=colors.map((c,i)=>`<button type="button" title="${colorNames[i]}" aria-label="${colorNames[i]}" data-color="${c}" style="--color:${c}"></button>`).join('')+
    '<label class="customColor" title="自定义颜色"><input type="color" aria-label="自定义颜色"></label>';
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>{mark(b.dataset.color);change(b.dataset.color)});
  el.querySelector('input').oninput=e=>{mark(e.target.value);change(e.target.value)};
  mark(initial);
}
function setMode(next){
  endPlace();mode=next;start=pinned=null;resetHover();
  all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('panelTitle').textContent={parts:'元件库',connect:'导线设置',browse:'连接详情',tag:'标签设置'}[mode];
  $('library').hidden=mode!=='parts';
  $('styling').hidden=mode==='browse'||mode==='parts';$('inspectInfo').hidden=mode!=='browse';
  $('wireField').hidden=mode!=='connect';$('tagInfo').hidden=mode!=='tag';
  $('colorTitle').textContent=mode==='tag'?'标签颜色':'导线颜色';
  const active=mode==='tag'?tagColor:color;
  $('colorName').textContent=active.toUpperCase();
  palette($('palette'),active,val=>{
    if(mode==='tag')tagColor=val;else color=val;
    $('colorName').textContent=val.toUpperCase();draw();
  });
  if(mode==='connect')$('showWires').checked=opts.wires=true;
  if(mode!=='connect')$('showTags').checked=opts.tags=true;
  if(mode==='browse')$('showWires').checked=opts.wires=true;
  if(mode==='parts'){$('showParts').checked=opts.parts=true;showPanel(true)}
  setTab(mode==='tag'?'tags':mode==='parts'?'parts':'wires');status();draw();
}
function setTab(next){
  tab=next;$('query').value='';$('items').scrollTop=0;renderList();
}
function status(){
  $('coord').textContent=hover?.id||'';
  $('step').textContent=placing?placementHint():start?'起点 '+start.id+' · 选择同行或同列终点':{
    parts:'从元件库选择元件，或拖动板上元件',
    connect:'点击孔位选择起点',browse:'悬停查看连接区域和孔数',tag:'点击孔位添加或编辑标签'
  }[mode];
  if(mode==='browse'){
    const item=focus||pinned;
    const info=item?`<strong>${esc(itemName(item))}</strong>${details(item)}`:hover?holeInfo(hover):'悬停在导线上查看两端位置与间隔孔数，点击可固定高亮。';
    if($('inspectInfo').innerHTML!==info)$('inspectInfo').innerHTML=info;
  }
}
function highlightList(){
  const item=focus||pinned;
  const n=item?doc[tab].indexOf(item):-1;
  const old=$('items').querySelector('.active');
  if(old&&Number(old.dataset.n)!==n)old.classList.remove('active');
  if(n>=0)$('items').querySelector(`[data-n="${n}"]`)?.classList.add('active');
}
function renderList(){
  all('[data-tab]').forEach(b=>{
    b.setAttribute('aria-pressed',b.dataset.tab===tab);
    b.querySelector('span').textContent=doc[b.dataset.tab].length;
  });
  const list=$('items'),needle=$('query').value.toLowerCase().trim();
  list.innerHTML='';
  const wires=tab==='wires',parts=tab==='parts';
  doc[tab].forEach((it,i)=>{
    const title=itemName(it),where=coords(it);
    const pins=parts&&needle?Parts.pins(it).map((h,n)=>h.id+' '+(it.pinNames[n]||'')).join(' '):'';
    if(needle&&!(title+' '+where+' '+pins+(parts?' '+Library.spec(it):'')).toLowerCase().includes(needle))return;
    const row=document.createElement('div');
    row.className='entry';row.dataset.n=i;row.tabIndex=0;row.setAttribute('role','button');
    row.title=title+' · 点击定位，双击编辑';
    const sample=wires?'<svg viewBox="0 0 36 18" fill="white" stroke="currentColor" stroke-width="2.3"><path d="M6 9h24" stroke-width="3.4"/><circle cx="5" cy="9" r="3.4"/><circle cx="31" cy="9" r="3.4"/></svg>':icon('tag');
    row.innerHTML=`<div class="sample" style="--color:${it.color||blue}">${parts?'':sample}</div>
      <div class="itemInfo"><b>${esc(title)}</b><span>${where}</span></div>
      <span class="count" title="${wires?'两端之间的实际孔数':'封装'}">${wires?measure(it).between+' 孔':parts?Library.spec(it):''}</span>
      <button class="edit square" title="编辑" aria-label="编辑${esc(title)}">${icon('edit')}</button>`;
    if(parts)row.querySelector('.sample').append(thumbnail(it.type,36,26));
    row.onpointerenter=()=>{focus=it;status();highlightList();draw()};
    row.onpointerleave=()=>{if(focus===it){focus=null;status();highlightList();draw()}};
    row.onclick=()=>{
      endPlace();start=null;pinned=it;locate(it);status();highlightList();draw();
      if(compact.matches)showPanel(false);
    };
    row.ondblclick=()=>edit(it);
    row.onkeydown=e=>{
      if(e.target!==row)return;
      if(e.key==='Enter')row.click();
      if(e.key===' '){e.preventDefault();edit(it)}
    };
    row.querySelector('button').onclick=e=>{e.stopPropagation();edit(it)};
    list.append(row);
  });
  if(!list.childElementCount){
    list.innerHTML=`<div class="empty"><i>${icon(needle?'search':parts?'chip':wires?'wire':'tag')}</i>${needle?'没有匹配项':parts?'尚未放置元件':wires?'点击同行或同列的两个孔位<br>添加第一条导线':'右键点击孔位即可添加标签'}</div>`;
  }
  highlightList();
}
$('query').oninput=renderList;
$('search').onclick=()=>{
  $('filter').hidden=!$('filter').hidden;
  $('search').classList.toggle('active',!$('filter').hidden);
  if(!$('filter').hidden)$('query').focus();else{$('query').value='';renderList()}
};
all('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
all('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
const compact=matchMedia('(max-width:850px)');
function showPanel(open){
  document.body.classList.toggle('closed',!open);
  $('panelToggle').setAttribute('aria-expanded',open);
}
$('collapse').onclick=()=>showPanel(false);
$('panelToggle').onclick=()=>showPanel(true);
compact.onchange=()=>showPanel(!compact.matches);
showPanel(!compact.matches);
function thumbnail(type,w=60,h=38){
  const el=document.createElement('canvas');
  el.width=w*2;el.height=h*2;el.style.width=w+'px';el.style.height=h+'px';
  el.setAttribute('aria-hidden','true');
  const ctx=el.getContext('2d');ctx.scale(2,2);PartArt.icon(ctx,w,h,type);
  return el;
}
function placementHint(){
  if(!placing)return '选择元件后，在面包板上点击放置。';
  if(placing.dragging)return '拖到新位置后松开，按 Esc 取消';
  if(placing.type==='dip'&&placing.pitch===3)return '点击芯片最左列，自动对齐 E / F 行';
  if(Library.packageType(placing.type))return '点击最左列，上半区用 C / G，下半区用 D / H';
  if(placing.source)return '点击新位置的第一个孔，保留原跨度';
  return start?'已选 '+start.id+'，请点击同行或同列的另一孔':
    ['led','diode'].includes(placing.type)?'先点'+(placing.flip?'阴极':'阳极')+'，再点同行或同列的另一孔':'依次点击同行或同列的两个孔位';
}
function syncPlacement(){
  const p=placing;
  $('placing').hidden=!p||!!p.dragging;
  $('partConfig').hidden=!p||!!p.source;
  $('goPlace').hidden=!p||!!p.dragging;
  $('partHint').textContent=placementHint();
  all('#catalog button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.type===p?.type));
  if(!p)return;
  $('flip').setAttribute('aria-pressed',p.flip);
  $('refHint').textContent='位号 '+p.ref;
  $('placingName').textContent=(p.original?'移动 ':'')+p.ref+' · '+p.value;
  $('dipConfig').hidden=p.type!=='dip';$('dipCount').value=p.n;$('dipPitch').value=p.pitch;
  $('partValue').placeholder=Library.types[p.type].default;
  $('valueLabel').textContent=Library.types[p.type].label;
}
function endPlace(){
  if(!placing)return;
  if(placing.dragging)drag=null;
  placing=ghost=priorPointer=start=null;blocked='';
  syncPlacement();
}
function choosePart(type,source=null,original=null,dragging=false){
  if(mode!=='parts')setMode('parts');
  endPlace();start=focus=pinned=null;
  if(tab!=='parts'||$('query').value)setTab('parts');
  $('showParts').checked=opts.parts=true;
  const t=Library.types[type],value=source?.value||t.default;
  placing={type,value,ref:source?.ref||Library.nextRef(doc.parts,type),flip:source?.flip||false,
    pinNames:source?.pinNames||Library.defaultNames(type,value),n:source?Parts.pins(source).length:16,
    pitch:source?Math.abs(hole(source.a).y-hole(source.b).y):3,original,source,dragging};
  $('partValue').value=value;
  $('valuesMenu').replaceChildren();
  for(const name of t.values){
    const b=document.createElement('button');b.textContent=name;
    if(type==='dip'){
      const hint=document.createElement('small');
      hint.textContent=Library.defaultNames(type,name).length+' 脚';b.append(hint);
    }
    b.onclick=()=>{$('partValue').value=name;updateValue()};
    $('valuesMenu').append(b);
  }
  $('notice').hidden=true;syncPlacement();resetHover();
  if(compact.matches&&source)showPanel(false);
}
function updateValue(){
  const p=placing;if(!p||p.source)return;
  p.value=$('partValue').value.trim();
  p.pinNames=Library.defaultNames(p.type,p.value);
  if(p.type==='dip'){
    const match=/^dip-?(\d+)$/i.exec(p.value),n=match&&Number(match[1]);
    if(p.pinNames.length){p.n=p.pinNames.length;p.pitch=3}
    else if(n>=4&&n<=40&&n%2===0&&n!==p.n){p.n=n;p.pitch=n>=24?6:3}
  }
  syncPlacement();resetHover();
}
function rotatePlacement(){
  if(!placing)return;
  placing.flip=!placing.flip;syncPlacement();status();
  if(priorPointer)preview(priorPointer);
}
function initCatalog(){
  for(let n=4;n<=40;n+=2)$('dipCount').add(new Option('DIP-'+n,n));
  for(const [type,t] of Object.entries(Library.types)){
    const b=document.createElement('button');
    b.dataset.type=type;b.setAttribute('aria-pressed',false);b.append(thumbnail(type),t.name);
    b.onclick=()=>placing?.type===type?cancelPick():choosePart(type);
    $('catalog').append(b);
  }
  $('dipCount').onchange=()=>{
    const p=placing;if(!p)return;
    p.n=Number($('dipCount').value);p.pitch=p.n>=24?6:3;
    if(!p.value||/^dip-?\d+$/i.test(p.value)||p.pinNames.length&&p.pinNames.length!==p.n)
      $('partValue').value='DIP-'+p.n;
    updateValue();$('dipCount').blur();
  };
  $('dipPitch').onchange=()=>{
    const p=placing;if(!p)return;
    p.pitch=Number($('dipPitch').value);
    if(p.pitch===6&&p.pinNames.length){
      $('partValue').value=p.value='DIP-'+p.n;p.pinNames=[];
    }
    $('dipPitch').blur();syncPlacement();resetHover();
  };
  $('goPlace').onclick=()=>showPanel(false);
  $('partValue').oninput=updateValue;
  $('partValue').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.target.blur();if(compact.matches)showPanel(false)}};
  $('flip').onclick=rotatePlacement;$('stopPlace').onclick=cancelPick;
}
function preview(pos){
  const p=placing,x=(pos.x-v.ox)/v.p,y=(pos.y-v.oy)/v.p;
  priorPointer=pos;hover=Board.at(Math.round(x),Math.round(y))||null;
  pin=focus=ghost=null;blocked='';
  let ends;
  if(p.dragging){
    ends=Library.move(p.source,Math.round((pos.x-drag.pos.x)/v.p),Math.round((pos.y-drag.pos.y)/v.p));
  }else if(Library.packageType(p.type)){
    ends=Library.snap(p.type,p.n,x,y,p.pitch);
  }else if(p.source&&hover){
    const anchor=hole(p.source.a);
    ends=Library.move(p.source,hover.x-anchor.x,hover.y-anchor.y);
  }else if(!p.source&&hover){
    if(start&&hover!==start)ends={a:start.id,b:hover.id};
    else if(!start){
      const hit=Parts.hit(doc.parts,hover.x,hover.y);
      if(hit)blocked='位置与 '+hit.ref+' 重叠';
      else if(Parts.hit(doc.wires,hover.x,hover.y))blocked='此处已有导线';
    }
  }
  if(ends){
    const {type,ref,value,flip,pinNames}=p;
    ghost={type,ref,value,flip,pinNames,...ends};
    blocked=Parts.problem(doc.parts,doc.wires,ghost,p.original);
    if(!blocked)hover=null;
  }else if(!hover||p.source||Library.packageType(p.type))blocked='请移到可容纳该元件的孔位';
  const info=blocked?`<span class="warn">${esc(blocked)}</span>`:ghost?
    `<strong>${esc(itemName(ghost))}</strong>${coords(ghost)}<br>1 脚 · ${Parts.pins(ghost)[0].id}`:
    start===hover?'再次点击取消起点':hover?.id+' · '+placementHint();
  canvas.style.cursor=blocked?'not-allowed':p.dragging?'grabbing':'crosshair';
  tooltip(info,pos.x,pos.y);status();draw();
}
function place(pos){
  preview(pos);
  const p=placing;
  if(blocked){notify(blocked);return}
  if(!ghost){
    start=start===hover?null:hover;syncPlacement();status();draw();return;
  }
  const part=Parts.clean(ghost);
  const parts=p.original?doc.parts.map(it=>it===p.original?part:it):[...doc.parts,part];
  if(p.source)endPlace();
  else{p.ref=Library.nextRef(parts,p.type);start=null;syncPlacement()}
  $('notice').hidden=true;commit({...doc,parts});
  if(!p.original)$('items').scrollTop=$('items').scrollHeight;
}
function netSize(h){
  return nets.get(h.group).reduce((sum,g)=>sum+Board.groups.get(g).length,0);
}
function holeInfo(h,includeName=true){
  const tag=includeName&&doc.tags.find(t=>t.hole===h.id);
  const kind=h.kind==='rail'?'电源轨'+(h.col<32?'左段':'右段'):'信号区 '+(h.row<'F'?'A–E':'F–J');
  return `<strong>${h.id}${tag?' · '+esc(tag.label):''}</strong>${kind} · 内连 ${Board.groups.get(h.group).length} 孔<br>当前连通区域共 ${netSize(h)} 孔`;
}
function details(it){
  if(it.type){
    const pins=Parts.pins(it),i=pins.indexOf(pin);
    const line=i>=0?`<b>${i+1} 脚 ${esc(it.pinNames[i]||'')}</b> · ${pin.id}<br>连通区域共 ${netSize(pin)} 孔`:
      `1 脚 · ${pins[0].id} · ${it.flip?'已旋转 180°':pins.length+' 脚'}`;
    return `<span class="sub">${Library.spec(it)} · ${coords(it)}</span><br>${line}`;
  }
  const a=hole(it.a||it.hole);
  if(!it.a)return holeInfo(a,false);
  const m=measure(it);
  return `<span class="sub">${coords(it)}</span><br>${m.horizontal?'横向':'纵向'} · 间隔 <b>${m.between} 孔</b> · 跨 ${m.pitch} 孔距<br>连通区域共 ${netSize(a)} 孔`;
}
function tooltip(text,x,y){
  if(!text){tip.hidden=true;return}
  tip.innerHTML=text;tip.hidden=false;
  const w=tip.offsetWidth,h=tip.offsetHeight;
  const left=x+17+w>v.width-6?x-17-w:x+17;
  tip.style.left=clip(left,6,v.width-w-6)+'px';
  tip.style.top=clip(y+17+h>v.height-8?y-15-h:y+17,7,v.height-h-7)+'px';
}
function resetHover(){
  hover=focus=ghost=pin=priorPointer=null;blocked='';tip.hidden=true;
  canvas.style.cursor=mode==='browse'?'grab':'crosshair';
  highlightList();status();draw();
}
function local(e){
  const r=canvas.getBoundingClientRect();
  return {x:e.clientX-r.left,y:e.clientY-r.top};
}
function pick(pos){
  const x=(pos.x-v.ox)/v.p,y=(pos.y-v.oy)/v.p;
  let h=Board.at(Math.round(x),Math.round(y));
  const tag=opts.tags&&boxes.findLast(b=>pos.x>=b.x&&pos.x<=b.x+b.w&&pos.y>=b.y&&pos.y<=b.y+b.h)?.tag;
  let best=Math.min(.64,Math.max(.38,5.6/v.p)),wire=null;
  if(opts.wires)for(const it of doc.wires){
    const a=hole(it.a),b=hole(it.b);
    const d=Math.hypot(x-clip(x,Math.min(a.x,b.x),Math.max(a.x,b.x)),y-clip(y,Math.min(a.y,b.y),Math.max(a.y,b.y)));
    if(d<=best){best=d;wire=it}
  }
  const part=opts.parts&&Parts.hit(doc.parts,x,y);
  if(part&&Library.packageType(part.type)){
    // Let the printed pin number and the socket under its lead share a target.
    h=Parts.pins(part).find(q=>q.x===Math.round(x)&&Math.abs(q.y-y)<=.94);
  }
  return {h,wire,tag,part};
}
function pointAt(pos){
  if(placing){preview(pos);return}
  const {h,wire,tag,part}=pick(pos);
  const previous=focus;
  pin=part&&!start&&Parts.pins(part).includes(h)?h:null;
  hover=part&&!pin&&!start?null:h||null;
  focus=start?null:mode==='browse'?tag||part||wire:mode==='tag'?null:part||wire;
  blocked='';
  if(previous!==focus)highlightList();
  canvas.style.cursor=mode==='parts'&&part?'move':mode==='browse'||mode==='parts'?(focus||hover?'pointer':'grab'):(h||wire||tag?'crosshair':'grab');
  let msg='';
  if(start&&h){
    const m=Board.measure(start,h);
    if(start===h)msg='再次点击取消起点';
    else if(!m)msg='仅可连接同行或同列';
    else msg=(blocked=wireIssue(start.id,h.id))||`${start.id} → ${h.id}<br>间隔 <b>${m.between} 孔</b> · 跨 ${m.pitch} 孔距`;
  }else if(focus){
    msg=`<strong><span class="pip" style="background:${focus.color||blue}"></span>${esc(itemName(focus))}</strong>${details(focus)}`;
  }else if(hover){
    msg=mode==='browse'?holeInfo(h):h.id+(h.kind==='rail'?' · '+(h.col<32?'左段':'右段'):'');
  }
  tooltip(msg,pos.x,pos.y);status();draw();
}
function touchPoint(pos){
  if(placing){place(pos);return}
  const {h,wire,tag,part}=pick(pos);
  if(mode==='browse'){
    const it=tag||part||wire;
    pinned=pinned===it?null:it;
    if(it&&pinned)setTab(it.type?'parts':it.a?'wires':'tags');
    pointAt(pos);return;
  }
  if(mode==='parts'){
    if(part||tag||wire)edit(part||tag||wire);
    else{cancelPick();if(compact.matches)showPanel(true)}
    return;
  }
  if(mode==='tag'){
    if(tag)edit(tag);else if(h&&(!part||Parts.pins(part).includes(h)))editTag(h);
    return;
  }
  if(!start&&part){edit(part);return}
  if(!h){
    if(!start&&wire)edit(wire);
    else if(!start&&tag)edit(tag);
    else cancelPick();
    return;
  }
  if(!start){
    if(Parts.hit(doc.parts,h.x,h.y)){notify('该孔已被元件占用');return}
    const used=doc.wires.find(it=>it.a===h.id||it.b===h.id);
    if(used){edit(used);return}
    if(!opts.wires)$('showWires').checked=opts.wires=true;
    start=h;focus=pinned=null;tip.hidden=true;
    $('notice').hidden=true;highlightList();status();draw();return;
  }
  if(h===start){cancelPick();return}
  const problem=wireIssue(start.id,h.id);
  if(problem){notify(problem);return}
  const it={a:start.id,b:h.id,color,label:$('wireName').value.trim()};
  const same=nets.get(start.group).includes(h.group);
  if(tab!=='wires'||$('query').value)setTab('wires');
  commit({...doc,wires:[...doc.wires,it]});
  $('items').scrollTop=$('items').scrollHeight;
  if(same)notify('已布线 · 两端原本已连通');
  else $('notice').hidden=true;
}
function cancelPick(){
  endPlace();
  start=pinned=null;resetHover();$('notice').hidden=true;
}
canvas.addEventListener('contextmenu',e=>{
  e.preventDefault();
  if(placing){cancelPick();return}
  const {h,wire,tag,part}=pick(local(e));
  if(part){edit(part);return}
  if(mode==='browse'){if(tag||wire)edit(tag||wire);return}
  if(tag)edit(tag);else if(h)editTag(h);else if(wire)edit(wire);
});
canvas.addEventListener('dblclick',e=>{
  if(placing)return;
  const {wire,tag,h,part}=pick(local(e));
  if(mode==='browse'&&(tag||part||wire))edit(tag||part||wire);
  else if(!h&&!wire&&!tag&&!part)fit();
});
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const {x,y}=local(e);
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?320:1);
  zoomAt(zoom*Math.exp(-clip(delta,-240,240)*.00165),x,y);
},{passive:false});
const pointers=new Map();
let pinch;
canvas.onpointerdown=e=>{
  if(e.button>1)return;
  const pos=local(e);
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,pos);
  if(pointers.size===2){
    if(placing?.dragging)endPlace();
    const [a,b]=pointers.values();
    pinch={dist:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    drag=null;resetHover();return;
  }
  const part=mode==='parts'&&!placing&&e.button===0&&pick(pos).part;
  drag={pos,x:dx,y:dy,id:e.pointerId,moved:e.button===1,part};
};
canvas.onpointermove=e=>{
  const pos=local(e);
  if(pointers.has(e.pointerId))pointers.set(e.pointerId,pos);
  if(pinch&&pointers.size===2){
    const [a,b]=pointers.values();
    const dist=Math.max(2,Math.hypot(a.x-b.x,a.y-b.y)),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    zoomAt(zoom*dist/pinch.dist,pinch.x,pinch.y);
    dx+=x-pinch.x;dy+=y-pinch.y;updateView();pinch={dist,x,y};return;
  }
  if(drag&&drag.id===e.pointerId){
    const mx=pos.x-drag.pos.x,my=pos.y-drag.pos.y;
    if(!drag.moved&&Math.hypot(mx,my)<4)return;
    if(drag.part){
      if(!drag.moved)choosePart(drag.part.type,drag.part,drag.part,true);
      drag.moved=true;preview(pos);return;
    }
    drag.moved=true;dx=drag.x+mx;dy=drag.y+my;
    resetHover();canvas.style.cursor='grabbing';updateView();return;
  }
  if(!drag&&!pointers.size)pointAt(pos);
};
canvas.onpointerup=canvas.onpointercancel=e=>{
  pointers.delete(e.pointerId);
  if(pointers.size<2)pinch=null;
  if(drag?.id!==e.pointerId)return;
  if(placing?.dragging){
    if(e.type==='pointerup')place(local(e));
    endPlace();drag=null;resetHover();return;
  }
  const saved=drag;drag=null;
  if(e.type==='pointerup'&&!saved.moved&&e.button===0)touchPoint(saved.pos);
  if(saved.moved)resetHover();
};
canvas.onpointerleave=()=>{if(!drag)resetHover()};
function closeMenus(){
  all('.menu').forEach(el=>el.hidden=true);
  all('[data-popup]').forEach(b=>b.setAttribute('aria-expanded',false));
}
all('[data-popup]').forEach(b=>{
  b.onclick=()=>{
    const menu=$(b.dataset.popup),open=menu.hidden;
    closeMenus();
    if(open&&menu===$('namesMenu')){
      const names=new Set(['VCC','GND','CLK','DATA','IN','OUT','RESET','EN',...doc.wires.map(it=>it.label)]);
      menu.innerHTML='';
      for(const name of names){
        if(!name)continue;
        const btn=document.createElement('button');btn.textContent=name;
        btn.onclick=()=>{$('wireName').value=name;closeMenus()};
        menu.append(btn);
      }
    }
    menu.hidden=!open;b.setAttribute('aria-expanded',open);
  };
});
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.menu,[data-popup]'))closeMenus();
  if(compact.matches&&!e.target.closest('aside,#panelToggle,dialog'))showPanel(false);
});
document.addEventListener('click',e=>{if(e.target.closest('.menu button'))closeMenus()});
$('layersMenu').onchange=()=>{
  opts={parts:$('showParts').checked,pins:$('showPins').checked,tags:$('showTags').checked,wires:$('showWires').checked,numbers:$('showNumbers').checked,clips:$('showClips').checked};
  stage.style.backgroundImage=$('showDots').checked?'':'none';
  cancelPick();draw(true);
};
const dialog=$('dialog');
function modal({title,body,action='保存',submit,remove,help=false}){
  cancelPick();closeMenus();
  $('dialogTitle').textContent=title;
  $('dialogBody').innerHTML=body;
  $('submit').textContent=action;
  $('cancel').hidden=help;$('remove').hidden=!remove;
  dialog.classList.toggle('help',help);
  $('editor').onsubmit=e=>{
    e.preventDefault();
    if(submit?.()!==false)dialog.close();
  };
  $('remove').onclick=()=>{dialog.close();remove?.()};
  dialog.showModal();
  if($('editInput')){$('editInput').focus();$('editInput').select()}
  else $('submit').focus();
}
$('cancel').onclick=$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
};
function field(label,value,length,placeholder){
  return `<label for="editInput">${label}</label><div class="textField"><input type="text" id="editInput" placeholder="${placeholder}" maxlength="${length}" value="${esc(value)}" autocomplete="off"></div>`;
}
function readValue(mandatory=true){
  const input=$('editInput'),s=input.value.trim();
  if(mandatory&&!s){
    input.setCustomValidity('请输入名称');input.reportValidity();
    input.oninput=()=>input.setCustomValidity('');return null;
  }
  return s;
}
function editTag(h){
  const old=doc.tags.find(t=>t.hole===h.id);
  edit(old||{hole:h.id,color:tagColor,label:''});
}
function editPart(it){
  const t=Library.types[it.type],n=Parts.pins(it).length;
  let flip=it.flip;
  function updatePins(){
    const feet=Parts.pins({...it,flip});
    $('partOrientation').textContent=`1 脚 · ${feet[0].id}   /   ${n} 脚 · ${feet[n-1].id}`;
    all('.pinName span').forEach((el,i)=>el.textContent=(i+1)+' '+feet[i].id.split('-').pop());
    all('.pinName input').forEach((el,i)=>el.setAttribute('aria-label',(i+1)+' 脚 '+feet[i].id));
    $('turnPart').classList.toggle('on',flip);
    $('turnPart').setAttribute('aria-pressed',flip);
  }
  function collect(copy=false){
    const ref=copy?Library.nextRef(doc.parts,it.type):$('partRef').value.trim(),value=$('editInput').value.trim();
    const names=all('.pinName input').map(el=>el.value.trim());
    const part={...it,ref,value,pinNames:names.some(Boolean)?names:[],flip};
    const mismatch=it.type==='dip'&&Library.defaultNames('dip',value).length;
    const wide=hole(it.a).y-hole(it.b).y===6;
    const error=mismatch&&(mismatch!==n||wide)?'该型号需要窄体 DIP-'+mismatch+'，请从元件库重新放置':Parts.problem(doc.parts,doc.wires,part,it);
    $('partError').textContent=error;
    return error?null:Parts.clean(part);
  }
  modal({
    title:'编辑元件',
    body:`<div class="details editHead"><div><strong>${esc(it.ref)} · ${Library.spec(it)}</strong><small id="partOrientation"></small></div></div>
      <div class="partFields">
        <label>位号<div class="textField"><input type="text" id="partRef" maxlength="10" value="${esc(it.ref)}"></div></label>
        <label>${t.label}<div class="textField"><input type="text" id="editInput" maxlength="24" value="${esc(it.value)}" autocomplete="off"></div></label>
      </div>
      <div class="quickActions">
        <button type="button" id="turnPart">${icon('rotate')}180°</button>
        <button type="button" id="movePart">${icon('move')}移动</button>
        <button type="button" id="copyPart">${icon('copy')}复制</button>
      </div>
      <details class="pinNames"><summary>引脚名称与孔位 · ${n} 脚</summary><div class="pinFields">${
        Parts.pins(it).map((h,i)=>`<label class="pinName"><span></span><input type="text" maxlength="16" placeholder="可选" value="${esc(it.pinNames[i]||'')}"></label>`).join('')
      }</div></details>
      <div class="editMessage">移动元件时，导线和孔位标签会留在原处。</div>
      <div id="partError" role="alert"></div>`,
    submit:()=>{
      const part=collect();if(!part)return false;
      commit({...doc,parts:doc.parts.map(s=>s===it?part:s)});
    },
    remove:()=>{
      commit({...doc,parts:doc.parts.filter(s=>s!==it)});
      notify('已删除 '+it.ref+' · 可撤销');
    }
  });
  document.querySelector('.editHead').prepend(thumbnail(it.type));
  updatePins();
  let custom=it.pinNames.length>0&&it.pinNames.join('|')!==Library.defaultNames(it.type,it.value).join('|');
  all('.pinName input').forEach(el=>el.oninput=()=>{custom=true});
  $('editInput').oninput=()=>{
    if(!Library.packageType(it.type))return;
    const value=$('editInput').value.trim(),names=value===it.value?it.pinNames:Library.defaultNames(it.type,value);
    if(custom&&!names.length)return;
    all('.pinName input').forEach((el,i)=>el.value=names.length===n?names[i]:'');
  };
  $('turnPart').onclick=()=>{flip=!flip;updatePins()};
  for(const copy of [false,true])$(copy?'copyPart':'movePart').onclick=()=>{
    const part=collect(copy);if(!part)return;
    dialog.close();choosePart(it.type,part,copy?null:it);
  };
}
function edit(it){
  if(it.type){editPart(it);return}
  const isWire=!!it.a,kind=isWire?'wires':'tags',items=doc[kind];
  const i=items.indexOf(it),type=isWire?'导线':'孔位标签';
  let selected=it.color;
  modal({
    title:(i===-1?'添加':'编辑')+type,
    body:`<div class="details">${isWire?details(it):holeInfo(hole(it.hole),false)}</div>`+
      field(isWire?'导线标签':'标签名称',it.label,36,isWire?'可选':'例如 CLK、U1 输入')+
      '<label>颜色</label><div id="editPalette" class="palette"></div>',
    submit:()=>{
      const label=readValue(!isWire);if(label===null)return false;
      const updated={...it,label,color:selected};
      const next=items.slice();
      if(i===-1)next.push(updated);else next[i]=updated;
      if(!isWire){$('showTags').checked=opts.tags=true}
      if(tab!==kind||$('query').value)setTab(kind);
      commit({...doc,[kind]:next});
      if(i===-1)$('items').scrollTop=$('items').scrollHeight;
    },
    remove:i<0?null:()=>{
      commit({...doc,[kind]:items.filter(t=>t!==it)});
      notify('已删除'+type+' · 可撤销');
    }
  });
  palette($('editPalette'),selected,c=>selected=c);
}
function replace(next){
  commit(next);$('wireName').value='';setMode('parts');if(compact.matches)showPanel(false);fit();
  notify('已打开「'+doc.name+'」 · 可撤销');
}
$('new').onclick=()=>modal({
  title:'新建空白方案',body:field('方案名称','未命名方案',40,'输入方案名称')+'<p>新方案会替换本地草稿。需要保留当前方案时，请先导出 JSON。</p>',action:'新建',
  submit:()=>{const s=readValue();if(!s)return false;replace(blank(s))}
});
$('rename').onclick=()=>modal({
  title:'重命名方案',body:field('方案名称',doc.name,40,'输入方案名称'),
  submit:()=>{const s=readValue();if(!s)return false;commit({...doc,name:s})}
});
function loadDoc(d){
  modal({title:'打开方案',action:'打开',body:`<div class="details">${esc(d.name)}<br>${d.parts.length} 个元件 · ${d.wires.length} 条导线 · ${d.tags.length} 个孔位标签</div><h3>将替换当前本地草稿</h3>如需另存当前方案，请先导出 JSON。`,submit:()=>replace(d)});
}
$('demo').onclick=()=>loadDoc(demo());
if(counterDemo)$('counter').onclick=()=>loadDoc(decode(counterDemo));
else $('counter').hidden=true;
$('help').onclick=()=>modal({
  title:'使用说明 · CircuitPad v'+document.querySelector('meta[name="version"]').content,help:true,action:'知道了',
  body:`<div class="details">UIB-68 · 4,640 孔 · 768 组五孔夹 · 32 组电源夹<br>点击顶部方案名，可新建空白方案或载入示例。</div>
    <h3>放置与编辑元件</h3>
    <p><kbd>P</kbd> 打开元件库。DIP 可选脚数和排距，输入型号或下拉选用预设，点击最左列即可跨槽放置。窄体跨 E / F。宽体和数码管点上半区跨 C / G，点下半区跨 D / H。两脚元件依次点同行或同列的两个孔。</p>
    <p>可连续放置，按 <kbd>R</kbd> 旋转 180°，右键或 <kbd>Esc</kbd> 结束。元件模式下拖动可移位，单击可编辑位号、数值和每脚名称，也可复制或删除。金点标注 1 脚。元件只占位，不模拟电路，连通高亮只包含导线和面包板内连。</p>
    <h3>连接与标注</h3>
    <p><kbd>C</kbd> 连接模式下先选颜色和导线标签，再点击同一行或同一列的两个孔。再次点击起点或按 <kbd>Esc</kbd> 取消。一个孔只接一个端点，线身交叉不会导通。</p>
    <p><kbd>T</kbd> 标注模式下点击孔位，也可在连接模式右键点击。点击导线端点或清单中的铅笔可修改、删除。</p>
    <h3>对照实物</h3>
    <p><kbd>V</kbd> 浏览模式下悬停导线可查看两端与连通区域。间隔只数两端之间的实际孔，跨度按孔距格数计算，包含空位与槽宽。示例只演示布局。</p>
    <p>L / R 为左右板。信号区 1–3 从上至下，A–E、F–J 纵向各五孔相通。P1–P4 为双排电源轨，列号按信号区对齐，每排分成左右两段，各 25 孔。红蓝及正负号仅作定位。上方电源柱已忽略。</p>
    <h3>画布与保存</h3>
    <p>拖拽空白处平移，滚轮缩放，<kbd>0</kbd> 显示全板，<kbd>Ctrl Z</kbd> 撤销，<kbd>Ctrl Y</kbd> 重做。浏览器只保存当前草稿，请导出 JSON 留存。支持导入旧版，导出为 v2。PNG 输出全板图，CSV 包含引脚、导线和标签清单。</p>
    <h3>关于项目</h3>
    <p>© 2026 YZXC3552 · MIT License<br>AI 共同开发者 · OpenAI Codex<br><a target="_blank" rel="noopener noreferrer" href="https://github.com/YZXC3552/CircuitPad">项目主页与源码</a> · <a target="_blank" rel="noopener noreferrer" href="https://github.com/YZXC3552/CircuitPad/blob/main/LICENSE">许可证</a></p>
    <h3>结构依据</h3>
    <a target="_blank" rel="noopener noreferrer" href="https://www.kandh.com.tw/uploadfiles/592/Products/Electronic-Training-Equipment-and-Breadboard-Accessories/Breadboard-Accessories-EN/_en_uib-series-universal-interface-breadboard_11501.pdf">K&amp;H 规格表</a> · <a target="_blank" rel="noopener noreferrer" href="https://learn.sparkfun.com/tutorials/how-to-use-a-breadboard">SparkFun 内部接法</a> · <a target="_blank" rel="noopener noreferrer" href="https://learn.adafruit.com/breadboards-for-beginners/breadboard-tips-and-tricks">Adafruit 分段电源轨</a>`
});
function download(blob,ext){
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);a.href=url;
  a.download=doc.name.replace(/[\\/:*?"<>|]/g,'_')+'.'+ext;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('save').onclick=()=>download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),'json');
$('csv').onclick=()=>download(new Blob([Project.csv(doc)],{type:'text/csv;charset=utf-8'}),'csv');
$('image').onclick=()=>{
  Render.printBoard(doc).toBlob(blob=>blob?download(blob,'png'):notify('图片导出失败，请重试'),'image/png');
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';
  try{
    if(f.size>4000000)throw new Error('方案文件超过 4 MB');
    loadDoc(decode(JSON.parse(await f.text())));
  }catch(err){
    notify(err instanceof SyntaxError?'无法读取 JSON，请选择 CircuitPad 导出的方案文件':err.message,4500);
  }
};
document.addEventListener('keydown',e=>{
  if(dialog.open||e.isComposing)return;
  if(e.key==='Escape'){
    closeMenus();cancelPick();e.target.blur();return;
  }
  if(e.target.matches('input,textarea,select'))return;
  const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  if(mod){
    if(k==='s'){e.preventDefault();$('save').click()}
    if(k==='z'||k==='y'){e.preventDefault();historyMove(k==='z'&&!e.shiftKey)}
    return;
  }
  if(e.altKey)return;
  if(k==='p')setMode('parts');
  if(k==='r'&&!e.repeat)rotatePlacement();
  if(k==='c')setMode('connect');
  if(k==='t')setMode('tag');
  if(k==='v')setMode('browse');
  if(k==='0')fit();
  if(k==='+'||k==='=')$('plus').click();
  if(k==='-')$('minus').click();
  if(k==='?')$('help').click();
  if(k==='enter'&&pinned&&e.target===canvas)edit(pinned);
});
new ResizeObserver(resize).observe(stage);
initCatalog();resize();refresh();setMode('parts');if(compact.matches)showPanel(false);
})();
