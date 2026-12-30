(()=>{
'use strict';
const $=s=>document.querySelector(s);
function reveal(node){
 const rect=node.getBoundingClientRect(), mobile=matchMedia('(max-width:740px),(max-height:440px)').matches;
 const lower=innerHeight-(mobile?91:16),upper=innerHeight<=440&&innerWidth>=601?6:mobile?68:89;
 if(rect.top>=upper&&rect.bottom<=lower)return;
 const offset=upper+Math.max(0,(lower-upper-rect.height)/2);
 window.scrollTo({top:scrollY+rect.top-offset,behavior:reduce.matches?'instant':'smooth'});
}
const panel=$('.schematic'), paper=panel.querySelector('figure'), scene=$('.flow-scene');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
// Registration rectangles measured on the 1050 px wide Visio drawing.
const amber='#ffb94f',blue='#54bcff',green='#57edc3',silver='#c9d9ee';
const sheetParts=[];
function stamp(id,color,x,y,a,b){
 sheetParts.push({id,color,original:[x,y,a,b]});
}
stamp('tether',silver,565,61,204,38);
stamp('supply',amber,931,95,70,54);
stamp('pilot',blue,804,112,98,86);
stamp('receiver',green,932,154,40,55);
stamp('board',amber,185,148,146,84);
stamp('dc5',amber,649,157,64,64);
stamp('management',amber,211,277,146,82);
stamp('pressure',green,530,255,94,56);
stamp('imu',green,641,258,114,70);
stamp('usbl',green,766,260,118,56);
stamp('logic',blue,388,328,89,88);
stamp('dc16',amber,127,395,64,64);
stamp('dc12',amber,711,457,64,64);
stamp('key',silver,83,553,98,182);
stamp('legend',silver,949,440,156,428);
for(let i=0;i<8;i++){
 const x=157+i*42.6;
 stamp('esc'+i,blue,x,485,31,31);
 stamp('motor'+i,amber,x,570,37,131);
}
stamp('r1',amber,568,525,57,38);
stamp('r2',amber,660,525,56,38);
stamp('led1',amber,587,576,39,39);
stamp('led2',amber,641,576,39,39);
stamp('camera',green,769,542,77,34);
sheetParts.sort((a,b)=>a.original[1]-b.original[1]);
const sheetImage=paper.querySelector('img');
const views=[
 ['Process diagram','My original design sent power and signals through the tether. Select Power or Signals to follow each path.'],
 ['Full system','I traced power and commands through the tether to eight motor channels, then followed sensor data back to the pilot.'],
 ['Power distribution','Original layout · Follow the amber path from the 96 V tether through the converters to the motor controllers. The later design uses two propulsion batteries.'],
 ['Communication','Commands travel from the pilot station through the tether to the controller and eight ESCs. Video and sensor data return to the surface.']
];
const pages=[...panel.querySelectorAll('.flow-tabs button')];
const play=$('.playback'), replay=$('.replay'), prev=$('.flow-back'), next=$('.flow-next');
const cap=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(t){t=cap(t);return t*t*(3-2*t)}
const ctx=scene.getContext('2d');
const buffer=document.createElement('canvas'), base=buffer.getContext('2d');
// Zoom the projection (not a raster screenshot) to retain the Visio detail.
const magnify=$('.flow-zoom');
let zoom=1,panX=0,panY=0,drag=null;
function pan(x,y){
 const dx=Math.max(0,(sheetWidth*zoom*1.05-w)/2+12);
 const dy=Math.max(0,(sheetWidth*zoom*.62-h)/2+12);
 panX=Math.max(-dx,Math.min(dx,x));panY=Math.max(-dy,Math.min(dy,y));
 cache=false;
}
function setZoom(on){
 zoom=on?Math.min(4,Math.max(1.75,1180/sheetWidth)):1;
 pan(on?sheetWidth*zoom*.134:0,0);drag=null;
 scene.classList.toggle('magnified',on);
 magnify.setAttribute('aria-pressed',String(on));
 magnify.setAttribute('aria-label',on?'Fit diagram':'Zoom into diagram');
 magnify.title=on?'Drag or use arrow keys to pan. Select to fit.':'Zoom into diagram';
}
magnify.onclick=()=>{setZoom(zoom===1);paint()};
magnify.addEventListener('keydown',event=>{
 if(zoom===1)return;
 const step={ArrowUp:[0,60],ArrowDown:[0,-60],ArrowLeft:[60,0],ArrowRight:[-60,0]}[event.key];
 if(step){event.preventDefault();pan(panX+step[0],panY+step[1]);paint()}
 if(event.key==='Escape'){setZoom(false);paint()}
});
scene.addEventListener('pointerdown',event=>{
 if(zoom===1||!event.isPrimary)return;
 drag={x:event.clientX-panX,y:event.clientY-panY};
 scene.setPointerCapture(event.pointerId);
});
scene.addEventListener('pointermove',event=>{
 if(!drag||!event.isPrimary)return;
 pan(event.clientX-drag.x,event.clientY-drag.y);paint();
});
scene.addEventListener('lostpointercapture',()=>drag=null);
let level=0, targetPage=0, elapsed=0, last=0, raf=0, visible=false, paused=false;
let w,h,dpr,W,H,cx,cy,small,links,sheetWidth,cache=false;
const cycle=5600;
function layout(){
 w=scene.clientWidth;h=scene.clientHeight;
 if(!w||!h)return;
 dpr=Math.min(2,Math.max(1.35,devicePixelRatio||1));
 for(const canv of [scene,buffer]){
  canv.width=Math.round(w*dpr);canv.height=Math.round(h*dpr);
 }
 sheetWidth=paper.clientWidth;
 if(zoom>1)pan(panX,panY);
 cx=w/2;cy=h/2;
 W=Math.min(w,h*2.28);H=h;
 small=W<610;
 links=[];cache=false;
 // Smooth the elbow of each trace once, then cache arc lengths. A pulse
 // covers the same distance per frame on corners as on straight sections.
 function link(points,color,start,span,radius){
  if(targetPage===2&&color!==amber||targetPage===3&&color===amber)return;
  const pts=[points[0]],path=new Path2D();
  path.moveTo(...points[0]);
  for(let i=1;i<points.length-1;i++){
   const [x,y]=points[i],a=points[i-1],b=points[i+1];
   const da=Math.hypot(a[0]-x,a[1]-y),db=Math.hypot(b[0]-x,b[1]-y);
   const r=Math.min(radius,da/2,db/2);
   if(!r)continue;
   const p=[mix(x,a[0],r/da),mix(y,a[1],r/da)],q=[mix(x,b[0],r/db),mix(y,b[1],r/db)];
   pts.push(p);path.lineTo(...p);path.quadraticCurveTo(x,y,...q);
   for(let n=1;n<=12;n++){
    const t=n/12;pts.push([mix(mix(p[0],x,t),mix(x,q[0],t),t),mix(mix(p[1],y,t),mix(y,q[1],t),t)]);
   }
  }
  pts.push(points.at(-1));path.lineTo(...points.at(-1));
  let length=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],q=pts[i-1];if(i)length+=Math.hypot(p[0]-q[0],p[1]-q[1]);
   pts[i]=[p[0],p[1],length];
  }
  function at(t){
   const dist=length*cap(t);
   let i=1;while(i<pts.length-1&&pts[i][2]<dist)i++;
   const a=pts[i-1],b=pts[i],u=(dist-a[2])/(b[2]-a[2]||1);
   return [mix(a[0],b[0],u),mix(a[1],b[1],u)];
  }
  links.push({path,color,start,span,length,at});
 }
 // Trace the Visio polylines in sheet coordinates, before projection.
 const scale=sheetWidth/1004;
 const wire=(color,start,span,...points)=>link(points.map(([x,y])=>
  [W/2+(x-525)*scale,H/2+(y-339)*scale]),color,start,span,5*scale);
 wire(amber,0,800,[931,69],[931,40],[666,40],[666,56]);
 wire(amber,800,830,[464,61],[185,61],[185,108]);
 wire(amber,1630,970,[113,148],[79,148],[79,375],[97,375]);
 wire(amber,1630,1040,[257,148],[280,148],[280,191],[507,191],[507,137],[619,137]);
 wire(amber,1630,1300,[185,189],[185,203],[307,203],[307,404],[650,404],[650,437],[680,437]);
 wire(amber,2670,680,[619,178],[518,178],[518,210],[387,210],[387,285]);
 wire(amber,2670,760,[518,210],[210,210],[210,236]);
 for(const x of [510,620,746])wire(amber,2900,520,[518,210],[x,210],[x,226]);
 wire(amber,2930,480,[680,478],[647,478],[647,498],[698,498],[698,541],[732,541]);
 wire(amber,2930,330,[680,478],[614,478],[614,490]);
 for(const x of [587,641])wire(amber,3260,370,[614,490],[x,490],[x,557]);
 wire(amber,3630,420,[587,595],[587,611],[614,611],[614,638]);
 wire(amber,3630,420,[641,595],[641,611],[614,611],[614,638]);
 wire(blue,340,610,[804,81],[804,58],[667,58]);
 wire(blue,950,1350,[464,72],[328,72],[328,319],[344,319]);
 wire(blue,2300,420,[387,371],[387,439]);
 wire(blue,2720,1060,[387,439],[509,439],[509,575],[569,575]);
 wire(blue,2720,1330,[387,439],[509,439],[509,646],[710,646],[710,549],[731,549]);
 wire(blue,2720,1160,[387,439],[509,439],[509,646],[710,646],[710,575],[660,575]);
 for(let i=0;i<8;i++){
  const x=157+42.6*i;
  wire(amber,2600,430+i*115,[97,415],[71,415],[71,453],[x-6,453],[x-6,471]);
  wire(amber,3030+i*115,330,[x,500],[x,564]);
  wire(blue,2720,360+Math.abs(x-387)*2,[387,439],[x+6,439],[x+6,471]);
 }
 for(const [x,y] of [[510,281],[620,293],[746,281],[807,550],[282,276]]){
  const source=x===282?[[282,276],[296,276],[296,328],[344,328]]:[[x,y],[x,328],[431,328]];
  wire(green,3700,780,...source);
 }
 wire(green,4480,690,[344,328],[322,328],[322,66],[464,66]);
 wire(green,5170,420,[667,69],[804,69],[804,81]);
}
// Orthographic projection of raised rounded plates. The camera pitches
// as the paper tips back, then settles at a more readable elevation.
function camera(t){
 const angle=t*(small?.046:.072), pitch=t*(small?.51:.585);
 const A=Math.cos(angle),B=Math.sin(angle),C=Math.cos(pitch);
 return [A,B*C,-B,A*C];
}
function plane(c,m){
 c.setTransform(dpr,0,0,dpr,0,0);c.translate(cx+panX,cy+panY);c.scale(zoom,zoom);
 c.transform(...m,0,0);c.translate(-W/2,-H/2);
}
function rect(c,x,y,a,b,r){c.beginPath();c.roundRect(x,y,a,b,r)}
function grd(c,x,y,u,v,stops){
 const g=c.createLinearGradient(x,y,u,v);
 stops.forEach(([k,color])=>g.addColorStop(k,color));return g;
}
function stroke(c,obj,color,width){
 c.strokeStyle=color;c.lineWidth=width;obj?c.stroke(obj):c.stroke();
}
// All raised views share the exact same component transforms. The
// selected filter changes only the traces, their labels and their pulses.
function body(c,node,lift){
 const [ox,oy,ow,oh]=node.original;
 const scale=sheetWidth/1004;
 const delay=.32*(oy/655)+.14*(1-ox/1027);
 const z=smooth((lift-delay)/.54);
 const depth=scale*Math.min(16,oh*.24,ow*.26)*z;
 const opacity=smooth(z*4);
 if(!opacity)return;
 const a=ow*scale,b=oh*scale,r=Math.min(a*.13,b*.15,7*scale);
 const ink=node.color;
 c.save();c.globalAlpha=opacity;
 c.translate(W/2+(ox-525)*scale,H/2+(oy-339)*scale);
 c.save();c.shadowColor='rgba(0,4,16,.86)';
 c.shadowBlur=Math.min(depth*.6,10)*dpr;c.shadowOffsetY=Math.min(depth*.38,6)*dpr;
 rect(c,-a/2,-b/2,a,b,r);c.fillStyle='#010c1e';c.fill();c.restore();
 const side=grd(c,-a/2,0,a/2,0,[[0,'#172846'],[.04,'#476185'],[.13,'#233e61'],[.77,'#101e36'],[.955,'#203e64'],[1,'#0b182b']]);
 const layers=Math.ceil(depth);
 for(let k=0;k<=layers;k++){
  const height=k*depth/layers;
  rect(c,-a/2-height*.10,-b/2-height,a,b,r);
  c.fillStyle=k===1?'#587499':k===layers-2?'#0b1424':side;c.fill();
 }
 c.save();c.globalAlpha=opacity*.53;
 rect(c,-a/2,-b/2,a,b,r);c.fillStyle=ink;c.fill();c.restore();
 c.translate(-depth*.10,-depth);
 rect(c,-a/2,-b/2,a,b,r);
 if(sheetImage.naturalWidth){
  const ratio=sheetImage.naturalWidth/1050;
  c.save();c.clip();c.imageSmoothingQuality='high';
  c.drawImage(sheetImage,(ox-ow/2)*ratio,(oy-oh/2)*ratio,ow*ratio,oh*ratio,-a/2,-b/2,a,b);
  c.globalCompositeOperation='multiply';
  c.fillStyle=grd(c,-a/2,-b/2,a*.2,b*.75,[[0,ink+'52'],[.52,ink+'99'],[1,ink+'de']]);
  c.fillRect(-a/2,-b/2,a,b);c.restore();
  stroke(c,null,ink,Math.min(a*.12,3.5*scale));
 }
 c.restore();
}
function dash(c,color,scale){
 c.setLineDash(color===blue?[8*scale,3*scale]:color===green?[2*scale,4*scale]:[]);
}
// Draw notes independently of the printed sheet. An inverted copy of
// the original here would leave ghost wires behind in the filtered views.
function annotations(c,scale){
 c.save();c.translate(W/2,H/2);c.scale(scale,scale);c.translate(-525,-339);
 c.textBaseline='middle';c.textAlign='center';c.font='600 13px -apple-system,BlinkMacSystemFont,sans-serif';
 function label(str,x,y,color){
  const width=c.measureText(str).width+12;
  rect(c,x-width/2,y-10,width,20,6);c.fillStyle='#0c2039';c.fill();
  c.fillStyle=color;c.fillText(str,x,y);
 }
 if(targetPage!==3){
  label('96 V',287,61,amber);label('96 V',79,277,amber);
  label('96 V',438,191,amber);label('96 V',591,404,amber);
  label('16 V',105,439,amber);label('5 V',563,178,amber);label('12 V',644,478,amber);
  c.beginPath();
  for(let i=0;i<3;i++){
   const half=8-i*3;
   c.moveTo(614-half,638+i*3);c.lineTo(614+half,638+i*3);
  }
  stroke(c,null,amber,1.6);
 }
 if(targetPage!==2){
  label('Ethernet',325,125,blue);label('Commands',387,391,blue);
  label('Video',807,423,green);label('Sensor data',573,328,green);
 }
 c.restore();
}
function drawBoard(c,lift){
 const m=camera(smooth(lift));
 const dark=smooth((lift-.06)/.84);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);
 plane(c,m);
 paper.style.opacity=String(1-dark);
 paper.style.transform='matrix('+m.join(',')+',0,0)';
 if(dark>0){
  const sw=sheetWidth,sh=sw/1.59,x=(W-sw)/2,y=(H-sh)/2;
  c.save();c.globalAlpha=dark;
  rect(c,x,y+6,sw,sh,10);c.fillStyle='#020c1d';c.fill();
  rect(c,x,y,sw,sh,10);c.fillStyle=grd(c,x,y,x+sw,y+sh,[[0,'#193857'],[.55,'#102945'],[1,'#0c1e35']]);c.fill();
  stroke(c,null,'#a4c9f589',1.5);c.clip();
  c.save();c.lineJoin='round';c.lineCap='round';
  for(const {path,color} of links){
   dash(c,color,Math.max(.5,sw/1004));
   stroke(c,path,color,Math.max(1.1,2.2*sw/1004));
  }
  c.restore();annotations(c,sw/1004);c.restore();
 }
 for(const node of sheetParts)body(c,node,lift);
}
function flash(c,x,y,r,ink,intensity){
 if(intensity<=0)return;
 c.save();c.globalAlpha=cap(intensity);c.globalCompositeOperation='lighter';
 const light=c.createRadialGradient(x,y,0,x,y,r);
 light.addColorStop(0,ink+'e5');light.addColorStop(.25,ink+'74');light.addColorStop(1,ink+'00');
 c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function currents(c,time){
 plane(c,camera(1));
 const period=targetPage===2?4580:cycle;
 function age(start){return (time-start)%period}
 // Animate on the cached traces, leaving the selected layer readable between waves.
 c.lineCap='round';
 for(const {color,at,start,span,length} of links){
  if(time<start)continue;
  const progress=age(start)/span;
  if(progress>1.08)continue;
  const reach=Math.min(.62,42/length),r=Math.max(1.35,3.25*sheetWidth/1004);
  for(let i=7;i>0;i--){
   const t=progress-i*reach/7;
   if(t<0)continue;
   const p=at(t),q=at(t+reach/7);
   c.beginPath();c.moveTo(...p);c.lineTo(...q);
   c.globalAlpha=(8-i)/8;stroke(c,null,color,2*r*(1-i*.083));
  }
  c.globalAlpha=1;
  const [x,y]=at(progress);
  flash(c,x,y,r*5.8,color,1);
  c.beginPath();c.arc(x,y,r*.86,0,Math.PI*2);c.fillStyle='white';c.fill();
 }
}
sheetImage.addEventListener('load',()=>{cache=false;if(level)paint()});
function paint(){
 if(!w||!h)return;
 const hideZoom=level!==1||!targetPage;
 if(magnify.hidden!==hideZoom)magnify.hidden=hideZoom;
 if(!level&&!targetPage){
  paper.style.transform=paper.style.opacity='';paper.inert=false;
  paper.querySelector('span').hidden=false;
  scene.hidden=true;scene.setAttribute('aria-hidden','true');
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,scene.width,scene.height);
  return;
 }
 if(level!==1){cache=false;drawBoard(ctx,level);return}
 if(!cache){drawBoard(base,level);cache=true}
 ctx.setTransform(1,0,0,1,0,0);
 ctx.clearRect(0,0,scene.width,scene.height);
 ctx.drawImage(buffer,0,0);
 if(elapsed>0)currents(ctx,elapsed);
}
function tick(t){
 raf=0;
 if(!visible||document.hidden||paused)return;
 const dt=last?Math.min(100,t-last):0;
 last=t;
 const dest=targetPage?1:0;
 if(level!==dest){
  level=cap(level+(dest?dt/1500:-dt/830));
  elapsed=0;
 }else elapsed+=dt;
 paint();
 if(level||targetPage)raf=requestAnimationFrame(tick);
}
function schedule(){
 cancelAnimationFrame(raf);last=0;
 if(visible&&!document.hidden&&!paused&&(level||targetPage))raf=requestAnimationFrame(tick);
}
function sync(){
 const value=paused?'Play animation':'Pause animation';
 play.setAttribute('aria-label',value);play.title=value;
 play.querySelector('path').setAttribute('d',paused?'M7 4L20 12 7 20Z':'M8 5v14m8-14v14');
}
function show(i,user=true,restart=false){
 const switching=targetPage>0&&i>0;
 if(zoom>1&&(!i||(restart&&i===1)))setZoom(false);
 targetPage=i;elapsed=0;
 play.disabled=replay.disabled=prev.disabled=!i;
 $('#flow-title').textContent=views[i][0];
 $('#flow-caption').textContent=views[i][1];
 panel.dataset.view=['original','full','power','signals'][i];
 next.textContent=['Next · Full 3D','Next · Power','Next · Signals','Original drawing'][i];
 pages.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===i)));
 if(restart)level=i===1?0:1;
 paused=reduce.matches&&!restart;
 if(paused)level=i?1:0;
 if(i||level){
  paper.inert=true;paper.querySelector('span').hidden=true;
  scene.hidden=false;
  const descriptions=[
   views[0][1],
   'The original diagram in relief. Amber traces carry power, blue carries control commands and mint carries feedback. The drawing pairs each of eight speed controllers with a thruster.',
   '96 V supply through tether and distribution. 16 V to eight speed controllers, 5 V to the controller and sensors, and 12 V to the camera and lights.',
   'Commands from pilot through Ethernet to the controller and eight ESCs. Sensor readings and camera video return to the pilot.'
  ];
  scene.setAttribute('aria-label',descriptions[i]);scene.setAttribute('role','img');scene.removeAttribute('aria-hidden');
  layout();
 }
 paint();sync();schedule();
 if(user&&!switching)reveal(panel);
}
prev.onclick=()=>show(Math.max(0,targetPage-1));
next.onclick=()=>show((targetPage+1)%views.length);
pages.forEach((btn,i)=>btn.onclick=()=>{if(i!==targetPage)show(i)});
play.onclick=()=>{paused=!paused;sync();schedule()};
replay.onclick=()=>show(targetPage,false,true);
new ResizeObserver(()=>{if(targetPage||level){layout();paint()}}).observe(panel.querySelector('.flow-window'));
new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()}).observe(panel);
document.addEventListener('visibilitychange',schedule);
reduce.addEventListener('change',()=>show(targetPage,false));
show(0,false);

