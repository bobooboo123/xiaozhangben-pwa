// Rounded line icons and a small illustrated ledger.
const lineIcons = {
  ledger:'<rect x="5" y="3" width="15" height="18" rx="3"/><path d="M8 3v18M11 8h5M11 12h5M11 16h3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
  chart:'<path d="M4 19h16M7 15v-4m5 4V6m5 9V9"/><path d="M5 5l2-2"/>',
  wallet:'<rect x="3" y="6" width="18" height="14" rx="4"/><path d="M5 6l12-3a2 2 0 0 1 2 2v1M21 11h-5a3 3 0 0 0 0 6h5"/><path d="M16 14h.1"/>',
  settings:'<path d="M9 4l1-2h4l1 2 3 2 2 .1 2 3-1.5 2v3l1.5 2-2 3-2 .1-3 2-1 2h-4l-1-2-3-2-2-.1-2-3 1.5-2v-3L2 9l2-3 2-.1z" transform="translate(2 2) scale(.83)"/><circle cx="12" cy="12" r="3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  food:'<path d="M4 12h16c0 5-3 8-8 8s-8-3-8-8zM7 21h10M8 3v5m4-5v5m4-5v5"/>',
  transit:'<rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 11h14M9 7h6M8 19l-2 3m10-3 2 3M9 15h.1m6 0h.1"/>',
  shopping:'<path d="M5 8h14l2 12H3L5 8zM8 9V7a4 4 0 0 1 8 0v2"/>',
  home:'<path d="M3 11l9-8 9 8M6 10v10h12V10M10 20v-6h4v6"/>',
  daily:'<path d="M4 10h16l-2 10H6L4 10zM8 10l3-7m5 7-3-7"/>',
  health:'<rect x="3" y="6" width="18" height="15" rx="4"/><path d="M8 6V4h8v2M12 10v7m-3.5-3.5h7"/>',
  fun:'<path d="M8 7h8c3 0 4 3 5 8s-2 6-5 2l-1-1H9l-1 1c-3 4-6 3-5-2S5 7 8 7zM7 11v4m-2-2h4m7-2h.1m2 3h.1"/>',
  work:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-9-1v3"/>',
  gift:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M3 7h18v4H3zM12 7v14m0-14c-7 0-7-5-4-5 2 0 4 3 4 5zm0 0c7 0 7-5 4-5-2 0-4 3-4 5z"/>',
  invest:'<path d="M4 19h16M5 15l5-5 4 3 6-8m-5 0h5v5"/>',
  note:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
  up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',down:'<path d="M12 5v14m-6-6 6 6 6-6"/>'
};
Object.assign(lineIcons,{
  budget:'<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="4"/><path d="M11 13l8-8m-1-3 1 3 3 1"/><path class="iconAccent" d="M5 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  records:'<path d="M6 3h12a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2-4-2V5a2 2 0 0 1 2-2zM8 8h8m-8 4h8m-8 4h4"/><circle class="iconAccent" cx="17" cy="6" r="1.5"/>',
  pie:'<path d="M11 3a9 9 0 1 0 10 10H11zM14 2v8h8a9 9 0 0 0-8-8z"/><path class="iconAccent" d="M14 2v8h8a9 9 0 0 0-8-8z"/>',
  trend:'<path d="M3 20h18M6 16l5-6 4 3 6-9m-5 0h5v5"/><circle class="iconAccent" cx="6" cy="16" r="2"/>',
  accounts:'<rect x="3" y="7" width="18" height="13" rx="4"/><path d="M5 7l11-4a3 3 0 0 1 3 3v1M21 12h-5a2.5 2.5 0 0 0 0 5h5"/><circle class="iconAccent" cx="16.5" cy="14.5" r="1"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M8 7l4 5 4-5m-8 6h8m-8 3h8m-4-4v7"/><path class="iconAccent" d="M4 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  tag:'<path d="M3 5v7l9 9 9-9-9-9H5a2 2 0 0 0-2 2z"/><circle class="iconAccent" cx="8" cy="8" r="2"/>',
  date:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18"/><path class="iconAccent" d="M8 14h3v3H8z"/>',
  memo:'<rect x="4" y="3" width="16" height="18" rx="4"/><path d="M8 8h8m-8 4h8m-8 4h4"/><circle class="iconAccent" cx="17" cy="17" r="2"/>',
  backup:'<path d="M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8zM12 11v6m-3-3 3 3 3-3"/><circle class="iconAccent" cx="18" cy="7" r="2"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v3h16v-3"/>',
  transfer:'<path d="M3 8h16m-4-4 4 4-4 4M21 16H5m4-4-4 4 4 4"/><circle class="iconAccent" cx="4" cy="8" r="2"/>'
});
const illustratedIcons={
  ledger:'ledger',calendar:'calendar',chart:'coins',wallet:'wallet',food:'food',transit:'transit',
  shopping:'shopping',home:'home',daily:'daily',health:'health',fun:'fun',work:'work',
  gift:'gift',redpacket:'redpacket',invest:'invest',note:'note',budget:'budget',records:'note',
  pie:'coins',trend:'piggy',accounts:'fortune',coin:'coin',tag:'tag',date:'calendar',
  memo:'note',backup:'backup',download:'backup',upload:'backup',transfer:'transfer',
  coffee:'coffee',taxi:'taxi',school:'school',pet:'pet',plane:'plane',phone:'phone'
};
function uiIcon(name) {
  if(illustratedIcons[name]) {
    const img=document.createElement('img'); img.src='./illustrations/'+illustratedIcons[name]+'.png';
    img.alt=''; img.setAttribute('aria-hidden','true'); img.classList.add('uiIcon','illustrationIcon'); return img;
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor'); svg.setAttribute('stroke-width','1.7');
  svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
  svg.setAttribute('aria-hidden','true'); svg.classList.add('uiIcon');
  svg.innerHTML=lineIcons[name]||lineIcons.note; return svg;
}
// Give each screen and input its own small illustration.
const headingIcons=[
  ['#budgetCard h2','budget'],['#categoryBudgetCard h2','tag'],['.records h2','records'],
  ['#stats h2:first-child','pie'],['#stats h2:last-of-type','trend'],
  ['#calendarPanel h2','date'],['#accountsPanel h2','accounts'],
  ['#editor h2','ledger'],['#backup h2','backup'],['#budgetDialog h2','budget'],
  ['#accountDialog h2','accounts'],['#transferDialog h2','transfer'],['#categoryDialog h2','tag']
];
for(const [selector,name] of headingIcons) {
  document.querySelectorAll(selector).forEach(heading=>{
    heading.classList.add('iconHeading');
    const badge=document.createElement('span'); badge.className='headingBadge ill-'+name;
    badge.append(uiIcon(name)); heading.prepend(badge);
  });
}
const fields={amount:'coin',category:'tag',entryAccount:'accounts',date:'date',merchant:'tag',note:'memo',
  budgetAmount:'coin',accountName:'tag',accountOpening:'coin',fromAccount:'transfer',
  toAccount:'accounts',transferAmount:'coin',transferDate:'date',importFile:'upload'};
for(const [id,name] of Object.entries(fields)) {
  const field=document.getElementById(id), label=field && field.closest('label');
  if(!label) continue;
  const text=[...label.childNodes].filter(n=>n.nodeType===3);
  const title=document.createElement('span'); title.className='fieldTitle';
  title.append(uiIcon(name),document.createTextNode(text.map(n=>n.textContent).join('').trim()));
  text.forEach(n=>n.remove()); label.prepend(title);
}
for(const [id,name] of Object.entries({exportJson:'download',exportCsv:'records',transferOpen:'transfer',setBudget:'budget',manageAccounts:'accounts'})) {
  const button=document.getElementById(id);
  if(button){button.classList.add('iconAction');button.prepend(uiIcon(name));}
}
document.querySelectorAll('[data-close]').forEach(button=>{
  button.type='button';button.setAttribute('aria-label','关闭');button.replaceChildren(uiIcon('close'));
});
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceChildren(uiIcon(el.dataset.icon)));
