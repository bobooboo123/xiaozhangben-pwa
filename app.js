const $ = id => document.getElementById(id);
const key = 'xiaozhangben.v1';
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
function categoryBadge(category) {
  const badge=node('span','badge cat-'+(icons[category]||'note'));
  badge.append(uiIcon(icons[category]||'note')); return badge;
}
function localDate(d = new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validEntry(e) {
  return e && typeof e.id === 'string' && ['expense','income'].includes(e.type)
    && Number.isSafeInteger(e.cents) && e.cents > 0 && e.cents <= 99999999900
    && categories[e.type].includes(e.category) && typeof e.note === 'string' && e.note.length <= 100
    && (e.accountId === undefined || typeof e.accountId === 'string')
    && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
    && !Number.isNaN(Date.parse(e.date)) && new Date(e.date).toISOString().slice(0,10) === e.date;
}
let entries = [];
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  if (!Array.isArray(saved) || !saved.every(validEntry)) throw Error('账本格式异常');
  entries = saved;
} catch (e) {
  alert('无法读取现有账本。请先检查浏览器存储或恢复备份。');
}
let month = localDate().slice(0,7), type = 'expense', editing = null, view = 'ledger';
function persist(next) {
  try { localStorage.setItem(key, JSON.stringify(next)); entries = next; return true; }
  catch { alert('保存失败，浏览器存储可能已满或不可用。'); return false; }
}
const money = cents => '¥' + (cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
function node(tag, cls, text) {
  const n = document.createElement(tag); if(cls) n.className = cls; if(text !== undefined) n.textContent = text; return n;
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
    const row = node('button','entry'); row.type = 'button';
    row.append(categoryBadge(e.category));
    const detail = node('span','details');
    detail.append(node('strong','',e.category),node('small','',e.date + (e.note ? ' · ' + e.note : '')));
    row.append(detail,node('span','value ' + (e.type === 'income' ? 'positive' : ''),(e.type === 'income' ? '+' : '−') + money(e.cents)));
    row.onclick = () => openEditor(e); list.append(row);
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
    date:$('date').value, note:$('note').value.trim()};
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
  const a = document.createElement('a'); a.href=url; a.download='小账本-'+localDate()+'.'+ext;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),30000);
}
$('exportJson').onclick = () => download(JSON.stringify({version:1,entries,preferences:getPreferences()},null,2),'application/json','json');
function csvCell(v) {
  let s = String(v);
  if (/^[\s]*[=+@\-\t\r]/.test(s)) s = "'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
$('exportCsv').onclick = () => {
  const rows = [['日期','类型','分类','金额','备注'],...entries.map(e => [e.date,e.type === 'income' ? '收入' : '支出',e.category,(e.cents/100).toFixed(2),e.note])];
  download('\uFEFF'+rows.map(r => r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8','csv');
};
$('importFile').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 10000000) throw Error('文件过大');
    const data = JSON.parse(await file.text());
    if (data.version !== 1 || !Array.isArray(data.entries) || !data.entries.every(validEntry)
      || new Set(data.entries.map(e => e.id)).size !== data.entries.length) throw Error('格式不正确');
    if (data.preferences !== undefined && !validPreferences(data.preferences)) throw Error('设置格式不正确');
    if (confirm('恢复备份将替换当前全部账单，是否继续？') && persist(data.entries)) {
      if (data.preferences !== undefined) savePreferences(data.preferences);
      $('status').textContent='已恢复 '+data.entries.length+' 笔账单。'; render();
    }
  } catch (e) { $('status').textContent='恢复失败：'+e.message; }
  finally { event.target.value=''; }
};
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load',() => navigator.serviceWorker.register('./sw.js?v=10').catch(() => {}));
}