// The two inspectors stay independent of the longer narrated tour.
const descriptions={
 cutaway:['Inside the housing','Rotate the model and select a label to inspect the connection.'],
 navigator:['Navigator + Raspberry Pi 4','I connected the Navigator to the Pi for ArduSub. The flight controller sends each ESC a motor command.'],
 converter:['Buck converter','The 12 V surface supply feeds this converter. It delivers 5 V to the Raspberry Pi and Navigator.'],
 primary:['22.2 V · 10,500 mAh','I used this lab battery for the two T500 thrusters. Each motor has a dedicated ESC 500 controller.'],
 auxiliary:['14.8 V · 8,000 mAh','I connected the six smaller thrusters to a second battery from the university lab.'],
 esc:['Eight motor channels','I matched each motor type to a speed controller. The diagram shows two main channels and six smaller ones. Each controller regulates power to one motor.']
};
const options=['navigator','converter','primary','auxiliary','esc'];
const frame=$('#frame-view'), battery=$('#battery-view'), openFrame=$('#open-frame'), still=$('#choice .viewer');
let lastY=0, returnFocus=null,returnY=0;
function inspector(host,isFrame){
 const initial=isFrame?'exploded':'cutaway';
 host.classList.add('explorer');
 host.innerHTML='<div class="inspect-head"><strong>'+(isFrame?'Frame assembly':'Housing cutaway')+'</strong><div>'+
  (isFrame?'<button data-swap>Assemble</button>':'<button data-overview hidden>‹ All parts</button>')+
  '<button data-reset aria-label="Reset view" title="Reset view"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/></svg></button></div></div>'+
  '<div class="stage"><canvas tabindex="0" aria-label="Rotate by dragging or using arrow keys. Use plus and minus to zoom."></canvas><div class="markers"></div><div class="loading" role="status">Loading model…</div></div>'+
  '<div class="inspect-tools"><span>Drag to rotate</span><div><button data-scale=".8" aria-label="Zoom out">−</button><button data-scale="1.25" aria-label="Zoom in">+</button></div></div>'+
  (isFrame?'<div class="frame-exit"><span>Team CAD · Exploded view</span><button id="frame-next">Next · Return ↩</button></div>':
   '<div class="inspector-text" aria-live="polite"><strong></strong><p></p></div><div class="part-list" role="group" aria-label="Housing parts" hidden></div>');
 const find=q=>host.querySelector(q), stage=find('.stage'),wait=find('.loading');
 let model,ready,current=initial,failed=false;
 function select(key,instant=false){
  if(isFrame&&key!=='assembly'&&key!=='exploded')return;
  if(!isFrame&&!descriptions[key])return;
  current=key;
  if(isFrame){
   find('[data-swap]').textContent=key==='assembly'?'Explode':'Assemble';
   find('.frame-exit span').textContent=failed?'Team CAD · Front view':'Team CAD · '+(key==='assembly'?'Assembled':'Exploded view');
  }else{
   const [title,text]=descriptions[key];
   find('.inspector-text strong').textContent=title;
   find('.inspector-text p').textContent=failed&&key==='cutaway'?'Concept layout · Select a component below to read about its connections.':text;
   find('[data-overview]').hidden=key==='cutaway';
   find('.part-list').hidden=key==='cutaway'&&!failed;
   host.querySelectorAll('[data-component]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.component===key)));
  }
  model?.pose(key,instant);
  if(!isFrame&&!instant)reveal(host);
 }
 async function load(){
  try{
   await window.loadVehicle();
   model=await window.mountROV(stage,key=>{if(!isFrame)select(key)});
   wait.hidden=true;
   if(host.hidden)model.pause();else select(current,true);
  }catch(err){
   failed=true;wait.hidden=true;host.classList.add('no-model');
   const pic=document.createElement('img');
   pic.src='../assets/images/'+(isFrame?'rov-front.webp':'rov-tray.png');
   pic.alt=isFrame?'Front of the team frame':'Proposed arrangement in the housing with two batteries';
   stage.append(pic);select(current,true);
  }
 }
 if(isFrame)find('[data-swap]').onclick=()=>select(current==='assembly'?'exploded':'assembly');
 else{
  find('[data-overview]').onclick=()=>select('cutaway');
  options.forEach((key,i)=>{
   const btn=document.createElement('button');
   btn.dataset.component=key;btn.textContent=['Navigator','Converter','22.2 V','14.8 V','ESCs'][i];
   btn.onclick=()=>select(key);find('.part-list').append(btn);
  });
 }
 find('[data-reset]').onclick=()=>select(initial);
 host.querySelectorAll('[data-scale]').forEach(b=>b.onclick=()=>model?.magnify(+b.dataset.scale));
 select(initial,true);
 return {
  start(key=initial){if(model&&isFrame)model.resume();select(key,true);ready??=load();return ready},
  pause(){model?.pause()}
 };
}
const box=inspector(battery,false), frameBox=inspector(frame,true);
const watch=new IntersectionObserver(([e])=>{if(e.isIntersecting){watch.disconnect();box.start()}},{rootMargin:'420px'});
watch.observe(battery);
const center=reveal;
openFrame.onclick=()=>{
 lastY=window.scrollY;
 still.hidden=true;frame.hidden=false;openFrame.hidden=true;openFrame.setAttribute('aria-expanded','true');
 frameBox.start();frame.querySelector('[data-swap]').focus({preventScroll:true});center(frame);
};
function closeFrame(){
 frameBox.pause();frame.hidden=true;still.hidden=false;openFrame.hidden=false;openFrame.setAttribute('aria-expanded','false');
 openFrame.focus({preventScroll:true});window.scrollTo({top:lastY,behavior:'instant'});
}
$('#frame-next').onclick=closeFrame;
frame.addEventListener('keydown',e=>{if(e.key==='Escape')closeFrame()});
$('#inspect-nav').onclick=e=>{
 returnFocus=e.currentTarget;returnY=scrollY;
 watch.disconnect();box.start('navigator');
 back.hidden=false;
 battery.querySelector('[data-overview]').focus({preventScroll:true});center(battery);
};
const back=document.createElement('button');
back.className='to-pilot';back.textContent='Return to assembly ↩';back.hidden=true;
battery.append(back);
function finishNavigator(){
 box.start();back.hidden=true;
 if(returnFocus){
  returnFocus.focus({preventScroll:true});
  window.scrollTo({top:returnY,behavior:'instant'});returnFocus=null;
 }
}
back.onclick=finishNavigator;
battery.addEventListener('keydown',e=>{if(e.key==='Escape')finishNavigator()});
})();
