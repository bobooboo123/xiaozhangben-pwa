const $ = id => document.getElementById(id);
const key = 'xiaozhangben.v1';
const preferenceKey='xiaozhangben.preferences.v1', snapshotKey='xiaozhangben.snapshots.v1';
let storageLocked=false;
const customIconNames=['note','food','coffee','transit','taxi','shopping','home','daily','health','school','fun','pet','gift','work','invest','plane','phone','coin'];
function validCustomCategory(c) {
  return c && ['expense','income'].includes(c.type) && typeof c.name==='string'
    && /^[\p{L}\p{N} ·_-]{1,12}$/u.test(c.name) && c.name.trim()===c.name && customIconNames.includes(c.icon);
}
function validCustomList(list) {
  return list===undefined || (Array.isArray(list) && list.length<=50 && list.every(validCustomCategory)
    && new Set(list.map(c=>c.name)).size===list.length);
}
function knownCategory(t,name,extra=[]) {
  return ['expense','income'].includes(t) && (categoryGroups[t].some(g=>g[1].includes(name))
    || legacyCategories[t].includes(name) || (Array.isArray(extra) && extra.some(c=>c.type===t && c.name===name)));
}
function validExtraPreferences(p) {
  const custom=p.customCategories||[];
  const validDay=d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
    && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  return (p.categoryBudgets===undefined || (p.categoryBudgets && typeof p.categoryBudgets==='object'
    && !Array.isArray(p.categoryBudgets) && Object.entries(p.categoryBudgets).every(([k,v])=>{
      const [m,c,...rest]=k.split('|');
      return !rest.length && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && knownCategory('expense',c,custom)
        && Number.isSafeInteger(v) && v>0;
    })))
    && (p.repeats===undefined || (Array.isArray(p.repeats) && p.repeats.length<=100
      && new Set(p.repeats.map(r=>r?.id)).size===p.repeats.length && p.repeats.every(r=>
        r && typeof r.id==='string' && validDay(r.next) && Number.isInteger(r.day) && r.day>=1 && r.day<=31
        && r.entry && ['expense','income'].includes(r.entry.type) && knownCategory(r.entry.type,r.entry.category,custom)
        && Number.isSafeInteger(r.entry.cents) && r.entry.cents>0 && r.entry.cents<=99999999900
        && typeof r.entry.note==='string' && r.entry.note.length<=100
        && (r.entry.merchant===undefined || (typeof r.entry.merchant==='string' && r.entry.merchant.length<=100))
        && typeof r.entry.accountId==='string')));
}
let customCategories=[];
try {
  const p=JSON.parse(localStorage.getItem(preferenceKey)||'null');
  if(p && validCustomList(p.customCategories)) customCategories=p.customCategories||[];
} catch {}
const categoryGroups = {
  expense:[
    ['餐饮美食',['餐饮美食','咖啡饮品','零食水果','买菜生鲜']],
    ['交通出行',['公共交通','打车出行','自驾油费','停车过路','旅行住宿']],
    ['生活居家',['购物服饰','数码电器','日用家居','住房租金','水电燃气','通讯网络']],
    ['健康与成长',['医疗健康','学习教育','娱乐影音','宠物养护']],
    ['其他支出',['人情礼物','保险缴费','其他']]
  ],
  income:[['收入',['工资','奖金','理财收益','红包','兼职收入','退款报销','其他']]]
};
const legacyCategories={expense:['餐饮','交通','购物','住房','生活','医疗','娱乐'],income:['理财']};
const categories=Object.fromEntries(['expense','income'].map(t=>[t,
  [...new Set([...categoryGroups[t].flatMap(g=>g[1]),...legacyCategories[t]])]]));
