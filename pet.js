// The companion lives inside the ledger and never sends data off the device.
const petWrap=$('petWrap'), petButton=$('petButton'), petBubble=$('petBubble');
const petPositionKey='xiaozhangben.petPosition.v1';
let petPosition=null, petDrag=null, petTimer=0, petPhrase=0, suppressPetClick=false;
const petPhrases=['今天也一起记账吧！','摸摸头，金币充电中～','慢慢来，每一笔都算数。','整理账单时我陪着你。'];
try {
  const p=JSON.parse(localStorage.getItem(petPositionKey)||'null');
  if(p && Number.isFinite(p.x) && Number.isFinite(p.y)) petPosition=p;
} catch {}
function placePet(x,y) {
  const size=petWrap.getBoundingClientRect(), w=size.width||64, h=size.height||64;
  const maxX=Math.max(4,window.innerWidth-w-4), maxY=Math.max(4,window.innerHeight-h-8);
  petPosition={x:Math.min(maxX,Math.max(4,x)),y:Math.min(maxY,Math.max(4,y))};
  Object.assign(petWrap.style,{left:petPosition.x+'px',top:petPosition.y+'px',right:'auto',bottom:'auto'});
  petWrap.classList.toggle('bubbleBelow',petPosition.y<90);
  petWrap.classList.toggle('bubbleRight',petPosition.x<window.innerWidth/2);
}
function showPetMessage(message) {
  if(petWrap.hidden) return;
  petBubble.textContent=message; petBubble.hidden=false;
  clearTimeout(petTimer); petTimer=setTimeout(()=>{petBubble.hidden=true;},3500);
  petButton.classList.remove('petHappy');
  void petButton.offsetWidth;
  petButton.classList.add('petHappy');
}
function syncPet() {
  const enabled=preferences.petEnabled!==false;
  $('petEnabled').checked=enabled; petWrap.hidden=!enabled;
  if(!enabled) {petBubble.hidden=true;return;}
  if(petPosition) placePet(petPosition.x,petPosition.y);
}
$('petEnabled').onchange=()=>{
  const p=getPreferences(); p.petEnabled=$('petEnabled').checked;
  savePreferences(p); syncPet();
};
petButton.addEventListener('pointerdown',e=>{
  if(e.button!==0) return;
  const r=petWrap.getBoundingClientRect();
  petDrag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:r.left,y:r.top,moved:false};
  suppressPetClick=false; petButton.setPointerCapture(e.pointerId);
});
petButton.addEventListener('pointermove',e=>{
  if(!petDrag || petDrag.id!==e.pointerId) return;
  const dx=e.clientX-petDrag.startX, dy=e.clientY-petDrag.startY;
  if(!petDrag.moved && Math.hypot(dx,dy)<6) return;
  petDrag.moved=true; petBubble.hidden=true; placePet(petDrag.x+dx,petDrag.y+dy);
});
function endPetDrag(e) {
  if(!petDrag || petDrag.id!==e.pointerId) return;
  if(petDrag.moved) {
    suppressPetClick=true;
    try {localStorage.setItem(petPositionKey,JSON.stringify(petPosition));} catch {}
  }
  petDrag=null;
}
petButton.addEventListener('pointerup',endPetDrag);
petButton.addEventListener('pointercancel',endPetDrag);
petButton.onclick=()=>{
  if(suppressPetClick) {suppressPetClick=false;return;}
  showPetMessage(petPhrases[petPhrase++%petPhrases.length]);
};
window.addEventListener('resize',()=>{if(petPosition && !petWrap.hidden) placePet(petPosition.x,petPosition.y);});
$('entryForm').addEventListener('submit',()=>{
  setTimeout(()=>{if(!$('editor').open) showPetMessage('记好啦，做得好！');},0);
});
// Also refresh the setting after restoring a backup.
const renderBeforePet=render;
render=function(){renderBeforePet();syncPet();};
syncPet();
