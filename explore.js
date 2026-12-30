(()=>{
const url=new URL('./assets/3d/',document.currentScript.src);
const chapters=[
 ['assembly','Subsea inspection','A view from the boat','Could we inspect offshore structures in the Gulf without putting a diver at risk?','Commercial ROVs exceeded our budget, so we designed our own tethered robot.'],
 ['cutaway','Inside the housing','One tube, two jobs','I moved propulsion power onboard. The CAD layout places two batteries below the electronics tray and eight motor controllers above it.','Select a wiring group to trace its path.'],
 ['navigator','Navigator and Raspberry Pi 4','A command from the pilot','We planned to use a PS5 controller at the surface. In our design, ArduSub turns those inputs into individual motor commands using the Raspberry Pi and Navigator flight controller.','The control electronics need a steady 5 V supply.'],
 ['converter','Buck converter','From 12 V to 5 V','A separate supply on the boat feeds 12 V to the converter. The converter steps it down to 5 V for the Raspberry Pi and Navigator.','The motors draw power from two batteries onboard.'],
 ['primary','Main propulsion · 10,500 mAh','The 22.2 V pack','I reused this lab battery for the two T500 thrusters. Each has its own ESC 500 speed controller.','A second pack handles the six smaller thrusters.'],
 ['auxiliary','Auxiliary propulsion · 8,000 mAh','The 14.8 V pack','I used a second battery from the lab to power six smaller thrusters on their own circuit.','Both groups need a way to turn a control signal into thrust.'],
 ['esc','Electronic speed controllers','Where power meets the command','Each ESC receives a command from the controller and regulates power from a battery to one motor. That determines how fast the motor turns and in which direction.','The drawing includes two main and six auxiliary controller channels.'],
 ['propulsion','Propulsion','Eight thruster positions','The team model has two main thruster positions, a vertical pair for depth and four angled positions at the rear.','The two T500s provide the main thrust. The smaller motors control depth and help the pilot maneuver.'],
 ['complete','The assembled ROV','The link to the surface','I designed the tether link to carry pilot commands to the vehicle and video back to the surface.','I mapped power and communications in Visio. We assembled the ROV and checked power and thruster controls on land.']
];
const labels=['ROV','Housing','Navigator','Converter','22.2 V','14.8 V','ESCs','Thrusters','Full ROV'];
const indexFor=key=>chapters.findIndex(([mode])=>mode===key);
const details={
 navigator:'Navigator + Pi',converter:'Buck converter',primary:'22.2 V pack',auxiliary:'14.8 V pack',esc:'Speed controllers'
};
const root=document.createElement('section');
const cover=document.querySelector('.spotlight'),roleLink=cover.querySelector('.role-link');
root.id='tour';root.hidden=true;root.tabIndex=-1;
root.className='explorer';root.setAttribute('aria-label','Interactive subsea ROV');
const icon=(path)=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
root.innerHTML=`
<header><strong>${icon('M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5')}Subsea ROV</strong>
<div class="views" role="group" aria-label="Assembly view"><button data-mode="assembly">Assembly</button><button data-mode="exploded">Exploded</button><button data-mode="cutaway">Cutaway</button></div>
<button class="dismiss" aria-label="Close 3D viewer">${icon('M6 6l12 12M6 18 18 6')}</button></header>
<div class="display">
 <div class="stage"><canvas aria-label="3D model. Drag or use arrow keys to rotate. Pinch or use plus and minus to zoom. Home resets the camera." tabindex="0"></canvas><div class="markers"></div>
 <div class="loading" role="status">Loading model…</div></div>
 <div class="mobile-parts" aria-label="Housing components">${[2,3,4,5,6].map(i=>'<button type="button" data-inside="'+i+'">'+labels[i]+'</button>').join('')}</div>
 <div class="route-bar" role="group" aria-label="Highlight a wiring group" hidden>
 <button type="button" data-route="all" aria-pressed="true">All wires</button>
 <button type="button" data-route="power" aria-pressed="false">Power</button>
 <button type="button" data-route="control" aria-pressed="false">Signals</button>
 <button type="button" data-route="motor" aria-pressed="false">Motors</button>
 </div>
 <div class="context-bar" hidden>
 <button type="button" class="to-housing" aria-label="Back to housing overview">${icon('M14 6l-6 6 6 6')}Housing</button><span></span>
 </div>
 <div class="instruments"><span class="gesture">Drag to rotate · Scroll to zoom</span><div>
 <button aria-label="Zoom out" data-zoom="0.8">${icon('M5 12h14')}</button><button aria-label="Zoom in" data-zoom="1.25">${icon('M5 12h14M12 5v14')}</button>
 <button aria-label="Reset view" class="recenter">${icon('M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7')}Reset</button></div></div>
 <small class="modelnote"></small>
</div>
<aside>
 <div class="steps" role="group" aria-label="Explore components">${labels.map((x,i)=>'<button aria-label="Show '+x+'" title="'+x+'" data-i="'+i+'"><i></i></button>').join('')}</div>
 <div class="reader" tabindex="0" role="region" aria-label="Scroll to explore the vehicle">
 ${chapters.map(([key,category,title,text,note],i)=>'<section data-i="'+i+'"><div><small>'+category+'</small><h2>'+title+'</h2><p>'+text+'</p><p>'+note+'</p></div></section>').join('')}
 </div>
 <div class="traverse"><button class="previous">Previous</button><button class="forth">Next</button></div>
</aside>`;
cover.after(root);
const $=sel=>root.querySelector(sel),each=(sel,fn)=>root.querySelectorAll(sel).forEach(fn);
let model,init,current=0,busy=false,lastTrigger,mode;
const reader=$('.reader'),blocks=[...reader.children],stage=$('.stage');
function readFile(file){
 return new Promise((resolve,reject)=>{
 const tag=document.createElement('script');tag.src=new URL(file+'?v=entry10',url);tag.onload=resolve;tag.onerror=reject;document.head.append(tag);
 });
}
let source;
window.loadVehicle=()=>source??=Promise.all(['render.js','parts.js'].map(readFile));
const wiringNotes={
 all:'Concept layout · Scaled components and illustrative wiring',
 power:'Two propulsion packs · Separate 12 V supply for the 5 V controls',
 control:'Control signals from Navigator · Camera link to Raspberry Pi',
 motor:'Motor leads from the controllers to the rear end cap'
};
function highlight(name){
 each('[data-route]',btn=>btn.setAttribute('aria-pressed',String(btn.dataset.route===name)));
 $('.modelnote').textContent=wiringNotes[name];model?.setRoute?.(name);
}
each('[data-route]',b=>b.onclick=()=>highlight(b.dataset.route));
function choose(index,focus=true,override=null,instant=false){
 current=index;mode=override||(chapters[index][0]==='complete'?'assembly':chapters[index][0]);
 if(focus)reader.scrollTop=blocks[index].offsetTop;
 each('.steps button',(btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
 each('.views button',btn=>btn.setAttribute('aria-pressed',String((details[mode]?'cutaway':mode)===btn.dataset.mode)));
 $('.previous').disabled=index===0;
 $('.forth').textContent=index===chapters.length-1?'My design process ↓':'Next · '+$('.steps button[data-i="'+(index+1)+'"]').title;
 $('.context-bar').hidden=!details[mode]||root.classList.contains('fallback');
 $('.context-bar span').textContent=details[mode]||'';
 $('.modelnote').textContent=details[mode]?'Proposed layout · Scaled components':mode==='exploded'?'Team CAD · Parts separated for clarity':mode==='propulsion'?'CAD layout · 2 main and 6 auxiliary positions':'Team vehicle CAD';
 $('.route-bar').hidden=mode!=='cutaway'||root.classList.contains('fallback');
 if(model)model.pose(mode,instant);
 if(!$('.route-bar').hidden)highlight('all');
}
const select=i=>choose(i);
each('[data-inside]',b=>b.onclick=()=>select(Number(b.dataset.inside)));
$('.to-housing').onclick=()=>choose(1);
each('[data-mode]',btn=>btn.onclick=()=>choose(btn.dataset.mode==='cutaway'?1:0,true,btn.dataset.mode));
each('.steps button',(b,i)=>b.onclick=()=>select(i));
each('[data-zoom]',btn=>btn.onclick=()=>model?.magnify(Number(btn.dataset.zoom)));
$('.recenter').onclick=()=>model?.reset();
$('.previous').onclick=()=>select(Math.max(0,current-1));
$('.forth').onclick=()=>{
 if(current<chapters.length-1)select(current+1);
 else {closeTour(false);roleLink.click()}
};
$('.dismiss').onclick=()=>closeTour(true);
reader.onscroll=()=>{
 if(root.hidden||busy)return;
 busy=true;requestAnimationFrame(()=>{
  busy=false;if(root.hidden)return;
  const i=blocks.findLastIndex(node=>node.offsetTop<=reader.scrollTop+reader.clientHeight*.49);
  if(i>=0&&i!==current)choose(i,false);
 });
};
new ResizeObserver(()=>{if(!root.hidden)reader.scrollTop=blocks[current].offsetTop}).observe(reader);
function closeTour(returnToTrigger){
 ++entry;opening=false;clearEntry();
 model?.pause();root.hidden=true;cover.hidden=false;
 if(['#explore-3d','#power-3d'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
 if(returnToTrigger){
  lastTrigger?.focus({preventScroll:true});
  window.scrollTo({top:originY,behavior:'instant'});
  if(!still.matches&&cover.animate){
   cover.animate([{opacity:.45,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
  }
 }
}
root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeTour(true)}});
const showFallback=()=>{
 root.classList.add('fallback');
 blocks[1].querySelector('p:last-child').textContent='Use Next to read about each component.';
 $('.markers').replaceChildren();
 $('.context-bar').hidden=true;$('.route-bar').hidden=true;
 $('.loading').innerHTML='<p>3D is unavailable here. You can still browse the project views.</p>';
 const pic=document.createElement('img');pic.alt='Team CAD of the ROV and electrical layout';stage.append(pic);
 model={pose:m=>{pic.src=new URL('../images/rov-'+(m==='assembly'?'entry.webp':m==='propulsion'?'source-cad.webp':'tray.png'),url);$('.modelnote').textContent='Static project image · 3D unavailable'},pause(){},resume(){}};
 model.pose(mode);
};
const still=matchMedia('(prefers-reduced-motion: reduce)');
const portraitBar=document.querySelector('.identity');
const poster=cover.querySelector('.hero');
let entry=0,opening=false,animations=[],originY=0;
function clearEntry(){
 for(const a of animations)a.cancel();
 animations=[];
 root.classList.remove('warming','arriving');
 cover.classList.remove('departing','preparing');
 cover.removeAttribute('aria-busy');
 cover.inert=false;
}
function move(node,frames,duration,delay=0,easing='cubic-bezier(.22,.75,.18,1)'){
 const a=node.animate(frames,{duration,delay,easing,fill:'both'});
 animations.push(a);
 return a;
}
function openScene(){
 const from=poster.getBoundingClientRect(),oldTop=cover.getBoundingClientRect().top;
 const headerY=portraitBar.getBoundingClientRect().top;
 const fly=model.enter&&!still.matches&&mode==='assembly'&&from.bottom>0&&from.top<innerHeight&&!!root.animate;
 root.classList.remove('warming');
 cover.classList.remove('preparing');cover.removeAttribute('aria-busy');
 if(fly){
  cover.classList.add('departing');cover.inert=true;
  root.classList.add('arriving');
 }else cover.hidden=true;
 // Leave the complete identity in view on taller displays. On phones the
 // explorer uses all available space above the navigation bar.
 const edge=innerHeight<=440?8:innerWidth<=740?12:innerHeight<660?16:0;
 const y=edge?root.getBoundingClientRect().top+scrollY-edge:0;
 window.scrollTo({top:y,behavior:'instant'});
 root.focus({preventScroll:true});
 model.resume();choose(current,true,mode,true);
 if(!fly)return;
 const bounds=stage.getBoundingClientRect(),canvas=$('canvas');
 const px=model.enter();
 const scale=Math.min(from.width/728,from.height/420)/px;
 const dx=from.x+from.width/2-bounds.x-bounds.width/2;
 const dy=from.y+from.height/2-bounds.y-bounds.height/2;
 const shift=oldTop-cover.getBoundingClientRect().top;
 const ease='cubic-bezier(.32,.02,.12,1)';
 move(cover,[{opacity:1,transform:'translateY('+shift+'px)'},{opacity:0,transform:'translateY('+(shift-16)+'px)'}],240);
 const dh=headerY-portraitBar.getBoundingClientRect().top;
 if(dh)move(portraitBar,[{transform:'translateY('+dh+'px)'},{transform:'none'}],510);
 // Only the projection's position and scale move in CSS. All rotation
 // and lighting is rendered by the vehicle camera.
 const flight=move(canvas,[
  {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},
  {transform:'none'}
 ],1000,0,ease);
 for(const [selector,offset,delay] of [['header','0,-9px',270],['aside','0,18px',360],['.instruments','0,8px',460],['.modelnote','0,6px',485]]){
  move($(selector),[{opacity:0,transform:'translate('+offset+')'},{opacity:1,transform:'none'}],480,delay);
 }
 flight.onfinish=()=>{cover.hidden=true;clearEntry()};
}
async function launch(e){
 if(opening||!root.hidden)return;
 const id=++entry;opening=true;
 cover.getAnimations().forEach(a=>a.cancel());
 lastTrigger=e.currentTarget;originY=scrollY;
 const key=lastTrigger.dataset.openRov;
 cover.classList.add('preparing');cover.setAttribute('aria-busy','true');
 root.classList.add('warming');root.hidden=false;
 choose(Math.max(0,indexFor(key)),true,key==='exploded'?key:null,true);
 if(!init)init=(async()=>{
  try{
   await window.loadVehicle();
   model=await window.mountROV(stage,key=>choose(indexFor(key)));
   $('.loading').hidden=true;
   if(root.hidden)model.pause();
  }catch(error){console.warn('Unable to initialize ROV viewer',error);showFallback()}
 })();
 await init;
 if(id!==entry)return;
 opening=false;
 openScene();
}
document.addEventListener('keydown',e=>{
 if(opening&&e.key==='Escape'){e.preventDefault();closeTour(true)}
});
document.querySelectorAll('[data-open-rov]').forEach(btn=>{
 btn.onclick=launch;
 // Start fetching on intent, while the visitor still sees the poster.
 for(const event of ['pointerenter','focus','pointerdown'])btn.addEventListener(event,()=>{
  if(!navigator.connection?.saveData)window.loadVehicle().catch(()=>{source=null});
 },{once:true});
});
function autoOpen(){
 if(root.hidden&&['#explore-3d','#power-3d'].includes(location.hash)){
  const trigger=cover.querySelector('.start-tour');
  trigger.click();
  if(location.hash==='#power-3d')choose(1,true,null,true);
 }
}
window.addEventListener('hashchange',autoOpen);
autoOpen();
if(matchMedia('(pointer:coarse)').matches)$('.gesture').textContent='Drag · Pinch to zoom';
})();
