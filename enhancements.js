// Personal organization and recovery tools.
const iconLabels={note:'账单',food:'餐饮',coffee:'咖啡',transit:'交通',taxi:'打车',shopping:'购物',
  home:'住房',daily:'日用',health:'健康',school:'学习',fun:'娱乐',pet:'宠物',gift:'礼物',
  work:'工作',invest:'理财',plane:'旅行',phone:'数码',coin:'金币'};
function showCustomList() {
  const box=$('customList'); box.replaceChildren();
  (preferences.customCategories||[]).forEach(c=>{
    const row=node('div','accountRow'), del=node('button','textbtn','删除');
    const used=entries.some(e=>e.type===c.type && e.category===c.name)
      || (preferences.repeats||[]).some(r=>r.entry.type===c.type && r.entry.category===c.name)
      || Object.keys(preferences.categoryBudgets||{}).some(k=>k.endsWith('|'+c.name));
    del.disabled=used; if(used) del.title='已有账单或预算使用此分类';
    row.append(categoryBadge(c.name),node('span','details',c.name+' · '+(c.type==='expense'?'支出':'收入')),del);
    del.onclick=()=>{
      if(used || !confirm('删除这个未使用的分类？')) return;
      const p=getPreferences(); p.customCategories=p.customCategories.filter(x=>x.name!==c.name);
      if(savePreferences(p)) {showCustomList();render();}
    }; box.append(row);
  });
}
customIconSetup();
function customIconSetup() {
  customIconNames.forEach(n=>{const o=node('option','',iconLabels[n]);o.value=n;$('customIcon').append(o);});
}
$('customOpen').onclick=()=>{ $('customStatus').textContent='';showCustomList();$('customDialog').showModal(); };
$('customForm').onsubmit=e=>{
  e.preventDefault();
  const c={type:$('customType').value,name:$('customName').value.trim(),icon:$('customIcon').value};
  if(!validCustomCategory(c)) {$('customStatus').textContent='名称请使用 1～12 个文字、数字或常用符号。';return;}
  if(['expense','income'].some(t=>knownCategory(t,c.name,customCategories))) {
    $('customStatus').textContent='这个分类名称已存在。';return;
  }
  const p=getPreferences(); p.customCategories=[...(p.customCategories||[]),c];
  if(!validCustomList(p.customCategories)) {$('customStatus').textContent='最多添加 50 个分类。';return;}
  if(savePreferences(p)) {$('customName').value='';$('customStatus').textContent='分类已添加。';showCustomList();render();}
};
function nextMonthly(date,day) {
  const [y,m]=date.split('-').map(Number), first=new Date(y,m,1);
  const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  return localDate(new Date(first.getFullYear(),first.getMonth(),Math.min(day,last)));
}
function firstRepeatAfter(date,day) {
  const [y,m]=date.split('-').map(Number), last=new Date(y,m,0).getDate();
  const candidate=localDate(new Date(y,m-1,Math.min(day,last)));
  return candidate>date?candidate:nextMonthly(date,day);
}
const openBeforeExtras=openEditor;
openEditor=function(e=null) {
  openBeforeExtras(e); $('copyEntry').hidden=!e; $('repeatEntry').hidden=!e;
};
$('copyEntry').onclick=()=>{
  const e=entries.find(x=>x.id===editing); if(!e) return;
  openEditor(e); editing=null; $('editTitle').textContent='复制账单'; $('date').value=localDate();
  $('entryTime').value='';
  $('delete').hidden=true; $('copyEntry').hidden=true; $('repeatEntry').hidden=true;
};
$('repeatEntry').onclick=()=>{
  const e=entries.find(x=>x.id===editing); if(!e) return;
  const p=getPreferences(), day=Number(e.date.slice(-2));
  const base=e.date>localDate()?e.date:localDate(), next=firstRepeatAfter(base,day);
  if(!confirm('按已保存的账单，每月 '+day+' 日提醒？首次为 '+next+'。')) return;
  p.repeats=[...(p.repeats||[]),{id:uid(),day,next,entry:{type:e.type,category:e.category,cents:e.cents,note:e.note,merchant:e.merchant||'',accountId:e.accountId||''}}];
  if(!validPreferences(p)) {alert('定期账单已满或格式异常。');return;}
  if(savePreferences(p)) {$('editor').close();render();}
};
function finishRepeat(id,create) {
  const p=getPreferences(), r=(p.repeats||[]).find(x=>x.id===id); if(!r) return;
  if(!confirm(create?'确认将这笔定期账单入账？':'跳过这次定期账单？')) return;
  const nextEntries=[...entries];
  if(create) nextEntries.push({...r.entry,id:uid(),date:r.next});
  r.next=nextMonthly(r.next,r.day);
  if(restoreLedgerData({entries:nextEntries,preferences:p})) render();
}
function drawRepeats() {
  const list=$('repeatsList'), due=$('repeatDue'); list.replaceChildren();due.replaceChildren();
  const repeats=preferences.repeats||[];
  if(!repeats.length) list.append(node('p','muted','暂无定期账单。'));
  repeats.forEach(r=>{
    const row=node('div','accountRow'), del=node('button','textbtn','停止');
    row.append(node('span','details',r.entry.category+' · '+money(r.entry.cents)+' · 下次 '+r.next),del);
    del.onclick=()=>{
      if(!confirm('停止这项定期提醒？已入账的账单会保留。')) return;
      const p=getPreferences();p.repeats=p.repeats.filter(x=>x.id!==r.id);
      if(savePreferences(p)) {drawRepeats();render();}
    }; list.append(row);
    if(r.next<=localDate()) {
      const item=node('div','dueItem'), actions=node('div','rangeFields');
      const add=node('button','textbtn','确认入账'), skip=node('button','textbtn','跳过');
      add.onclick=()=>finishRepeat(r.id,true); skip.onclick=()=>finishRepeat(r.id,false);
      item.append(node('p','',r.next+' · '+r.entry.category+' · '+money(r.entry.cents)));
      actions.append(add,skip);item.append(actions);due.append(item);
    }
  });
  $('repeatCard').hidden=view!=='ledger' || !repeats.some(r=>r.next<=localDate());
}
$('repeatsOpen').onclick=()=>{drawRepeats();$('repeatsDialog').showModal();};
function budgetCategoryOptions() {
  const select=$('budgetCategory');select.replaceChildren();
  categories.expense.forEach(c=>{const o=node('option','',c);o.value=c;select.append(o);});
}
function loadCategoryBudget() {
  $('categoryBudgetAmount').value=((preferences.categoryBudgets?.[month+'|'+$('budgetCategory').value]||0)/100).toFixed(2);
}
$('categoryBudgetOpen').onclick=()=>{
  budgetCategoryOptions();$('categoryBudgetMonth').textContent=month.replace('-','年')+'月';
  loadCategoryBudget();$('categoryBudgetDialog').showModal();
};
$('budgetCategory').onchange=loadCategoryBudget;
$('categoryBudgetForm').onsubmit=e=>{
  e.preventDefault();const c=$('budgetCategory').value, cents=Math.round(Number($('categoryBudgetAmount').value)*100);
  if(!knownCategory('expense',c,customCategories) || !Number.isSafeInteger(cents) || cents<0) return;
  const p=getPreferences();p.categoryBudgets=p.categoryBudgets||{};
  if(cents) p.categoryBudgets[month+'|'+c]=cents; else delete p.categoryBudgets[month+'|'+c];
  if(savePreferences(p)) {$('categoryBudgetDialog').close();render();}
};
function drawCategoryBudgets() {
  const box=$('categoryBudgetDisplay');box.replaceChildren();
  const rows=Object.entries(preferences.categoryBudgets||{}).filter(([k])=>k.startsWith(month+'|'));
  if(!rows.length) {box.append(node('p','muted budgetEmpty','未设置'));return;}
  const details=node('details','categoryBudgetDetails');
  details.append(node('summary','', '已设置 '+rows.length+' 类'));
  const list=node('div','categoryBudgetList');details.append(list);box.append(details);
  rows.forEach(([k,limit])=>{
    const c=k.slice(8), spent=entries.filter(e=>e.type==='expense' && e.date.startsWith(month) && e.category===c).reduce((s,e)=>s+e.cents,0);
    const row=node('div','barrow'), label=node('div','barlabel'), track=node('div','track'), fill=node('div','fill');
    label.append(node('span','',c),node('span','',money(spent)+' / '+money(limit)));
    fill.style.width=Math.min(100,spent/limit*100)+'%'; if(spent>=limit) fill.style.background='#b64c43';
    track.append(fill);row.append(label,track);
    if(spent>=limit*.8) row.append(node('p','muted',spent>=limit?'预算已用完或超支':'已使用 80% 以上'));
    list.append(row);
  });
}
function drawComparison() {
  const [y,m]=month.split('-').map(Number), prev=localDate(new Date(y,m-2,1)).slice(0,7);
  const sum=k=>entries.filter(e=>e.type==='expense' && e.date.startsWith(k)).reduce((s,e)=>s+e.cents,0);
  const a=sum(month), b=sum(prev), box=$('monthCompare');box.replaceChildren();
  box.append(node('p','', '本月 '+money(a)+' · 上月 '+money(b)));
  box.append(node('p','muted',b ? (a===b?'支出与上月持平':(a>b?'比上月增加 ':'比上月减少 ')+Math.round(Math.abs(a-b)/b*100)+'%') : '上月暂无支出，无法计算变化比例。'));
}
$('rangeForm').onsubmit=e=>{
  e.preventDefault();const start=$('rangeStart').value,end=$('rangeEnd').value,box=$('rangeResult');box.replaceChildren();
  if(!start || !end || start>end) {box.append(node('p','muted','结束日期应不早于开始日期。'));return;}
  const rows=entries.filter(x=>x.date>=start && x.date<=end);
  const sum=t=>rows.filter(x=>x.type===t).reduce((s,x)=>s+x.cents,0);
  box.append(node('p','',rows.length+' 笔 · 收入 '+money(sum('income'))+' · 支出 '+money(sum('expense'))));
  const groups=new Map();rows.filter(x=>x.type==='expense').forEach(x=>groups.set(x.category,(groups.get(x.category)||0)+x.cents));
  [...groups].sort((a,b)=>b[1]-a[1]).forEach(([c,v])=>box.append(node('p','muted',c+' · '+money(v))));
};
function drawSearch() {
  const query=$('searchAll').value.trim().toLowerCase(), count=$('searchCount');
  count.hidden=!query; if(!query) return;
  const filter=$('filter').value, list=$('list');list.replaceChildren();
  const rows=entries.filter(e=>(filter==='all'||e.type===filter)
    && [e.category,e.note,e.merchant||'',e.date,e.time||'',(e.cents/100).toFixed(2),accountName(e.accountId)].some(s=>s.toLowerCase().includes(query)))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  count.textContent='全部月份共找到 '+rows.length+' 笔';
  rows.forEach(e=>{
    list.append(makeLedgerRow(e));
  });
  if(!rows.length) list.append(node('p','empty','没有找到匹配的账单。'));
}
$('searchAll').oninput=()=>render();
$('filter').onchange=()=>render();
let undoEntry=null,undoTimer=0;
function deleteLedgerEntry(e) {
  if(!e || !entries.some(x=>x.id===e.id)) return;
  if(persist(entries.filter(x=>x.id!==e.id))) {
    if($('editor').open)$('editor').close();
    undoEntry=e;$('undoToast').hidden=false;
    clearTimeout(undoTimer);undoTimer=setTimeout(()=>{$('undoToast').hidden=true;undoEntry=null;},3000);
    render();
    if(view==='calendar')drawCalendar();
  }
}
$('delete').onclick=()=>{
  const e=entries.find(x=>x.id===editing);
  if(e && confirm('确定删除这笔账单？'))deleteLedgerEntry(e);
};
$('undoDelete').onclick=()=>{
  if(undoEntry && !entries.some(x=>x.id===undoEntry.id) && persist([...entries,undoEntry])) render();
  undoEntry=null;$('undoToast').hidden=true;clearTimeout(undoTimer);
};
function snapshots() {
  try {const s=JSON.parse(localStorage.getItem(snapshotKey)||'[]');return Array.isArray(s)?s:[];} catch {return [];}
}
function showSnapshots() {
  const box=$('snapshotsList');box.replaceChildren();
  const items=snapshots();
  if(!items.length) box.append(node('p','muted','暂无本地保护备份。'));
  items.forEach(s=>{
    const row=node('div','accountRow'), b=node('button','textbtn','恢复');
    let data=null;
    try {
      const p=s.prefs===null?defaults():JSON.parse(s.prefs), es=s.bills===null?[]:JSON.parse(s.bills);
      if(validPreferences(p) && Array.isArray(es) && es.every(e=>validEntry(e,p.customCategories||[])))
        data={entries:es,preferences:p};
    } catch {}
    b.disabled=!data; row.append(node('span','details',new Date(s.time).toLocaleString('zh-CN')+(data?' · '+data.entries.length+' 笔':' · 无法读取')),b);
    b.onclick=()=>{
      if(data && confirm('恢复会替换当前账单和设置，继续吗？') && restoreLedgerData(data)) {
        $('snapshotStatus').textContent='已恢复本地备份。';showSnapshots();render();
      }
    };box.append(row);
  });
}
$('snapshotsOpen').onclick=()=>{$('snapshotStatus').textContent='';showSnapshots();$('snapshotsDialog').showModal();};
$('rawExport').onclick=()=>{
  try {download(JSON.stringify({bills:localStorage.getItem(key),preferences:localStorage.getItem(preferenceKey),snapshots:snapshots()},null,2),'application/json','json');}
  catch {$('snapshotStatus').textContent='导出失败，请检查浏览器存储。';}
};
const darkSystem=window.matchMedia('(prefers-color-scheme: dark)');
function applyAppearance() {
  const mode=preferences.appearance||'light';
  document.documentElement.dataset.appearance=(mode==='auto' ? darkSystem.matches : mode==='dark')?'dark':'light';
  document.documentElement.dataset.petMotion=preferences.petMotion===false?'off':'on';
  $('appearance').value=mode;$('petMotion').checked=preferences.petMotion!==false;
}
$('appearance').onchange=()=>{const p=getPreferences();p.appearance=$('appearance').value;if(savePreferences(p)) applyAppearance();};
$('petMotion').onchange=()=>{const p=getPreferences();p.petMotion=$('petMotion').checked;if(savePreferences(p)) {applyAppearance();pausePet();schedulePetWalk();}};
darkSystem.addEventListener('change',applyAppearance);
const renderBeforeExtras=render;
render=function() {
  renderBeforeExtras();
  $('categoryBudgetCard').hidden=view!=='ledger';
  $('compareCard').hidden=view!=='stats';$('rangeCard').hidden=view!=='stats';
  drawCategoryBudgets();drawRepeats();drawComparison();applyAppearance();
  if(view==='ledger') drawSearch();
  if(!$('rangeStart').value) {$('rangeStart').value=month+'-01';const [y,m]=month.split('-').map(Number);$('rangeEnd').value=localDate(new Date(y,m,0));}
};
render();