const icons = {
  '餐饮美食':'food','咖啡饮品':'coffee','零食水果':'food','买菜生鲜':'daily',
  '公共交通':'transit','打车出行':'taxi','自驾油费':'taxi','停车过路':'transit','旅行住宿':'plane',
  '购物服饰':'shopping','数码电器':'phone','日用家居':'daily','住房租金':'home',
  '水电燃气':'home','通讯网络':'phone','医疗健康':'health','学习教育':'school',
  '娱乐影音':'fun','宠物养护':'pet','人情礼物':'gift','保险缴费':'backup',
  '餐饮':'food','交通':'transit','购物':'shopping','住房':'home','生活':'daily',
  '医疗':'health','娱乐':'fun','工资':'work','奖金':'gift','理财':'invest',
  '理财收益':'invest','红包':'redpacket','兼职收入':'work','退款报销':'transfer','其他':'note'
};
function refreshCustomCategories(list) {
  customCategories=validCustomList(list)?(list||[]):[];
  for(const t of ['expense','income']) {
    categories[t]=[...new Set([...categoryGroups[t].flatMap(g=>g[1]),...legacyCategories[t],
      ...customCategories.filter(c=>c.type===t).map(c=>c.name)])];
  }
  customCategories.forEach(c=>{icons[c.name]=c.icon;});
}
refreshCustomCategories(customCategories);
function categoryBadge(category) {
  const badge=node('span','badge cat-'+(icons[category]||'note'));
  badge.append(uiIcon(icons[category]||'note')); return badge;
}
function localDate(d = new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validEntry(e, extra=customCategories) {
  return e && typeof e.id === 'string' && ['expense','income'].includes(e.type)
    && Number.isSafeInteger(e.cents) && e.cents > 0 && e.cents <= 99999999900
    && knownCategory(e.type,e.category,extra) && typeof e.note === 'string' && e.note.length <= 100
    && (e.merchant===undefined || (typeof e.merchant==='string' && e.merchant.length<=100))
    && (e.accountId === undefined || typeof e.accountId === 'string')
    && (e.time === undefined || (typeof e.time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)))
    && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
    && !Number.isNaN(Date.parse(e.date)) && new Date(e.date).toISOString().slice(0,10) === e.date;
}
let entries = [];
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  if (!Array.isArray(saved) || !saved.every(e=>validEntry(e))) throw Error('账本格式异常');
  entries = saved;
} catch (e) {
  storageLocked=true;
  alert('无法读取现有账本。请先检查浏览器存储或恢复备份。');
}
let month = localDate().slice(0,7), type = 'expense', editing = null, view = 'ledger';
function persist(next) {
  if(storageLocked) {alert('原始数据读取异常，已暂停写入。请先导出原始数据或恢复备份。');return false;}
  if(!captureSnapshot()) return false;
  try { localStorage.setItem(key, JSON.stringify(next)); entries = next; return true; }
  catch { alert('保存失败，浏览器存储可能已满或不可用。'); return false; }
}
function captureSnapshot() {
  try {
    const bills=localStorage.getItem(key), prefs=localStorage.getItem(preferenceKey);
    if(bills===null && prefs===null) return true;
    let old=[];
    try {old=JSON.parse(localStorage.getItem(snapshotKey)||'[]');} catch {}
    if(!Array.isArray(old)) old=[];
    if(old[0]?.bills===bills && old[0]?.prefs===prefs) return true;
    const next=[{time:Date.now(),bills,prefs},...old].slice(0,3);
    while(next.length) {
      try {localStorage.setItem(snapshotKey,JSON.stringify(next));return true;}
      catch {next.pop();}
    }
  } catch {}
  alert('无法保存保护备份，请先导出备份并检查设备存储空间。'); return false;
}
function restoreLedgerData(data) {
  const p=data.preferences===undefined ? getPreferences() : data.preferences;
  if(!validPreferences(p) || !Array.isArray(data.entries)
    || !data.entries.every(e=>validEntry(e,p.customCategories||[]))
    || new Set(data.entries.map(e=>e.id)).size!==data.entries.length) return false;
  if(!captureSnapshot()) return false;
  let oldBills,oldPrefs;
  try {
    oldBills=localStorage.getItem(key); oldPrefs=localStorage.getItem(preferenceKey);
    localStorage.setItem(key,JSON.stringify(data.entries));
    localStorage.setItem(preferenceKey,JSON.stringify(p));
  } catch {
    try {
      if(oldBills===null) localStorage.removeItem(key); else if(oldBills!==undefined) localStorage.setItem(key,oldBills);
      if(oldPrefs===null) localStorage.removeItem(preferenceKey); else if(oldPrefs!==undefined) localStorage.setItem(preferenceKey,oldPrefs);
    } catch {storageLocked=true;}
    alert('恢复失败，请检查存储空间。请保留原备份文件。');return false;
  }
  entries=data.entries; preferences=p; refreshCustomCategories(p.customCategories);
  storageLocked=false; return true;
}
const money = cents => '¥' + (cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
function node(tag, cls, text) {
  const n = document.createElement(tag); if(cls) n.className = cls; if(text !== undefined) n.textContent = text; return n;
}
function makeLedgerRow(e) {
  const wrap=node('div','swipeItem'), row=node('button','entry'), del=node('button','swipeDelete','删除');
  row.type=del.type='button';del.tabIndex=-1;del.setAttribute('aria-label','删除这笔账单');
  row.append(categoryBadge(e.category));
  const detail=node('span','details');
  detail.append(node('strong','',e.merchant||e.category),
    node('small','',[e.merchant?e.category:'',e.date+(e.time?' '+e.time:''),e.note||''].filter(Boolean).join(' · ')));
  row.append(detail,node('span','value '+(e.type==='income'?'positive':''),(e.type==='income'?'+':'−')+money(e.cents)));
  wrap.append(del,row);
  let start=null,dx=0,dragging=false,opened=false,suppress=false;
  const settle=open=>{
    opened=open;row.style.transform=open?'translateX(-80px)':'';
    wrap.classList.toggle('swipeOpen',open);del.tabIndex=open?0:-1;
  };
  row.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary || (ev.pointerType==='mouse' && ev.button!==0))return;
    start={x:ev.clientX,y:ev.clientY,id:ev.pointerId};dx=0;dragging=false;suppress=false;
  });
  row.addEventListener('pointermove',ev=>{
    if(!start||ev.pointerId!==start.id)return;
    dx=ev.clientX-start.x;const dy=ev.clientY-start.y;
    if(!dragging && Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx)){start=null;return;}
    if(!dragging && Math.abs(dx)>10 && Math.abs(dx)>Math.abs(dy)){
      dragging=true;suppress=true;row.setPointerCapture(ev.pointerId);row.classList.add('swipeDragging');
    }
    if(dragging){ev.preventDefault();const offset=Math.min(0,Math.max(-wrap.clientWidth,dx+(opened?-80:0)));row.style.transform='translateX('+offset+'px)';}
  });
  const finish=ev=>{
    if(!start)return;
    start=null;row.classList.remove('swipeDragging');
    if(!dragging)return;
    dragging=false;
    if(ev.type!=='pointercancel' && dx< -Math.min(140,wrap.clientWidth*.48)){
      settle(false);deleteLedgerEntry(e);return;
    }
    settle(ev.type!=='pointercancel' && (dx< -35 || (opened && dx<35)));
  };
  row.addEventListener('pointerup',finish);row.addEventListener('pointercancel',finish);
  row.onclick=()=>{
    if(suppress){suppress=false;return;}
    if(opened){settle(false);return;}openEditor(e);
  };
  del.onclick=()=>{settle(false);deleteLedgerEntry(e);};
  return wrap;
}
function render() {
  const [year, mon] = month.split('-');
  $('monthLabel').textContent = year + '年' + Number(mon) + '月';
  const current = entries.filter(e => e.date.startsWith(month));
  const sum = t => current.filter(e => e.type === t).reduce((s,e) => s+e.cents,0);
  const inc = sum('income'), exp = sum('expense');
  $('income').textContent = money(inc); $('expense').textContent = money(exp);
  $('balance').textContent = (inc-exp < 0 ? '−' : '') + money(Math.abs(inc-exp));
  const list = $('list'); list.replaceChildren();
  const filtered = current.filter(e => $('filter').value === 'all' || e.type === $('filter').value)
    .sort((a,b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (!filtered.length) {
    const empty=node('div','empty'), badge=node('span','emptyIcon');
    badge.append(uiIcon('records')); empty.append(badge,node('span','','暂无账单，点击下方 ＋ 记一笔')); list.append(empty);
  }
  for (const e of filtered) {
    list.append(makeLedgerRow(e));
  }
  const breakdown = $('breakdown'); breakdown.replaceChildren();
  if (!exp) breakdown.append(node('div','empty','本月暂无支出'));
  const groups = new Map();
  current.filter(e => e.type === 'expense').forEach(e => groups.set(e.category,(groups.get(e.category)||0)+e.cents));
  for (const [cat, cents] of [...groups].sort((a,b) => b[1]-a[1])) {
    const row = node('div','barrow'), label = node('div','barlabel');
    label.append(node('span','',cat),node('span','',money(cents)+' · '+Math.round(cents/exp*100)+'%'));
    const track = node('div','track'), fill = node('div','fill'); fill.style.width = (cents/exp*100)+'%';
    track.append(fill); row.append(label,track); breakdown.append(row);
  }
  $('stats').hidden = view !== 'stats';
  $('ledgerNav').classList.toggle('active',view === 'ledger');
  $('statsNav').classList.toggle('active',view === 'stats');
}
function changeMonth(n) {
  const [y,m] = month.split('-').map(Number);
  month = localDate(new Date(y,m-1+n,1)).slice(0,7); render();
}
function setType(t, selected) {
  type = t;
  $('typeExpense').classList.toggle('selected', t === 'expense');
  $('typeIncome').classList.toggle('selected', t === 'income');
  $('category').replaceChildren();
  for (const c of categories[t]) { const opt = node('option','',c); opt.value = c; $('category').append(opt); }
  if (selected) $('category').value = selected;
  syncCategoryPicker();
}
function syncCategoryPicker() {
  const button=$('categoryPicker'); if(!button) return;
  button.replaceChildren(categoryBadge($('category').value),node('span','pickerName',$('category').value||'选择分类'),uiIcon('right'));
}
function drawCategoryChoices() {
  const box=$('categoryChoices'), query=$('categorySearch').value.trim().toLowerCase();
  box.replaceChildren(); let count=0;
  const groups=categoryGroups[type].map(([label,items])=>[label,[...items]]);
  const selected=$('category').value;
  if(legacyCategories[type].includes(selected)) groups.push(['原账单分类',[selected]]);
  const personal=customCategories.filter(c=>c.type===type).map(c=>c.name);
  if(personal.length) groups.push(['自定义分类',personal]);
  for(const [label,items] of groups) {
    const matches=items.filter(c=>c.toLowerCase().includes(query)); if(!matches.length) continue;
    box.append(node('h3','choiceGroup',label));
    for(const c of matches) {
      count++; const b=node('button','choiceRow'); b.type='button';
      b.setAttribute('aria-pressed',String(c===selected));
      b.append(categoryBadge(c),node('span','pickerName',c),node('span','choiceMark',c===selected?'●':'○'));
      b.onclick=()=>{$('category').value=c; syncCategoryPicker(); $('categoryDialog').close();};
      box.append(b);
    }
  }
  if(!count) box.append(node('p','muted','没有找到匹配的分类'));
}
$('categoryPicker').onclick=()=>{$('categorySearch').value='';drawCategoryChoices();$('categoryDialog').showModal();};
$('categorySearch').oninput=drawCategoryChoices;
function openEditor(e = null) {
  editing = e ? e.id : null;
  $('entryForm').reset(); $('editTitle').textContent = e ? '编辑账单' : '记一笔';
  setType(e ? e.type : 'expense',e && e.category);
  $('amount').value = e ? (e.cents/100).toFixed(2) : '';
  $('date').value = e ? e.date : localDate();
  $('entryTime').value = e?.time || '';
  $('merchant').value = e?.merchant || '';
  $('note').value = e ? e.note : '';
  $('delete').hidden = !e; $('editor').showModal();
}
$('prev').onclick = () => changeMonth(-1);
$('next').onclick = () => changeMonth(1);
$('filter').onchange = render;
$('ledgerNav').onclick = () => { view='ledger'; render(); };
$('statsNav').onclick = () => { view='stats'; render(); $('stats').scrollIntoView({behavior:'smooth',block:'nearest'}); };
$('add').onclick = () => openEditor();
$('typeExpense').onclick = () => setType('expense');
$('typeIncome').onclick = () => setType('income');
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $(b.dataset.close).close());
$('entryForm').onsubmit = event => {
  event.preventDefault();
  const e = {id:editing || (Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),
    type, cents:Math.round(Number($('amount').value)*100), category:$('category').value,
    accountId:$('entryAccount').value || '',
    date:$('date').value, merchant:$('merchant').value.trim(), note:$('note').value.trim(), ...($('entryTime').value?{time:$('entryTime').value}:{})};
  if (!validEntry(e)) { alert('请检查金额和日期。'); return; }
  const next = editing ? entries.map(x => x.id === editing ? e : x) : [...entries,e];
  if (persist(next)) { month=e.date.slice(0,7); $('editor').close(); render(); }
};
$('delete').onclick = () => {
  if (editing && confirm('确定删除这笔账单？') && persist(entries.filter(e => e.id !== editing))) {
    $('editor').close(); render();
  }
};
$('settings').onclick = () => { $('status').textContent=''; $('backup').showModal(); };
function download(content, mime, ext) {
  const url = URL.createObjectURL(new Blob([content],{type:mime}));
  const a = document.createElement('a'); a.href=url; a.download='金库-'+localDate()+'.'+ext;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),30000);
}
$('exportJson').onclick = () => download(JSON.stringify({version:1,entries,preferences:getPreferences()},null,2),'application/json','json');
function csvCell(v) {
  let s = String(v);
  if (/^[\s]*[=+@\-\t\r]/.test(s)) s = "'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
$('exportCsv').onclick = () => {
  const rows = [['日期','类型','分类','金额','备注','时间','商家名称'],...entries.map(e => [e.date,e.type === 'income' ? '收入' : '支出',e.category,(e.cents/100).toFixed(2),e.note,e.time||'',e.merchant||''])];
  download('\uFEFF'+rows.map(r => r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8','csv');
};
$('importFile').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 10000000) throw Error('文件过大');
    const data = JSON.parse(await file.text());
    const incomingCustom=data.preferences?.customCategories || [];
    if (data.version !== 1 || !Array.isArray(data.entries) || !data.entries.every(e=>validEntry(e,incomingCustom))
      || new Set(data.entries.map(e => e.id)).size !== data.entries.length) throw Error('格式不正确');
    if (data.preferences !== undefined && !validPreferences(data.preferences)) throw Error('设置格式不正确');
    if (confirm('恢复备份将替换当前全部账单，是否继续？') && restoreLedgerData(data)) {
      $('status').textContent='已恢复 '+data.entries.length+' 笔账单。'; render();
    }
  } catch (e) { $('status').textContent='恢复失败：'+e.message; }
  finally { event.target.value=''; }
};
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load',() => navigator.serviceWorker.register('./sw.js?v=25').catch(() => {}));
}
// Keep the installed interface at its designed scale on iOS.
document.addEventListener('gesturestart',event=>event.preventDefault(),{passive:false});
document.addEventListener('gesturechange',event=>event.preventDefault(),{passive:false});
