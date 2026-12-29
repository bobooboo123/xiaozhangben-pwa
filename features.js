// Additional settings are kept separately from the original bill storage.
const prefKey = 'xiaozhangben.preferences.v1';
const palette = ['#626bd1','#89bcae','#e8be71','#78a9df','#a99be1','#9bcdd7','#818fc5','#c2c9e4'];
const defaults = () => ({budgets:{}, accounts:[
  {id:'wechat',name:'微信',opening:0},{id:'alipay',name:'支付宝',opening:0},{id:'bank',name:'银行卡',opening:0}
], transfers:[]});
function validPreferences(p) {
  return p && p.budgets && typeof p.budgets === 'object' && !Array.isArray(p.budgets)
    && (p.theme === undefined || ['lavender','mint','peach'].includes(p.theme))
    && (p.petEnabled === undefined || typeof p.petEnabled === 'boolean')
    && (p.petMotion === undefined || typeof p.petMotion === 'boolean')
    && (p.appearance === undefined || ['light','dark','auto'].includes(p.appearance))
    && validCustomList(p.customCategories)
    && validExtraPreferences(p)
    && Object.entries(p.budgets).every(([m,c]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && Number.isSafeInteger(c) && c >= 0)
    && Array.isArray(p.accounts) && p.accounts.length <= 100 && p.accounts.every(a =>
      a && typeof a.id === 'string' && typeof a.name === 'string' && a.name.length > 0 && a.name.length <= 20 && Number.isSafeInteger(a.opening))
    && new Set(p.accounts.map(a => a.id)).size === p.accounts.length
    && Array.isArray(p.transfers) && p.transfers.every(t => t && typeof t.id === 'string'
      && t.from !== t.to && p.accounts.some(a => a.id === t.from) && p.accounts.some(a => a.id === t.to)
      && Number.isSafeInteger(t.cents) && t.cents > 0 && typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date));
}
let preferences = defaults();
try {
  const saved = JSON.parse(localStorage.getItem(prefKey) || 'null');
  if (saved && validPreferences(saved)) preferences = saved;
  else if(saved!==null) {storageLocked=true;alert('账户和设置读取异常，已暂停写入。');}
} catch { storageLocked=true;alert('账户和预算设置读取失败，已暂停写入。'); }
function getPreferences() { return JSON.parse(JSON.stringify(preferences)); }
function savePreferences(p) {
  if(storageLocked) {alert('原始数据读取异常，已暂停写入。');return false;}
  if(!captureSnapshot()) return false;
  try { localStorage.setItem(prefKey,JSON.stringify(p)); preferences=p; refreshCustomCategories(p.customCategories); return true; }
  catch { alert('设置保存失败，请检查设备存储。'); return false; }
}
const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const accountName = id => preferences.accounts.find(a => a.id === id)?.name || '未指定';
function accountBalance(a) {
  return a.opening + entries.filter(e => e.accountId === a.id).reduce((s,e) => s+(e.type === 'income' ? e.cents : -e.cents),0)
    + preferences.transfers.reduce((s,t) => s+(t.to === a.id ? t.cents : 0)-(t.from === a.id ? t.cents : 0),0);
}
function optionList(id, includeNone, selected) {
  const el=$(id); el.replaceChildren();
  if (includeNone) { const o=node('option','','未指定'); o.value=''; el.append(o); }
  preferences.accounts.forEach(a => {const o=node('option','',a.name); o.value=a.id; el.append(o);});
  if (selected !== undefined) el.value=selected;
}
function quickCategories() {
  syncCategoryPicker();
}
const originalSetType=setType, originalOpenEditor=openEditor;
setType = function(t,selected) { originalSetType(t,selected); quickCategories(); };
openEditor = function(e=null) {
  originalOpenEditor(e);
  let last=''; try {last=localStorage.getItem('xiaozhangben.lastAccount')||'';} catch {}
  const suggested=preferences.accounts.some(a=>a.id===last) ? last : (preferences.accounts[0]?.id||'');
  optionList('entryAccount',true,e ? (e.accountId||'') : suggested);
  quickCategories();
};
$('category').onchange=quickCategories;
const originalSubmit=$('entryForm').onsubmit;
$('entryForm').onsubmit = event => {
  const account=$('entryAccount').value;
  originalSubmit(event);
  if (!$('editor').open && account) {
    try {localStorage.setItem('xiaozhangben.lastAccount',account);} catch {}
  }
};
function showBudget(exp) {
  const box=$('budgetDisplay'), limit=preferences.budgets[month]||0; box.replaceChildren();
  if (!limit) { box.append(node('p','muted','尚未设置本月预算')); return; }
  const remaining=limit-exp, percent=exp/limit*100;
  box.append(node('p','budgetAmount',remaining >= 0 ? '剩余 '+money(remaining) : '已超支 '+money(-remaining)));
  const track=node('div','track'), fill=node('div','fill'); fill.style.width=Math.min(100,percent)+'%';
  if (remaining < 0) fill.style.background='#b64c43';
  track.append(fill); box.append(track,node('p','muted',money(exp)+' / '+money(limit)+' · '+Math.round(percent)+'%'));
}
$('setBudget').onclick=() => {
  $('budgetMonth').textContent=month.replace('-','年')+'月';
  $('budgetAmount').value=((preferences.budgets[month]||0)/100).toFixed(2); $('budgetDialog').showModal();
};
$('budgetForm').onsubmit=event => {
  event.preventDefault(); const cents=Math.round(Number($('budgetAmount').value)*100);
  if (!Number.isSafeInteger(cents) || cents < 0) return;
  const p=getPreferences(); p.budgets[month]=cents;
  if (savePreferences(p)) { $('budgetDialog').close(); render(); }
};
function drawCharts(current,exp) {
  const groups=new Map();
  current.filter(e=>e.type==='expense').forEach(e=>groups.set(e.category,(groups.get(e.category)||0)+e.cents));
  let pos=0; const stops=[];
  const sorted=[...groups].sort((a,b)=>b[1]-a[1]);
  sorted.forEach(([c,v],i)=>{
    const end=pos+v/exp*100; stops.push(palette[i%palette.length]+' '+pos+'% '+end+'%'); pos=end;
  });
  const donut=$('donut'); donut.replaceChildren();
  if (exp) {
    const ring=node('div','donut'); ring.style.background='conic-gradient('+stops.join(',')+')';
    const center=node('div','donutCenter'); center.append(node('small','','总支出'),node('strong','',money(exp))); ring.append(center); donut.append(ring);
  }
  const legend=$('breakdown'); legend.replaceChildren();
  if (!exp) legend.append(node('p','muted','所选月份暂无支出'));
  sorted.forEach(([cat,cents],i)=>{
    const row=node('div','barrow'), label=node('div','barlabel'), track=node('div','track'), fill=node('div','fill');
    label.append(node('span','',cat),node('span','',money(cents)+' · '+Math.round(cents/exp*100)+'%'));
    fill.style.width=cents/exp*100+'%'; fill.style.background=palette[i%palette.length];
    track.append(fill); row.append(label,track); legend.append(row);
  });
  const trend=$('trend'); trend.replaceChildren();
  const [y,m]=month.split('-').map(Number), months=[];
  for(let i=5;i>=0;i--) {
    const k=localDate(new Date(y,m-1-i,1)).slice(0,7);
    months.push([k,entries.filter(e=>e.type==='expense' && e.date.startsWith(k)).reduce((s,e)=>s+e.cents,0)]);
  }
  const max=Math.max(1,...months.map(x=>x[1]));
  months.forEach(([k,v])=>{
    const row=node('div','barrow'), label=node('div','barlabel'), track=node('div','track'), fill=node('div','fill');
    label.append(node('span','',k),node('span','',money(v))); fill.style.width=v/max*100+'%';
    track.append(fill); row.append(label,track); trend.append(row);
  });
}
let selectedDay='';
function drawCalendar() {
  if (!selectedDay.startsWith(month)) selectedDay=localDate().startsWith(month) ? localDate() : month+'-01';
  const grid=$('calendarGrid'); grid.replaceChildren();
  ['一','二','三','四','五','六','日'].forEach(d=>grid.append(node('span','weekday',d)));
  const [y,m]=month.split('-').map(Number), first=(new Date(y,m-1,1).getDay()+6)%7, count=new Date(y,m,0).getDate();
  for(let i=0;i<first;i++) grid.append(node('span',''));
  for(let d=1;d<=count;d++) {
    const date=month+'-'+String(d).padStart(2,'0'), daily=entries.filter(e=>e.date===date && e.type==='expense').reduce((s,e)=>s+e.cents,0);
    const level=daily===0?0:daily<3000?1:daily<7000?2:daily<12000?3:4;
    const b=node('button','day level'+level+(date===selectedDay?' chosen':'')); b.type='button';
    b.setAttribute('aria-pressed',String(date===selectedDay));
    b.setAttribute('aria-label',date+'，支出 '+money(daily));
    b.append(node('span','dayNumber',String(d)));
    if(daily) {
      const amount=daily/100, short=amount>=10000 ? (amount/10000).toFixed(1)+'万' :
        amount>=1000 ? (amount/1000).toFixed(1)+'k' : amount.toLocaleString('zh-CN',{maximumFractionDigits:1});
      b.append(node('small','dayAmount','¥'+short));
    }
    b.onclick=()=>{selectedDay=date; drawCalendar();}; grid.append(b);
  }
  $('dayLabel').textContent=selectedDay+' 的账单';
  const list=$('dayEntries'); list.replaceChildren();
  const items=entries.filter(e=>e.date===selectedDay);
  if(!items.length) list.append(node('p','muted','当天暂无账单'));
  items.forEach(e=>{
    const b=node('button','entry'); b.append(categoryBadge(e.category),node('span','details',e.category+(e.time?' · '+e.time:'')+(e.note?' · '+e.note:'')),
      node('span','value',(e.type==='income'?'+':'−')+money(e.cents)));
    b.onclick=()=>openEditor(e); list.append(b);
  });
}
let editingAccount=null;
function drawAccounts() {
  const box=$('accountList'); box.replaceChildren();
  preferences.accounts.forEach(a=>{
    const row=node('div','accountRow'); row.append(node('span','',a.name),node('strong','',formatSigned(accountBalance(a)))); box.append(row);
  });
  $('transferOpen').disabled=preferences.accounts.length<2;
}
function formatSigned(c) {return (c<0?'−':'')+money(Math.abs(c));}
function manageAccounts() {
  const box=$('accountManageList'); box.replaceChildren();
  preferences.accounts.forEach(a=>{
    const row=node('div','accountRow'), b=node('button','textbtn','编辑');
    row.append(node('span','',a.name+' · 初始 '+formatSigned(a.opening)),b);
    b.onclick=()=>{editingAccount=a.id; $('accountName').value=a.name; $('accountOpening').value=(a.opening/100).toFixed(2); $('accountSave').textContent='保存账户';};
    box.append(row);
  });
}
$('manageAccounts').onclick=()=>{editingAccount=null; $('accountForm').reset(); $('accountSave').textContent='添加账户'; manageAccounts(); $('accountDialog').showModal();};
$('accountForm').onsubmit=event=>{
  event.preventDefault(); const name=$('accountName').value.trim(), opening=Math.round(Number($('accountOpening').value)*100);
  if(!name || !Number.isSafeInteger(opening)) return;
  const p=getPreferences();
  if(p.accounts.some(a=>a.name===name && a.id!==editingAccount)) {alert('账户名称已存在'); return;}
  if(editingAccount) {const a=p.accounts.find(x=>x.id===editingAccount); a.name=name; a.opening=opening;}
  else {if(p.accounts.length>=100) return; p.accounts.push({id:uid(),name,opening});}
  if(savePreferences(p)) {editingAccount=null; $('accountForm').reset(); $('accountSave').textContent='添加账户'; manageAccounts(); render();}
};
function drawTransfers() {
  const box=$('transferList'); box.replaceChildren(); box.append(node('h3','','最近转账'));
  preferences.transfers.slice(-10).reverse().forEach(t=>{
    const row=node('div','accountRow'), del=node('button','textbtn','撤销');
    row.append(node('span','',t.date+' '+accountName(t.from)+' → '+accountName(t.to)+' '+money(t.cents)),del);
    del.onclick=()=>{if(confirm('撤销这笔转账？')) {const p=getPreferences();p.transfers=p.transfers.filter(x=>x.id!==t.id);if(savePreferences(p)){drawTransfers();render();}}};
    box.append(row);
  });
}
$('transferOpen').onclick=()=>{
  optionList('fromAccount',false); optionList('toAccount',false);
  $('toAccount').selectedIndex=1; $('transferAmount').value=''; $('transferDate').value=localDate();
  drawTransfers(); $('transferDialog').showModal();
};
$('transferForm').onsubmit=event=>{
  event.preventDefault(); const from=$('fromAccount').value,to=$('toAccount').value,cents=Math.round(Number($('transferAmount').value)*100);
  if(from===to || !from || !to || !Number.isSafeInteger(cents) || cents<=0) {alert('请选择不同账户并填写有效金额');return;}
  const p=getPreferences(); p.transfers.push({id:uid(),from,to,cents,date:$('transferDate').value});
  if(savePreferences(p)) {$('transferDialog').close();render();}
};
const originalRender=render;
render = function() {
  originalRender();
  const current=entries.filter(e=>e.date.startsWith(month)), exp=current.filter(e=>e.type==='expense').reduce((s,e)=>s+e.cents,0);
  showBudget(exp); drawCharts(current,exp); drawAccounts();
  $('budgetCard').hidden=view!=='ledger'; $('calendarPanel').hidden=view!=='calendar';
  $('accountsPanel').hidden=view!=='accounts'; document.querySelector('.records').hidden=view!=='ledger';
  $('calendarNav').classList.toggle('active',view==='calendar'); $('accountsNav').classList.toggle('active',view==='accounts');
  if(view==='calendar') drawCalendar();
};
function switchView(v) {view=v; render(); window.scrollTo({top:0,behavior:'smooth'});}
$('ledgerNav').onclick=()=>switchView('ledger');
$('statsNav').onclick=()=>switchView('stats');
$('calendarNav').onclick=()=>switchView('calendar');
$('accountsNav').onclick=()=>switchView('accounts');
render();
