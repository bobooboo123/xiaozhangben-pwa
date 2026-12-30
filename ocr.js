// Parse payment text locally. Suggestions always remain editable before saving.
function parseScreenshotText(text,today=localDate()) {
  const normalized=String(text||'').normalize('NFKC').replace(/[−－–—]/g,'-').replace(/\r/g,'')
    .replace(/\bY(?=\s*\d+\.\d{2})/g,'¥');
  const lines=normalized.split('\n').map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean);
  const datePattern=/(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/;
  const timePattern=/(上午|下午|晚上|凌晨|中午|AM|PM)?\s*(\d{1,2})\s*[:：]\s*([0-5]\d)(?::\d{2})?\s*(上午|下午|AM|PM)?/i;
  const dateLabel=/支付时间|付款时间|交易时间|到账时间|收款时间|转账时间|记账日期|交易日期|入账日期|创建时间/;
  const dates=[];
  function readDate(s) {
    const m=s.match(datePattern);if(!m)return '';
    const d=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
    return !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d?d:'';
  }
  function readTime(s) {
    const dotted=s.match(/(?:^|\s)(\d{1,2})[.\-](\d{2})[:.](\d{2})(?:\s|$)/);
    if(dotted && +dotted[1]<24 && +dotted[2]<60)return dotted[1].padStart(2,'0')+':'+dotted[2];
    const m=s.match(timePattern);if(!m || +m[2]>23)return '';
    let h=+m[2],period=m[1]||m[4]||'';
    if(/下午|晚上|PM/i.test(period)&&h<12)h+=12;
    if(/上午|凌晨|AM/i.test(period)&&h===12)h=0;
    return String(h).padStart(2,'0')+':'+m[3];
  }
  lines.forEach((line,i)=>{
    const date=readDate(line);if(!date)return;
    const labeled=dateLabel.test(line) || (i>0 && dateLabel.test(lines[i-1]));
    dates.push({date,time:readTime(line.replace(datePattern,' ')),score:labeled?2:1});
  });
  dates.sort((a,b)=>b.score-a.score);
  const date=dates[0]?.date||'';
  let time=dates[0]?.time||'';
  if(!time) {
    for(let i=0;i<lines.length;i++) if(dateLabel.test(lines[i])) {
      time=readTime(lines[i].replace(datePattern,' '))||readTime(lines[i+1]||'');if(time)break;
    }
  }
  if(!time) {
    const periodLine=lines.find(s=>/(上午|下午|晚上|凌晨|中午|AM|PM)\s*\d{1,2}:\d{2}/i.test(s));
    if(periodLine)time=readTime(periodLine);
  }
  const merchantLabels=[
    /^(?:收款方全称|商户全称|商家全称|对方户名|收款人姓名)/,
    /^(?:商户名称|商家名称|收款商户|收款方|付款给|对方账户|交易对方|收款人|对方名称)/,
    /^(?:商品说明|商品详情|商品|摘要|交易摘要)/
  ];
  const noise=/^(?:微信支付助手|微信支付|支付宝|账单详情|交易详情|交易记录|支付成功|交易成功|付款成功|已收钱|当前状态|付款金额|支付金额|付款人金|付款人额|实付|收款金额|交易金额|付款方式|支付方式|账单服务|查看详情|全部账单|更多|消息|零钱|订单号|交易单号|商户单号|余额|备注|商家电子小票)(?:\s|$|[:：])/;
  const tidy=s=>String(s||'').replace(/^[\s:：。·，,|>]+/,'').replace(/[\s>》]+$/,'').trim().slice(0,100);
  let merchant='';
  for(const re of merchantLabels.slice(0,2)) {
    for(let i=0;i<lines.length;i++) {
      const m=lines[i].match(re);if(!m)continue;
      let value=tidy(lines[i].slice(m[0].length));
      if(!value && lines[i+1] && !noise.test(lines[i+1]))value=tidy(lines[i+1]);
      if(value && !/^\d+$/.test(value)){merchant=value;break;}
    }
    if(merchant)break;
  }
  // Many receipt screens show the merchant as an unlabelled heading above the amount.
  if(!merchant) {
    const at=lines.findIndex(s=>/^[\s¥￥+\-]*\d[\d,]*\.\d{2}[\s元]*$/.test(s));
    if(at>0) {
      for(let i=at-1;i>=Math.max(0,at-4);i--) {
        const s=tidy(lines[i]);
        if(s && !noise.test(s) && !/\d|[<>¥￥]|[:：]/.test(s) && /[\p{L}]/u.test(s)) {
          merchant=s.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1');
          const prior=lines[i-1]||'';
          if(merchant.length<=3 && /^[\u3400-\u9fff ]{2,5}$/.test(prior) && !noise.test(prior))
            merchant=prior.replace(/\s/g,'')+merchant;
          break;
        }
      }
    }
  }
  if(!merchant) {
    for(const line of lines) {
      const m=line.match(merchantLabels[2]);
      if(m){merchant=tidy(line.slice(m[0].length));if(merchant)break;}
    }
  }
  const paid=/实付|实际支付|实际付款|付款金额|支付金额|交易金额|消费金额|支出金额|收款金额|到账金额|转账金额|合计|总计|入账金额/;
  const excluded=/订单号|流水号|交易单号|商户单号|银行卡号|手机号|尾号|余额|可用额度|信用额度|优惠|折扣|立减|手续费|积分|奖励|原价|单价|小计|收款码/;
  const bankList=/交易\s*明细/.test(normalized) && /支出|收入|储蓄卡|借记卡/.test(normalized);
  const candidates=new Map();
  for(let i=0;i<lines.length;i++) {
    const line=lines[i],prev=lines[i-1]||'';
    if(excluded.test(line) && !paid.test(line))continue;
    let clean=line.replace(/20\d{2}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}\s*日?/g,' ')
      .replace(/(?:上午|下午|晚上|凌晨)?\s*\d{1,2}\s*[:：]\s*\d{2}(?::\d{2})?/g,' ');
    const re=/([+\-]?)\s*([¥￥]?)\s*(\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.(\d{1,2}))?\s*(元|块)?/g;
    for(const m of clean.matchAll(re)) {
      const start=m.index, end=start+m[0].length;
      if(/[\dA-Za-z.:/]/.test(clean[start-1]||'') || /[\dA-Za-z.:/]/.test(clean[end]||''))continue;
      if(m[3].replace(/,/g,'').length>8)continue;
      const currency=!!(m[2]||m[5]),decimal=!!m[4],signed=!!m[1];
      const alone=clean.replace(m[0],'').replace(/[\s:：。·]/g,'')==='';
      const labeled=paid.test(line) || (paid.test(prev) && prev.length<18);
      if(!currency && !decimal && !labeled)continue;
      if(!labeled && !currency && !alone && !signed)continue;
      const value=Number(m[3].replace(/,/g,'')+'.'+(m[4]||'0'));
      if(!Number.isFinite(value)||value<=0||value>999999999)continue;
      const score=(labeled?25:0)+(alone?12:0)+(currency?7:0)+(decimal?4:0)+(signed?4:0)
        -(excluded.test(line)?18:0)-(i>12&&!labeled?4:0);
      const key=value.toFixed(2),old=candidates.get(key);
      if(!old||score>old.score)candidates.set(key,{value:key,score,signed,sign:m[1]});
    }
  }
  let ranked=[...candidates.values()].sort((a,b)=>b.score-a.score);
  if(bankList && ranked.some(c=>c.signed))ranked=ranked.filter(c=>c.signed);
  const ambiguous=ranked.length>1 && ranked[0].score-ranked[1].score<5;
  const direction=ranked.length===1 && ranked[0].signed && (bankList || /退款|收入|收款/.test(normalized))
    ? (ranked[0].sign==='+'?'income':'expense')
    : /退款成功|退款到账|已退款|收款成功|已收款|已收钱|收入|工资到账/.test(normalized)
    && !/付款成功|支付成功|已付款/.test(normalized)?'income':'expense';
  const source=bankList?'银行卡'
    :/微信支付|微信付款|微信转账|微信收款|微信支付助手|财付通/.test(normalized)?'微信'
    :/支付宝|花呗|余额宝/.test(normalized)?'支付宝'
    :/银行|借记卡|储蓄卡|信用卡|交易明细/.test(normalized)?'银行卡':'';
  return {date,time,merchant,amounts:ranked.slice(0,12).map(x=>x.value),ambiguous,direction,source};
}
function screenshotCategory(text) {
  const rules=[
    [/咖啡|星巴克|瑞幸|奶茶|拿铁/,'咖啡饮品'],[/水果|零食/,'零食水果'],
    [/外卖|餐厅|饭店|午餐|晚餐|早餐|餐饮|美食|面馆|食堂|拌饭/,'餐饮美食'],
    [/地铁|公交|轨道交通/,'公共交通'],[/滴滴|出租车|打车|网约车/,'打车出行'],
    [/超市|菜市场|生鲜|买菜/,'买菜生鲜'],[/电影|影院|游戏/,'娱乐影音'],
    [/医院|药房|药店/,'医疗健康'],[/话费|移动通信|联通|电信/,'通讯网络'],
    [/宠物|猫粮|狗粮/,'宠物养护'],[/工资|薪酬/,'工资'],[/退款|报销/,'退款报销']
  ];
  return rules.find(([re])=>re.test(text))?.[1]||'其他';
}
