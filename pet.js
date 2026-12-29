// The companion follows the usable viewport perimeter when it is not being dragged.
const petWrap=$('petWrap'), petButton=$('petButton'), petBubble=$('petBubble');
const petPositionKey='xiaozhangben.petPosition.v1';
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
const petPhrases=['今天也一起记账吧！','摸摸头，金币充电中～','慢慢来，每一笔都算数。','整理账单时我陪着你。'];
let petPosition=null, petDrag=null, petTimer=0, petPhrase=0, suppressPetClick=false;
let walkTimer=0, frame=0, direction=1, initialized=false;
const petGestures=['petGestureWave','petGestureHop','petGestureSpin','petGestureSleep','petGestureCheer'];
let gestureTimer=0, gestureIndex=0, lastGesture='';
try {
  const p=JSON.parse(localStorage.getItem(petPositionKey)||'null');
  if(p && Number.isFinite(p.x) && Number.isFinite(p.y)) petPosition=p;
} catch {}
function petBounds() {
  const r=$('petBounds').getBoundingClientRect(), v=window.visualViewport;
  const zoom=v && v.scale>1.01 ? v.scale : 1, size=62/zoom;
  const left=zoom>1?Math.max(r.left,v.offsetLeft+4/zoom):r.left;
  const top=zoom>1?Math.max(r.top,v.offsetTop+4/zoom):r.top;
  const right=zoom>1?Math.min(r.right,v.offsetLeft+v.width-4/zoom):r.right;
  const bottom=zoom>1?Math.min(r.bottom,v.offsetTop+v.height-88/zoom):r.bottom;
  return {left,top,right:Math.max(left,right-size),bottom:Math.max(top,bottom-size)};
}
function clampPet(p,b) {
  return {x:Math.max(b.left,Math.min(b.right,p.x)),y:Math.max(b.top,Math.min(b.bottom,p.y))};
}
// Distance clockwise from the top-left corner of the usable rectangle.
function projectPet(p,b) {
  const q=clampPet(p,b), w=b.right-b.left, h=b.bottom-b.top;
  const options=[
    {x:q.x,y:b.top,d:q.y-b.top,s:q.x-b.left},
    {x:b.right,y:q.y,d:b.right-q.x,s:w+q.y-b.top},
    {x:q.x,y:b.bottom,d:b.bottom-q.y,s:w+h+b.right-q.x},
    {x:b.left,y:q.y,d:q.x-b.left,s:2*w+h+b.bottom-q.y}
  ];
  return options.reduce((a,c)=>c.d<a.d?c:a);
}
function pointOnPetEdge(s,b) {
  const w=b.right-b.left,h=b.bottom-b.top,total=2*(w+h);
  if(!total) return {x:b.left,y:b.top};
  s=((s%total)+total)%total;
  if(s<=w) return {x:b.left+s,y:b.top};
  s-=w; if(s<=h) return {x:b.right,y:b.top+s};
  s-=h; if(s<=w) return {x:b.right-s,y:b.bottom};
  return {x:b.left,y:b.bottom-(s-w)};
}
function placePet(p) {
  petPosition=clampPet(p,petBounds());
  const scale=window.visualViewport?.scale||1;
  Object.assign(petWrap.style,{left:petPosition.x+'px',top:petPosition.y+'px',right:'auto',bottom:'auto',
    transform:scale>1.01?'scale('+(1/scale)+')':'none'});
  petWrap.classList.toggle('bubbleBelow',petPosition.y<90);
  petWrap.classList.toggle('bubbleRight',petPosition.x<window.innerWidth/2);
}
function savePetPosition() {
  try {localStorage.setItem(petPositionKey,JSON.stringify(petPosition));} catch {}
}
function stopPetMotion() {
  clearTimeout(walkTimer); cancelAnimationFrame(frame); frame=0;
  clearTimeout(gestureTimer); petButton.classList.remove(...petGestures);
  petButton.classList.remove('petWalking');
}
function petCanWalk() {
  return preferences.petMotion!==false && !petWrap.hidden && !petDrag && !document.hidden && !document.querySelector('dialog[open]') && !motionPreference.matches;
}
function playPetGesture(gesture) {
  if(!petCanWalk()) return;
  clearTimeout(gestureTimer);
  petButton.classList.remove(...petGestures);
  void petButton.offsetWidth;
  petButton.classList.add(gesture); lastGesture=gesture;
  gestureTimer=setTimeout(()=>petButton.classList.remove(...petGestures),2200);
}
function schedulePetWalk(delay=3500+Math.random()*4500, allowGesture=true) {
  clearTimeout(walkTimer);
  if(!petCanWalk()) return;
  walkTimer=setTimeout(()=>{
    if(!petCanWalk()) return;
    if(allowGesture && Math.random()<.55) {
      const choices=petGestures.filter(g=>g!==lastGesture);
      playPetGesture(choices[Math.floor(Math.random()*choices.length)]);
      schedulePetWalk(2600+Math.random()*2500,false);
    } else walkPet();
  },delay);
}
function walkPet() {
  if(!petCanWalk()) return;
  const b=petBounds(), start=projectPet(petPosition,b), total=2*(b.right-b.left+b.bottom-b.top);
  if(!total) return;
  if(Math.random()<.35) direction*=-1;
  const distance=Math.min(total/3,40+Math.random()*85)*direction;
  const duration=Math.abs(distance)*24, began=performance.now();
  const next=pointOnPetEdge(start.s+Math.sign(distance)*8,b);
  petButton.classList.toggle('petFacingLeft',next.x<start.x || (next.x===start.x && direction<0));
  petButton.classList.remove('petHappy'); petButton.classList.add('petWalking');
  function step(now) {
    if(!petCanWalk()) {stopPetMotion();return;}
    const t=Math.min(1,(now-began)/duration), ease=t*t*(3-2*t);
    const p=pointOnPetEdge(start.s+distance*ease,b);
    const ahead=pointOnPetEdge(start.s+distance*ease+Math.sign(distance)*2,b);
    if(Math.abs(ahead.x-p.x)>0.1) petButton.classList.toggle('petFacingLeft',ahead.x<p.x);
    placePet(p);
    if(t<1) frame=requestAnimationFrame(step);
    else {
      frame=0; petButton.classList.remove('petWalking'); savePetPosition();
      schedulePetWalk(4500+Math.random()*6500);
    }
  }
  frame=requestAnimationFrame(step);
}
function snapPet(animate=true) {
  stopPetMotion();
  const b=petBounds(), target=projectPet(petPosition,b), from={...petPosition};
  if(!animate || motionPreference.matches) {placePet(target);savePetPosition();schedulePetWalk();return;}
  const began=performance.now();
  function step(now) {
    const t=Math.min(1,(now-began)/280), ease=1-Math.pow(1-t,3);
    placePet({x:from.x+(target.x-from.x)*ease,y:from.y+(target.y-from.y)*ease});
    if(t<1) frame=requestAnimationFrame(step);
    else {frame=0;savePetPosition();schedulePetWalk();}
  }
  frame=requestAnimationFrame(step);
}
function showPetMessage(message,mood='happy') {
  if(petWrap.hidden) return;
  stopPetMotion();
  if(petPosition) placePet(projectPet(petPosition,petBounds()));
  petBubble.textContent=message; petBubble.hidden=false;
  clearTimeout(petTimer); petTimer=setTimeout(()=>{petBubble.hidden=true;petButton.classList.remove('petHappy');schedulePetWalk();},3500);
  petButton.classList.remove('petHappy');
  petButton.classList.toggle('petConcerned',mood==='concerned');
  void petButton.offsetWidth;
  petButton.classList.add('petHappy');
}
function syncPet() {
  const enabled=preferences.petEnabled!==false;
  $('petEnabled').checked=enabled; petWrap.hidden=!enabled;
  if(!enabled) {stopPetMotion();petBubble.hidden=true;return;}
  if(!initialized) {
    const b=petBounds();
    const initial=petPosition || {x:b.right,y:b.top+(b.bottom-b.top)*.55};
    placePet(projectPet(initial,b)); initialized=true; schedulePetWalk();
  }
}
$('petEnabled').onchange=()=>{
  const p=getPreferences(); p.petEnabled=$('petEnabled').checked;
  savePreferences(p); syncPet();
  if(!petWrap.hidden) {placePet(projectPet(petPosition,petBounds()));schedulePetWalk();}
};
$('resetPetPosition').onclick=()=>{
  const p=getPreferences();p.petEnabled=true;
  if(!savePreferences(p)) return;
  syncPet(); const b=petBounds();
  placePet({x:b.right,y:b.top+(b.bottom-b.top)*.55});savePetPosition();
  $('status').textContent='精灵已移回右侧边缘。';
};
petButton.addEventListener('pointerdown',e=>{
  if(e.button!==0) return;
  stopPetMotion(); petBubble.hidden=true;
  const r=petWrap.getBoundingClientRect();
  petDrag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:r.left,y:r.top,moved:false};
  suppressPetClick=false; petButton.setPointerCapture(e.pointerId);
});
petButton.addEventListener('pointermove',e=>{
  if(!petDrag || petDrag.id!==e.pointerId) return;
  const dx=e.clientX-petDrag.startX, dy=e.clientY-petDrag.startY;
  if(!petDrag.moved && Math.hypot(dx,dy)<6) return;
  petDrag.moved=true; placePet({x:petDrag.x+dx,y:petDrag.y+dy});
});
function endPetDrag(e) {
  if(!petDrag || petDrag.id!==e.pointerId) return;
  const moved=petDrag.moved; petDrag=null;
  if(moved) {suppressPetClick=true;snapPet();}
  else schedulePetWalk();
}
petButton.addEventListener('pointerup',endPetDrag);
petButton.addEventListener('pointercancel',endPetDrag);
petButton.onclick=()=>{
  if(suppressPetClick) {suppressPetClick=false;return;}
  const limit=preferences.budgets[month]||0;
  const spent=entries.filter(e=>e.type==='expense' && e.date.startsWith(month)).reduce((s,e)=>s+e.cents,0);
  if(limit && spent>=limit && petPhrase++%3===0) {showPetMessage('这个月的预算用完啦，留意一下哦。','concerned');return;}
  if(limit && spent>=limit*.8 && petPhrase++%3===0) {showPetMessage('预算快到啦，一起留意支出吧。','concerned');return;}
  showPetMessage(petPhrases[petPhrase++%petPhrases.length]);
  playPetGesture(petGestures[gestureIndex++%petGestures.length]);
};
window.addEventListener('resize',()=>{
  if(!initialized || petWrap.hidden) return;
  stopPetMotion(); placePet(projectPet(petPosition,petBounds())); schedulePetWalk();
});
if(window.visualViewport) {
  const keepPetVisible=()=>{
    if(!initialized || petWrap.hidden || petDrag || document.querySelector('dialog[open]')) return;
    stopPetMotion();placePet(projectPet(petPosition,petBounds()));schedulePetWalk();
  };
  window.visualViewport.addEventListener('resize',keepPetVisible);
  window.visualViewport.addEventListener('scroll',keepPetVisible);
}
function pausePet() {
  stopPetMotion();
  if(initialized && !petDrag && petPosition) placePet(projectPet(petPosition,petBounds()));
}
document.addEventListener('visibilitychange',()=>{pausePet();schedulePetWalk();});
// Pause while a dialog is open and resume after it closes.
const petObserver=new MutationObserver(()=>{
  if(document.querySelector('dialog[open]')) {pausePet();petBubble.hidden=true;}
  else schedulePetWalk();
});
petObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
motionPreference.addEventListener('change',()=>{stopPetMotion();schedulePetWalk();});
$('entryForm').addEventListener('submit',()=>{
  setTimeout(()=>{if(!$('editor').open) showPetMessage('记好啦，做得好！');},0);
});
const renderBeforePet=render;
render=function(){renderBeforePet();syncPet();};
syncPet();
