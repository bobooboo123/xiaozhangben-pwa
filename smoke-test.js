const fs=require('fs'),vm=require('vm'),assert=require('assert');
class Element {
  constructor(){this.value='';this.dataset={};this.style={};this.classList={toggle(){},add(){},remove(){}};this.children=[];}
  addEventListener(){}
  getBoundingClientRect(){return {left:300,top:500,right:362,bottom:562,width:62,height:62}}
  setAttribute(){}
  querySelectorAll(){return []}
  closest(){return null}
  prepend(...x){this.children.unshift(...x)}
  append(...x){this.children.push(...x)}
  replaceChildren(...x){this.children=x}
  showModal(){this.open=true}
  close(){this.open=false}
  reset(){}
  scrollIntoView(){}
}
const els=new Map(),storage=new Map();
const get=id=>{if(!els.has(id))els.set(id,new Element());return els.get(id)};
get('petBounds').getBoundingClientRect=()=>({left:4,top:20,right:386,bottom:750});
get('filter').value='all';
const ctx={document:{body:new Element(),addEventListener(){},documentElement:{dataset:{}},getElementById:get,createElement:()=>new Element(),createElementNS:()=>new Element(),querySelector:s=>s==='dialog[open]'?null:new Element(),querySelectorAll:()=>[]},
  localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  navigator:{},window:{scrollTo(){},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),innerWidth:390,innerHeight:844},location:{protocol:'file:'},alert:m=>{throw Error(m)},confirm:()=>true,Date,Math,console,TextEncoder,Blob,setTimeout:()=>0,clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame:()=>0,performance,MutationObserver:class{observe(){}}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/icons.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/features.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/insights.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/excel.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/pet.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/enhancements.js','utf8'),ctx);
get('add').onclick();
get('amount').value='12.34';get('date').value='2026-12-28';
get('category').value=vm.runInContext('categories.expense[0]',ctx);
get('note').value='test';
get('entryForm').onsubmit({preventDefault(){}});
assert.equal(get('expense').textContent,'¥12.34');
assert.equal(JSON.parse(storage.get('xiaozhangben.v1'))[0].cents,1234);
get('typeIncome').onclick();
get('amount').value='100';get('date').value='2026-12-28';
get('category').value=vm.runInContext('categories.income[0]',ctx);get('note').value='';
get('entryForm').onsubmit({preventDefault(){}});
assert.equal(get('balance').textContent,'¥87.66');
assert.equal(JSON.parse(storage.get('xiaozhangben.v1')).length,2);
get('budgetAmount').value='200'; get('budgetForm').onsubmit({preventDefault(){}});
assert(Object.keys(JSON.parse(storage.get('xiaozhangben.preferences.v1')).budgets).length===1);
get('calendarNav').onclick(); assert(get('dayLabel').textContent.includes('2026-12'));
get('accountsNav').onclick(); assert.equal(vm.runInContext('accountBalance(preferences.accounts[0])',ctx),8766);
get('statsNav').onclick(); assert(get('dailySummary').textContent.includes('最高单日'));
vm.runInContext("savePreferences({...getPreferences(),theme:'mint'}); render()",ctx);
assert.equal(ctx.document.documentElement.dataset.theme,'mint');
assert(vm.runInContext('makeWorkbook().size',ctx)>1000);
get('petButton').onclick(); assert(get('petBubble').textContent.length>0);
get('petEnabled').checked=false; get('petEnabled').onchange(); assert.equal(get('petWrap').hidden,true);
assert.equal(vm.runInContext("projectPet({x:200,y:22},petBounds()).y",ctx),20);
assert.equal(vm.runInContext("projectPet({x:320,y:350},petBounds()).x",ctx),324);
assert.equal(vm.runInContext("pointOnPetEdge(0,petBounds()).x",ctx),4);
assert.equal(vm.runInContext("pointOnPetEdge(2*(petBounds().right-petBounds().left+petBounds().bottom-petBounds().top),petBounds()).y",ctx),20);
get('customType').value='expense';get('customName').value='咖啡豆';get('customIcon').value='coffee';
get('customForm').onsubmit({preventDefault(){}});
assert(vm.runInContext("knownCategory('expense','咖啡豆',customCategories)",ctx));
assert(vm.runInContext("validEntry({id:'custom',type:'expense',category:'咖啡豆',cents:100,note:'',date:'2026-12-28'})",ctx));
assert(vm.runInContext("validEntry({id:'merchant',type:'expense',category:'咖啡豆',cents:100,note:'',merchant:'星巴克',date:'2026-12-28'})",ctx));
assert(!vm.runInContext("validEntry({id:'merchant',type:'expense',category:'咖啡豆',cents:100,note:'',merchant:123,date:'2026-12-28'})",ctx));
assert(vm.runInContext("validPreferences(getPreferences())",ctx));
assert.equal(vm.runInContext("firstRepeatAfter('2026-01-05',20)",ctx),'2026-01-20');
assert.equal(vm.runInContext("nextMonthly('2026-01-31',31)",ctx),'2026-02-28');
assert(vm.runInContext('snapshots().length>0',ctx));
assert(vm.runInContext("restoreLedgerData({entries:[...entries,{id:'custom',type:'expense',category:'咖啡豆',cents:100,note:'',date:'2026-12-28',accountId:''}],preferences:getPreferences()})",ctx));
get('ledgerNav').onclick();get('searchAll').value='咖啡豆';get('searchAll').oninput();assert(get('searchCount').textContent.includes('1'));
console.log('Smoke test passed');
