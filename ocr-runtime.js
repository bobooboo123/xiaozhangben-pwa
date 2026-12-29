// Warm the local recognition engine while the screenshot picker is open.
const ocrBase=new URL('./ocr/',location.href).href;
let ocrWorker=null,ocrPromise=null,ocrScript=null,ocrSession=0,ocrPreviewUrl='',ocrReady=null;
let ocrFileObject=null,ocrBusy=false;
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
    const lib=await loadOcrLibrary();
    if(session!==ocrSession) throw Error('已关闭');
    const core=supportsOcrSimd()?'tesseract-core-simd-lstm.js':'tesseract-core-lstm.js';
    const worker=await lib.createWorker('chi_sim',1,{
      workerPath:ocrBase+'worker.min.js',corePath:ocrBase+core,
      langPath:ocrBase.replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',
      errorHandler:()=>{},
      logger:m=>{
        if(session!==ocrSession || !ocrBusy) return;
        if(m.status==='recognizing text') {$('ocrStatus').textContent='正在识别文字…';$('ocrProgress').value=m.progress;}
        else {$('ocrStatus').textContent='正在准备识别组件…';}
      }
    });
    if(session!==ocrSession) {await worker.terminate();throw Error('已关闭');}
    await worker.setParameters({tessedit_do_invert:'0'});
    if(session!==ocrSession) {await worker.terminate();throw Error('已关闭');}
    ocrWorker=worker;return worker;
  })();
  ocrPromise=promise;
  promise.catch(()=>{if(ocrPromise===promise) ocrPromise=null;});
  return promise;
}
function resetOcrImage() {
  ocrReady=null;
  if(ocrPreviewUrl) {URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl='';}
  $('ocrPreview').removeAttribute('src');$('ocrPreview').hidden=true;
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
      const maxSide=detailed?3200:2000, maxPixels=detailed?5000000:1800000;
      const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight),
        Math.sqrt(maxPixels/(img.naturalWidth*img.naturalHeight)));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx) {reject(Error('无法处理图片'));return;}
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas);
    };
    img.onerror=()=>reject(Error('图片读取失败'));img.src=url;
  });
}
async function recognizeOcr(detailed=false) {
  if(!ocrFileObject || ocrBusy) return;
  const session=ocrSession;ocrBusy=true;
  $('ocrFile').disabled=true;$('ocrRetry').disabled=true;
  $('ocrStatus').textContent='正在准备截图…';$('ocrProgress').value=0;$('ocrProgress').hidden=false;
  try {
    const [canvas,worker]=await Promise.all([imageCanvas(ocrPreviewUrl,detailed),prepareOcr(session)]);
    if(session!==ocrSession) return;
    $('ocrStatus').textContent='正在识别文字…';
    const result=await worker.recognize(canvas);
    canvas.width=canvas.height=1;
    if(session!==ocrSession) return;
    const text=result.data.text||'',parsed=parseScreenshotText(text);ocrReady={text,parsed};
    $('ocrAmount').replaceChildren();
    const none=node('option','','手动填写');none.value='';$('ocrAmount').append(none);
    parsed.amounts.forEach(v=>{const o=node('option','','¥'+v);o.value=v;$('ocrAmount').append(o);});
    $('ocrAmount').value=parsed.amounts[0]||'';
    $('ocrMerchant').value=parsed.merchant;$('ocrDate').value=parsed.date||localDate();$('ocrTime').value=parsed.time;
    $('ocrText').textContent=text;$('ocrReview').hidden=false;
    $('ocrStatus').textContent='请核对金额、日期和商家。'+(!parsed.date?' 未识别到日期，已填今天。':'');
  } catch(err) {
    if(session===ocrSession) $('ocrStatus').textContent=err.message?.includes('图片')?'图片读取失败，请换一张截图。':'识别失败，请检查网络后重试，或手动记账。';
  } finally {
    if(session===ocrSession) {
      ocrBusy=false;$('ocrFile').disabled=false;$('ocrRetry').disabled=false;$('ocrProgress').hidden=true;
    }
  }
}
$('screenshotOpen').onclick=()=>{
  closeOcr();$('ocrDialog').showModal();
  const session=ocrSession;
  $('ocrStatus').textContent='正在提前准备识别组件…';
  prepareOcr(session).then(()=>{
    if(session===ocrSession && !ocrBusy) $('ocrStatus').textContent='识别组件已准备好，请选择截图。';
  }).catch(()=>{
    if(session===ocrSession && !ocrBusy) $('ocrStatus').textContent='组件尚未加载，请联网后选择截图重试。';
  });
};
$('ocrDialog').addEventListener('close',closeOcr);
$('ocrFile').onchange=e=>{
  const file=e.target.files[0];if(!file || ocrBusy) return;
  resetOcrImage();ocrFileObject=null;
  if(file.size>25*1024*1024) {$('ocrStatus').textContent='图片超过 25 MB，请先裁剪截图。';return;}
  ocrFileObject=file;ocrPreviewUrl=URL.createObjectURL(file);
  $('ocrPreview').src=ocrPreviewUrl;$('ocrPreview').hidden=false;
  recognizeOcr();
};
$('ocrRetry').onclick=()=>recognizeOcr(true);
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
