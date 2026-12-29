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
