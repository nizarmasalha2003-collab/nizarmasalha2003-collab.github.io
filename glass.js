const all=(selector,parent=document)=>[...parent.querySelectorAll(selector)];
function switcher(container,buttons,panels){
 const controls=all(buttons,container), panes=all(panels,container);
 const show=pos=>{
  controls.forEach((item,i)=>item.setAttribute("aria-pressed",String(i===pos)));
  panes.forEach((pane,i)=>pane.hidden=pos!==i);
 };
 controls.forEach((control,i)=>control.addEventListener("click",()=>show(i)));
 show(controls.findIndex(button=>button.getAttribute("aria-pressed")==="true"));
}
all(".viewer").forEach(node=>switcher(node,'button','.model img'));
all(".drawings").forEach(node=>switcher(node,'button','.artifact'));
const viewer=document.querySelector("dialog");
if(viewer){
 const big=viewer.querySelector("img");
 all(".enlarge").forEach(link=>link.addEventListener("click",e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||!viewer.showModal)return;
  e.preventDefault();
  big.src=link.href;
  big.alt=link.querySelector('img').alt;
  viewer.showModal();
  viewer.scrollTo(0,0);
 }));
 viewer.addEventListener("click",e=>{
  if(e.target===big)big.classList.toggle("zoom");
  else viewer.close();
 });
 viewer.addEventListener("close",()=>big.classList.remove("zoom"));
}
const nav=all('.overview .rail a[href^="#"],.chapters a');
if(nav.length){
 const sections=nav.map(a=>document.querySelector(a.hash));
 const track=()=>{
   let current=sections.findLastIndex(section=>section.getBoundingClientRect().top<innerHeight*.35);
   if(scrollY+innerHeight>=document.documentElement.scrollHeight-8)current=nav.length-1;
   nav.forEach((a,i)=>i===Math.max(0,current)?a.setAttribute("aria-current","location"):a.removeAttribute("aria-current"));
 };
 window.addEventListener('scroll',track,{passive:true});
 window.addEventListener('resize',track);
 track();
}

