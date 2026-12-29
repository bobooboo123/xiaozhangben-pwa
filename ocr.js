// All recognition runs in a local worker. No screenshot is sent to a server.
function parseScreenshotText(text,today=localDate()) {
  const normalized=String(text||'').normalize('NFKC').replace(/\r/g,'');
  const lines=normalized.split('\n').map(x=>x.trim()).filter(Boolean);
  let date='',time='',merchant='';
  const dm=normalized.match(/(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/);
  if(dm) {
    const d=dm[1]+'-'+dm[2].padStart(2,'0')+'-'+dm[3].padStart(2,'0');
    if(!Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d) date=d;
  }
  const tm=normalized.match(/(上午|下午|AM|PM)?\s*(\d{1,2}):([0-5]\d)(?::\d{2})?\s*(上午|下午|AM|PM)?/i);
  if(tm && Number(tm[2])<24) {
    const period=tm[1]||tm[4]||'';
    let h=Number(tm[2]); if(/下午|PM/i.test(period) && h<12) h+=12;
    if(/上午|AM/i.test(period) && h===12) h=0;
    time=String(h).padStart(2,'0')+':'+tm[3];
  }
  const merchantLabel=/^(?:商户名称|商家名称|收款商户|收款方|付款给|商品说明|商户|商家|对方账户|商品)\s*[:：]?\s*(.*)$/;
  for(let i=0;i<lines.length;i++) {
    const m=lines[i].match(merchantLabel);
    if(m) {merchant=(m[1]||lines[i+1]||'').trim().slice(0,100);break;}
  }
  const candidates=new Map();
  for(let i=0;i<lines.length;i++) {
    const line=lines[i], context=line+' '+(lines[i-1]||'').slice(-20);
    if(/订单号|流水号|交易单号|银行卡号|手机号|时间|日期|余额|优惠|折扣|立减|手续费|积分/.test(line)
      && !/实付|实际支付|付款金额|支付金额|交易金额|合计|总计/.test(line)) continue;
    const clean=line.replace(/20\d{2}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}\s*日?/g,' ')
      .replace(/\d{1,2}:\d{2}(?::\d{2})?/g,' ');
    const re=/(?:[¥￥]\s*)?(\d{1,3}(?:,\d{3})+|\d{1,8})(?:\.(\d{1,2}))?\s*(元|块)?/g;
    for(const m of clean.matchAll(re)) {
      const before=clean[m.index-1]||'', after=clean[m.index+m[0].length]||'';
      if(/[\d.:/]/.test(before) || /[\d.:/]/.test(after)) continue;
      const currency=/[¥￥]/.test(m[0]) || !!m[3], decimal=!!m[2];
      const keyword=/实付|实际支付|付款金额|支付金额|交易金额|合计|总计|金额|已支付|付款成功|支付成功/.test(context);
      if(!currency && !decimal && !keyword) continue;
      const value=Number(m[1].replace(/,/g,'')+'.'+(m[2]||'0'));
      if(!Number.isFinite(value) || value<=0 || value>999999999) continue;
      const score=(currency?4:0)+(decimal?2:0)+(keyword?8:0)-(/余额|优惠|折扣|立减/.test(context)?8:0);
      const key=value.toFixed(2), old=candidates.get(key);
      if(!old || score>old.score) candidates.set(key,{value:key,score});
    }
  }
  return {date,time,merchant,amounts:[...candidates.values()].sort((a,b)=>b.score-a.score).slice(0,12).map(x=>x.value)};
}
function screenshotCategory(text) {
  const rules=[
    [/咖啡|星巴克|瑞幸|奶茶|拿铁/,'咖啡饮品'],[/外卖|餐厅|饭店|午餐|晚餐|早餐|餐饮|美食|面馆|食堂/,'餐饮美食'],
    [/地铁|公交|轨道交通/,'公共交通'],[/滴滴|出租车|打车|网约车/,'打车出行'],
    [/超市|菜市场|生鲜|买菜/,'买菜生鲜'],[/电影|影院|游戏/,'娱乐影音'],[/医院|药房|药店/,'医疗健康'],
    [/话费|移动通信|联通|电信/,'通讯网络'],[/宠物|猫粮|狗粮/,'宠物养护']
  ];
  return rules.find(([re])=>re.test(text))?.[1]||'其他';
}
let ocrWorker=null,ocrGeneration=0,ocrPreviewUrl='',ocrReady=null,ocrScript=null;
const ocrBase=new URL('./ocr/',location.href).href;
function loadOcrLibrary() {
  if(window.Tesseract) return Promise.resolve(window.Tesseract);
  if(ocrScript) return ocrScript;
  ocrScript=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=ocrBase+'tesseract.min.js';
    script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('识别组件加载失败'));
    script.onerror=()=>{script.remove();ocrScript=null;reject(Error('识别组件加载失败'));};
    document.head.append(script);
  });
  return ocrScript;
}
function clearOcr() {
  ocrGeneration++; ocrReady=null;
  if(ocrWorker) {const w=ocrWorker;ocrWorker=null;Promise.resolve(w.terminate()).catch(()=>{});}
  if(ocrPreviewUrl) {URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl='';}
  $('ocrPreview').removeAttribute('src');$('ocrPreview').hidden=true;
  $('ocrReview').hidden=true;$('ocrProgress').hidden=true;$('ocrText').textContent='';
  $('ocrFile').value='';$('ocrStatus').textContent='';
}
function imageCanvas(url) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>{
      const scale=Math.min(1,3200/Math.max(img.naturalWidth,img.naturalHeight),
        Math.sqrt(5000000/(img.naturalWidth*img.naturalHeight)));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx) {reject(Error('无法处理图片'));return;}
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas);
    };
    img.onerror=()=>reject(Error('无法读取这张图片，请尝试 PNG 或 JPEG 截图。'));img.src=url;
  });
}
$('screenshotOpen').onclick=()=>{clearOcr();$('ocrDialog').showModal();};
$('ocrDialog').addEventListener('close',clearOcr);
$('ocrFile').onchange=async e=>{
  const file=e.target.files[0]; if(!file) return;
  clearOcr();
  if(file.size>25*1024*1024) {$('ocrStatus').textContent='图片超过 25 MB，请先裁剪截图。';return;}
  const gen=ocrGeneration;
  try {
    ocrPreviewUrl=URL.createObjectURL(file);$('ocrPreview').src=ocrPreviewUrl;$('ocrPreview').hidden=false;
    $('ocrStatus').textContent='正在准备截图…';$('ocrProgress').value=0;$('ocrProgress').hidden=false;
    const canvas=await imageCanvas(ocrPreviewUrl);
    if(gen!==ocrGeneration) return;
    const lib=await loadOcrLibrary();
    if(gen!==ocrGeneration) return;
    const worker=await lib.createWorker('chi_sim',1,{
      workerPath:ocrBase+'worker.min.js',corePath:ocrBase+'tesseract-core-lstm.js',
      langPath:ocrBase.replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',
      errorHandler:()=>{},
      logger:m=>{
        if(gen!==ocrGeneration) return;
        if(m.status==='recognizing text') {$('ocrStatus').textContent='正在识别文字…';$('ocrProgress').value=m.progress;}
        else {$('ocrStatus').textContent='正在加载识别组件…';}
      }
    });
    if(gen!==ocrGeneration) {await worker.terminate();return;}
    ocrWorker=worker;
    const result=await worker.recognize(canvas);
    if(gen!==ocrGeneration) return;
    const text=result.data.text||'', parsed=parseScreenshotText(text);
    ocrReady={text,parsed};
    $('ocrAmount').replaceChildren();
    const none=node('option','','手动填写');none.value='';$('ocrAmount').append(none);
    parsed.amounts.forEach(v=>{const o=node('option','','¥'+v);o.value=v;$('ocrAmount').append(o);});
    $('ocrAmount').value=parsed.amounts[0]||'';
    $('ocrMerchant').value=parsed.merchant;$('ocrDate').value=parsed.date||localDate();$('ocrTime').value=parsed.time;
    $('ocrText').textContent=text;
    $('ocrReview').hidden=false;$('ocrProgress').hidden=true;
    $('ocrStatus').textContent='识别完成，请核对金额、日期和商家。'+(!parsed.date?' 未识别到日期，已填今天。':'');
  } catch(err) {
    if(gen===ocrGeneration) {$('ocrProgress').hidden=true;$('ocrStatus').textContent=err.message?.includes('图片')?'图片读取失败，请换一张截图。':'识别失败，请检查网络后重试，或手动记账。';}
  } finally {
    if(gen===ocrGeneration && ocrWorker) {const w=ocrWorker;ocrWorker=null;try {await w.terminate();} catch {}}
  }
};
$('ocrUse').onclick=()=>{
  if(!ocrReady) return;
  const data={amount:$('ocrAmount').value,merchant:$('ocrMerchant').value.trim(),date:$('ocrDate').value,
    time:$('ocrTime').value,category:screenshotCategory(ocrReady.text)};
  if(data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return;
  $('ocrDialog').close();openEditor();
  $('amount').value=data.amount;$('note').value=data.merchant;
  $('date').value=data.date||localDate();$('entryTime').value=data.time||'';
  $('category').value=data.category;syncCategoryPicker();
};
