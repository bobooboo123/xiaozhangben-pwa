// Start recognition after the image picker closes, including on iOS.
const ocrBase=new URL('./ocr/',location.href).href;
let ocrWorker=null,ocrPromise=null,ocrScript=null,ocrSession=0,ocrPreviewUrl='',ocrReady=null;
let ocrFileObject=null,ocrBusy=false;
let ocrRange={top:0,bottom:100};
function ocrTimeout(promise,ms) {
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('识别超时')),ms);
  })]).finally(()=>clearTimeout(timer));
}
function isAppleMobile() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
}
function supportsOcrSimd() {
  try {
    const probe=Uint8Array.from([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,22,1,20,0,253,12,...Array(16).fill(0),11]);
    return typeof WebAssembly!=='undefined' && WebAssembly.validate(probe);
  } catch {return false;}
}
function loadOcrLibrary() {
  if(window.Tesseract) return Promise.resolve(window.Tesseract);
  if(ocrScript) return ocrScript;
  ocrScript=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=ocrBase+'tesseract.min.js';
    script.onload=()=>{
      if(window.Tesseract) resolve(window.Tesseract);
      else {ocrScript=null;script.remove();reject(Error('识别组件加载失败'));}
    };
    script.onerror=()=>{script.remove();ocrScript=null;reject(Error('识别组件加载失败'));};
    document.head.append(script);
  });
  return ocrScript;
}
function prepareOcr(session) {
  if(ocrPromise) return ocrPromise;
  const promise=(async()=>{
    let lib;
    try {lib=await ocrTimeout(loadOcrLibrary(),30000);}
    catch(err) {ocrScript=null;throw err;}
    if(session!==ocrSession) throw Error('已关闭');
    const cores=(!isAppleMobile() && supportsOcrSimd())
      ? ['tesseract-core-simd-lstm.js','tesseract-core-lstm.js'] : ['tesseract-core-lstm.js'];
    let lastError;
    for(const core of cores) {
      let worker=null,abandoned=false;
      try {
        const creation=new Promise((resolve,reject)=>{
          lib.createWorker('chi_sim',1,{
            workerPath:ocrBase+'worker.min.js',corePath:ocrBase+core,
            langPath:ocrBase.replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',
            errorHandler:reject,
            logger:m=>{
              if(session!==ocrSession || !ocrBusy) return;
              if(m.status==='recognizing text') {
                $('ocrStatus').textContent='正在识别文字…';$('ocrProgress').value=m.progress;
              }
            }
          }).then(w=>{
            if(abandoned || session!==ocrSession) {Promise.resolve(w.terminate()).catch(()=>{});reject(Error('已关闭'));}
            else resolve(w);
          },reject);
        });
        worker=await ocrTimeout(creation,cores.length>1 && core===cores[0]?25000:60000);
        if(session!==ocrSession) throw Error('已关闭');
        await ocrTimeout(worker.setParameters({tessedit_do_invert:'0'}),10000);
        if(session!==ocrSession) throw Error('已关闭');
        ocrWorker=worker;return worker;
      } catch(err) {
        abandoned=true;lastError=err;
        if(worker) await Promise.resolve(worker.terminate()).catch(()=>{});
        if(session!==ocrSession) throw err;
      }
    }
    throw lastError||Error('识别组件加载失败');
  })();
  ocrPromise=promise;
  promise.catch(()=>{if(ocrPromise===promise) ocrPromise=null;});
  return promise;
}
function resetOcrImage() {
  ocrReady=null;
  if(ocrPreviewUrl) {URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl='';}
  $('ocrPreview').removeAttribute('src');$('ocrPreview').hidden=true;
  $('ocrCropImage').removeAttribute('src');$('ocrCrop').hidden=true;$('ocrCrop').open=false;
  ocrRange={top:0,bottom:100};$('ocrCropTop').value=0;$('ocrCropBottom').value=100;
  $('ocrReview').hidden=true;$('ocrProgress').hidden=true;$('ocrText').textContent='';
}
function closeOcr() {
  ocrSession++;ocrPromise=null;ocrBusy=false;ocrFileObject=null;
  if(ocrWorker) {const w=ocrWorker;ocrWorker=null;Promise.resolve(w.terminate()).catch(()=>{});}
  resetOcrImage();$('ocrFile').value='';$('ocrFile').disabled=false;$('ocrStatus').textContent='';
}
function imageCanvas(url,detailed=false) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>{
      const top=Math.floor(img.naturalHeight*ocrRange.top/100);
      const bottom=Math.max(top+1,Math.ceil(img.naturalHeight*ocrRange.bottom/100));
      const width=img.naturalWidth,height=bottom-top;
      const maxSide=detailed?3400:2600, maxPixels=detailed?5500000:3200000;
      const scale=Math.min(detailed?1.5:1,maxSide/Math.max(width,height),Math.sqrt(maxPixels/(width*height)));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx) {reject(Error('无法处理图片'));return;}
      try {
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,top,width,height,0,0,canvas.width,canvas.height);
        const sample=document.createElement('canvas');sample.width=16;sample.height=16;
        const sampleCtx=sample.getContext('2d');sampleCtx.drawImage(canvas,0,0,16,16);
        const pixels=sampleCtx.getImageData(0,0,16,16).data;
        let dark=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114<95)dark++;
        const invert=dark>155;
        canvas._ocrDark=invert;
        if(detailed || invert) {
          const data=ctx.getImageData(0,0,canvas.width,canvas.height),p=data.data;
          for(let i=0;i<p.length;i+=4) {
            let gray=p[i]*.299+p[i+1]*.587+p[i+2]*.114;
            if(invert)gray=255-gray;
            if(detailed)gray=(gray-128)*1.18+128;
            gray=Math.max(0,Math.min(255,gray));
            p[i]=p[i+1]=p[i+2]=gray;
          }
          ctx.putImageData(data,0,0);
        }
        resolve(canvas);
      } catch(err) {reject(Error('图片处理失败'));}
    };
    img.onerror=()=>reject(Error('图片读取失败'));img.src=url;
  });
}
// On dark receipt screens, read the prominent amount line separately.
function receiptAmountCanvas(canvas) {
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
  if(w<100||h<100)return null;
  const pixels=ctx.getImageData(0,0,w,Math.ceil(h*.68)).data;
  const bands=[];let band=null,gap=0;
  for(let y=0;y<Math.ceil(h*.68);y++) {
    let lo=w,hi=-1,count=0;
    for(let x=0;x<w;x++) {
      const i=(y*w+x)*4;
      if(pixels[i]<120) {lo=Math.min(lo,x);hi=x;count++;}
    }
    if(count>=Math.max(3,w*.003)) {
      if(!band)band={top:y,bottom:y,left:lo,right:hi};
      band.bottom=y;band.left=Math.min(band.left,lo);band.right=Math.max(band.right,hi);gap=0;
    } else if(band && ++gap>3) {bands.push(band);band=null;gap=0;}
  }
  if(band)bands.push(band);
  const choices=bands.filter(b=>{
    const bw=b.right-b.left+1,bh=b.bottom-b.top+1;
    return bw/bh>1.8 && bw<w*.92 && bh>h*.012 && b.top>h*.15;
  }).sort((a,b)=>(b.bottom-b.top)*(b.right-b.left)-(a.bottom-a.top)*(a.right-a.left));
  if(!choices.length)return null;
  const b=choices[0],pad=8,x=Math.max(0,b.left-pad),y=Math.max(0,b.top-pad);
  const bw=Math.min(w-x,b.right-x+pad+1),bh=Math.min(h-y,b.bottom-y+pad+1);
  const out=document.createElement('canvas');out.width=bw*2+32;out.height=bh*2+32;
  const c=out.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,out.width,out.height);
  c.drawImage(canvas,x,y,bw,bh,16,16,bw*2,bh*2);return out;
}
async function recognizeOcr(detailed=false) {
  if(!ocrFileObject || ocrBusy) return;
  const session=ocrSession;ocrBusy=true;
  $('ocrTryAgain').hidden=true;
  $('ocrFile').disabled=true;$('ocrRetry').disabled=true;
  $('ocrStatus').textContent='正在准备截图…';$('ocrProgress').value=0;$('ocrProgress').hidden=false;
  try {
    const [canvas,worker]=await Promise.all([ocrTimeout(imageCanvas(ocrPreviewUrl,detailed),20000),prepareOcr(session)]);
    if(session!==ocrSession) return;
    $('ocrStatus').textContent='正在识别文字…';
    let result,text,parsed;
    try {
      result=await ocrTimeout(worker.recognize(canvas),90000);
      text=result.data.text||'';parsed=parseScreenshotText(text);
      // Sparse layout helps with large amounts and isolated message cards.
      if(!parsed.amounts.length || parsed.ambiguous || canvas._ocrDark) {
        $('ocrStatus').textContent='正在补充识别金额…';
        try {
          await ocrTimeout(worker.setParameters({tessedit_pageseg_mode:'11'}),10000);
          const extra=await ocrTimeout(worker.recognize(canvas),60000);
          const alternative=parseScreenshotText(extra.data.text||'');
          if(alternative.amounts.length && (!parsed.amounts.length || (parsed.ambiguous && !alternative.ambiguous))) {
            parsed.amounts=alternative.amounts;parsed.ambiguous=alternative.ambiguous;
          } else if(canvas._ocrDark && alternative.amounts.length && parsed.amounts[0]!==alternative.amounts[0]) {
            parsed.amounts=[...new Set([...parsed.amounts,...alternative.amounts])].slice(0,12);
            parsed.ambiguous=true;
          }
          parsed.merchant=parsed.merchant||alternative.merchant;
          parsed.date=parsed.date||alternative.date;parsed.time=parsed.time||alternative.time;
          if(extra.data.text && extra.data.text!==text)text+='\n--- 补充识别 ---\n'+extra.data.text;
        } catch(err) {
          if(!parsed.amounts.length)throw err;
        } finally {await ocrTimeout(worker.setParameters({tessedit_pageseg_mode:'6'}),10000).catch(()=>{});}
      }
      if(canvas._ocrDark) {
        const amountImage=receiptAmountCanvas(canvas);
        if(amountImage) {
          try {
            await ocrTimeout(worker.setParameters({tessedit_pageseg_mode:'8',tessedit_char_whitelist:'0123456789.,+-¥'}),10000);
            const amountResult=await ocrTimeout(worker.recognize(amountImage),30000);
            const m=(amountResult.data.text||'').match(/\d{1,8}\.\d{2}/);
            if(m) {
              const value=Number(m[0]).toFixed(2);
              if(parsed.amounts.length && !parsed.amounts.includes(value))parsed.ambiguous=true;
              parsed.amounts=[value,...parsed.amounts.filter(v=>v!==value)].slice(0,12);
            }
          } catch {} finally {
            amountImage.width=amountImage.height=1;
            await ocrTimeout(worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''}),10000).catch(()=>{});
          }
        }
      }
    } finally {canvas.width=canvas.height=1;}
    if(session!==ocrSession) return;
    ocrReady={text,parsed};
    $('ocrAmount').replaceChildren();
    const none=node('option','','手动填写');none.value='';$('ocrAmount').append(none);
    parsed.amounts.forEach(v=>{const o=node('option','','¥'+v);o.value=v;$('ocrAmount').append(o);});
    $('ocrAmount').value=parsed.ambiguous?'':parsed.amounts[0]||'';
    $('ocrAmountEdit').value=$('ocrAmount').value;
    $('ocrType').value=parsed.direction;
    $('ocrMerchant').value=parsed.merchant;$('ocrDate').value=parsed.date||localDate();$('ocrTime').value=parsed.time;
    $('ocrText').textContent=text;$('ocrReview').hidden=false;
    $('ocrStatus').textContent=(parsed.source?parsed.source+' · ':'')+
      (parsed.ambiguous?'发现多个金额，请选择本次交易。':'请核对金额、日期和商家。')+
      (!parsed.date?' 未识别到日期，已填今天。':'');
  } catch(err) {
    if(session===ocrSession) {
      if(ocrWorker) {const w=ocrWorker;ocrWorker=null;Promise.resolve(w.terminate()).catch(()=>{});}
      ocrPromise=null;
      $('ocrStatus').textContent=err?.message?.includes('图片')?'图片读取失败，请换一张截图。':'识别未能完成。请检查网络后重试，或手动记账。';
      $('ocrTryAgain').hidden=false;
    }
  } finally {
    if(session===ocrSession) {
      ocrBusy=false;$('ocrFile').disabled=false;$('ocrRetry').disabled=false;$('ocrProgress').hidden=true;
    }
  }
}
$('screenshotOpen').onclick=()=>{
  closeOcr();$('ocrDialog').showModal();
  $('ocrTryAgain').hidden=true;
  $('ocrStatus').textContent='请选择截图。首次识别需要联网加载组件。';
};
$('ocrDialog').addEventListener('close',closeOcr);
$('ocrFile').onchange=e=>{
  const file=e.target.files[0];if(!file || ocrBusy) return;
  resetOcrImage();ocrFileObject=null;
  if(file.size>25*1024*1024) {$('ocrStatus').textContent='图片超过 25 MB，请先裁剪截图。';return;}
  ocrFileObject=file;ocrPreviewUrl=URL.createObjectURL(file);
  $('ocrPreview').src=ocrPreviewUrl;$('ocrPreview').hidden=false;
  $('ocrCropImage').src=ocrPreviewUrl;$('ocrCrop').hidden=false;
  recognizeOcr();
};
$('ocrAmount').onchange=()=>{$('ocrAmountEdit').value=$('ocrAmount').value;};
function updateOcrRange() {
  let top=Number($('ocrCropTop').value),bottom=Number($('ocrCropBottom').value);
  if(top>=bottom) {
    if(document.activeElement===$('ocrCropTop'))top=bottom-1;
    else bottom=top+1;
  }
  ocrRange={top,bottom};$('ocrCropTop').value=top;$('ocrCropBottom').value=bottom;
  $('ocrCropWindow').style.top=top+'%';$('ocrCropWindow').style.height=(bottom-top)+'%';
}
$('ocrCropTop').oninput=updateOcrRange;$('ocrCropBottom').oninput=updateOcrRange;
$('ocrCropRun').onclick=()=>{if(!ocrBusy){updateOcrRange();recognizeOcr(true);}};
$('ocrRetry').onclick=()=>recognizeOcr(true);
$('ocrTryAgain').onclick=()=>recognizeOcr();
$('ocrManual').onclick=()=>{$('ocrDialog').close();openEditor();};
$('ocrUse').onclick=()=>{
  if(!ocrReady) return;
  const amount=Number($('ocrAmountEdit').value);
  if(!Number.isFinite(amount)||amount<=0||amount>999999999) {
    $('ocrAmountEdit').focus();$('ocrStatus').textContent='请填写正确的金额。';return;
  }
  const data={amount:amount.toFixed(2),type:$('ocrType').value,merchant:$('ocrMerchant').value.trim(),date:$('ocrDate').value,
    time:$('ocrTime').value,category:screenshotCategory(ocrReady.text)};
  if(data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return;
  $('ocrDialog').close();openEditor();setType(data.type);
  $('amount').value=data.amount;$('merchant').value=data.merchant;
  $('date').value=data.date||localDate();$('entryTime').value=data.time||'';
  if(categories[data.type].includes(data.category))$('category').value=data.category;
  else $('category').value='其他';
  syncCategoryPicker();
};
