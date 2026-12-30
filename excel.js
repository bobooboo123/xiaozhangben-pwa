// Create a standards-compatible, uncompressed .xlsx workbook entirely on device.
const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function xmlText(value) {
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
function sheetXml(rows) {
  const data=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
    const ref=String.fromCharCode(65+j)+(i+1);
    return typeof v==='number' && Number.isFinite(v) ? '<c r="'+ref+'"><v>'+v+'</v></c>' :
      '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlText(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  return xmlHeader+'<worksheet xmlns="'+sheetNS+'"><sheetData>'+data+'</sheetData></worksheet>';
}
function zipFiles(files) {
  const enc=new TextEncoder(), chunks=[], central=[]; let offset=0, centralSize=0;
  const table=Array.from({length:256},(_,n)=>{
    let c=n; for(let i=0;i<8;i++) c=(c&1)?0xedb88320^(c>>>1):c>>>1; return c>>>0;
  });
  const crc32=bytes=>{let c=0xffffffff; for(const b of bytes) c=table[(c^b)&255]^(c>>>8); return (c^0xffffffff)>>>0;};
  const header=(length,fields)=>{
    const bytes=new Uint8Array(length), v=new DataView(bytes.buffer);
    fields.forEach(([at,value,size])=>size===2?v.setUint16(at,value,true):v.setUint32(at,value,true));
    return bytes;
  };
  for(const [name,content] of files) {
    const n=enc.encode(name), data=enc.encode(content), crc=crc32(data);
    const local=header(30,[[0,0x04034b50,4],[4,20,2],[6,0x800,2],[12,33,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,n.length,2]]);
    const dir=header(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[14,33,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,n.length,2],[42,offset,4]]);
    chunks.push(local,n,data); central.push(dir,n);
    offset+=local.length+n.length+data.length; centralSize+=dir.length+n.length;
  }
  const end=header(22,[[0,0x06054b50,4],[8,files.length,2],[10,files.length,2],[12,centralSize,4],[16,offset,4]]);
  return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function makeWorkbook() {
  const sheets=[
    ['账单',[['日期','类型','分类','金额（元）','账户','备注','时间','商家名称'],...entries.map(e=>
      [e.date,e.type==='income'?'收入':'支出',e.category,e.cents/100,accountName(e.accountId),e.note,e.time||'',e.merchant||''])]],
    ['转账',[['日期','转出账户','转入账户','金额（元）'],...preferences.transfers.map(t=>
      [t.date,accountName(t.from),accountName(t.to),t.cents/100])]],
    ['月度预算',[['月份','预算（元）'],...Object.entries(preferences.budgets).sort().map(([m,c])=>[m,c/100])]]
  ];
  const relNS='http://schemas.openxmlformats.org/package/2006/relationships';
  const officeNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const types=xmlHeader+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+
    sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  const workbook=xmlHeader+'<workbook xmlns="'+sheetNS+'" xmlns:r="'+officeNS+'"><sheets>'+
    sheets.map(([name],i)=>'<sheet name="'+xmlText(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
  const relationships=xmlHeader+'<Relationships xmlns="'+relNS+'">'+sheets.map((_,i)=>
    '<Relationship Id="rId'+(i+1)+'" Type="'+officeNS+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>';
  const root=xmlHeader+'<Relationships xmlns="'+relNS+'"><Relationship Id="rId1" Type="'+officeNS+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  return zipFiles([['[Content_Types].xml',types],['_rels/.rels',root],['xl/workbook.xml',workbook],
    ['xl/_rels/workbook.xml.rels',relationships],...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s[1])])]);
}
$('exportXlsx').onclick=()=>{
  try {
    const url=URL.createObjectURL(makeWorkbook()), a=document.createElement('a');
    a.href=url; a.download='金库-'+localDate()+'.xlsx'; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000); $('status').textContent='已生成 Excel 表格';
  } catch { $('status').textContent='导出失败，请尝试 CSV 或备份。'; }
};
