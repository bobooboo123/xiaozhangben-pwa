// Themes and spending insights stay on this device.
const themes=[
  {id:'lavender',name:'薰衣草',colors:['#626bd1','#aab5ed','#d5dfff']},
  {id:'mint',name:'薄荷零钱',colors:['#287c70','#88cbb8','#d7f1e6']},
  {id:'peach',name:'杏桃金币',colors:['#a45b36','#e6af75','#ffead1']}
];
let selectedTrendDay=0, trendMonth='';
function applyTheme() {
  const id=preferences.theme || 'lavender';
  document.documentElement.dataset.theme=id;
  document.querySelector('meta[name="theme-color"]').setAttribute('content',
    {lavender:'#f3f5fc',mint:'#eaf7f1',peach:'#fff3e5'}[id]);
  document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===id)));
}
function themeChoices() {
  const box=$('themeChoices'); box.replaceChildren();
  themes.forEach(t=>{
    const b=node('button','themeChoice'); b.type='button'; b.dataset.themeChoice=t.id;
    const swatch=node('span','themeSwatch'); swatch.style.background='linear-gradient(135deg,'+t.colors.join(',')+')';
    b.append(swatch,node('span','',t.name)); b.onclick=()=>{
      const p=getPreferences(); p.theme=t.id;
      if(savePreferences(p)) { applyTheme(); $('status').textContent='主题已保存'; }
    }; box.append(b);
  });
  applyTheme();
}
function dailyInsights() {
  const [y,m]=month.split('-').map(Number), count=new Date(y,m,0).getDate();
  const values=Array(count).fill(0);
  entries.filter(e=>e.type==='expense' && e.date.startsWith(month)).forEach(e=>{
    const day=Number(e.date.slice(-2)); if(day>=1 && day<=count) values[day-1]+=e.cents;
  });
  const max=Math.max(...values), peak=values.indexOf(max);
  if(trendMonth!==month) {trendMonth=month;selectedTrendDay=Math.max(0,peak);}
  const chart=$('dailyChart'); chart.replaceChildren();
  const columns=node('div','dailyColumns'); columns.setAttribute('aria-hidden','true');
  values.forEach((v,i)=>{
    const col=node('span','dailyColumn'), bar=node('span','dailyBar'+(i===selectedTrendDay?' selectedDayBar':''));
    bar.style.height=(max ? Math.max(v?3:0,v/max*100) : 0)+'%'; col.append(bar); columns.append(col);
  });
  const labels=node('div','dailyLabels'); labels.setAttribute('aria-hidden','true');
  labels.append(node('span','','1日'),node('span','','15日'),node('span','',count+'日'));
  const label=node('label','daySliderLabel'), slider=node('input','daySlider');
  slider.type='range'; slider.min='1'; slider.max=String(count); slider.value=String(selectedTrendDay+1);
  slider.setAttribute('aria-label','查看哪一天的支出');
  const update=()=>{
    label.textContent=(selectedTrendDay+1)+'日 · '+money(values[selectedTrendDay]);
    columns.querySelectorAll('.dailyBar').forEach((b,i)=>b.classList.toggle('selectedDayBar',i===selectedTrendDay));
  };
  slider.oninput=()=>{selectedTrendDay=Number(slider.value)-1; update();};
  chart.append(columns,labels,label,slider); update();
  $('dailySummary').textContent=max ? '最高单日 '+(peak+1)+'日 · '+money(max)+'，拖动滑块查看每天金额' : '本月暂无支出，拖动滑块查看日期';
}
function budgetNotice() {
  const box=$('budgetDisplay'), limit=preferences.budgets[month]||0;
  if(!limit) return;
  const spent=entries.filter(e=>e.type==='expense' && e.date.startsWith(month)).reduce((s,e)=>s+e.cents,0);
  if(spent<limit*0.8) return;
  const warning=node('p','budgetNotice'+(spent>=limit?' overBudget':''),
    spent>limit?'已超过本月预算，请留意后续支出。':spent===limit?'本月预算已用完。':'已用掉本月预算的 '+Math.floor(spent/limit*100)+'%，请留意支出。');
  warning.setAttribute('role','status'); box.append(warning);
}
const renderWithFeatures=render;
render=function() {
  renderWithFeatures(); applyTheme(); budgetNotice();
  if(view==='stats') dailyInsights();
};
themeChoices();
render();
