/* ISMS 條款對照台：Excel 匯出與匯入（純邏輯，不操作畫面）
   buildWorkbook() 產生工作表資料，交給 write-excel-file 寫檔；範本也是用同一個函式產生，
   所以範本、匯出檔與匯入解析的欄位名稱永遠一致。
   importWorkbook() 依「欄位名稱」而不是欄位位置辨識資料，也能讀其他公司自訂的 SoA／風險表格式。
   以一般 <script> 載入，頂層宣告與其他檔共用全域範圍。 */

/* ---------- 文件管制資訊（7.5） ---------- */
const DOC_FIELDS=[["no","文件編號"],["ver","版次"],["date","日期"],["author","編製"],["reviewer","審查"],["approver","核准"],["approvedAt","核准日期"]];
const DOC_STATUS=["草案","已核准"];
function sanitizeDoc(raw){
  const d={};DOC_FIELDS.forEach(([k])=>d[k]=isObj(raw)?str(raw[k],60).trim():"");
  d.status=isObj(raw)&&DOC_STATUS.includes(raw.status)?raw.status:"草案";
  return d;
}
function docLine(p){
  const d=sanitizeDoc(p&&p.doc),b="＿＿＿";
  return [["文件編號",d.no],["版次",d.ver],["日期",d.date],["狀態",d.status],["編製",d.author],["審查",d.reviewer],["核准",d.approver+(d.approvedAt?"（"+d.approvedAt+"）":"")]]
    .map(([k,v])=>`${k}：${v||b}`).join("｜");
}
function parseDocLine(text){
  const d={},s=String(text||"");if(!s.includes("文件編號"))return null;
  s.split("｜").forEach(part=>{const m=part.match(/^\s*([^：:]+)[：:]\s*(.*)$/);if(!m)return;
    const v=m[2].replace(/^＿+$/,"").trim();
    const f=DOC_FIELDS.find(([,l])=>l===m[1].trim());
    if(f)d[f[0]]=v;
    if(m[1].trim()==="狀態"&&DOC_STATUS.includes(v))d.status=v;
    if(m[1].trim()==="核准"){const a=v.match(/^(.*?)（(.+)）$/);if(a){d.approver=a[1];d.approvedAt=a[2]}}
  });
  return sanitizeDoc(d);
}

/* ---------- 共用 ---------- */
function fmtVal(f,v){
  if(f==="app")return (APP.find(a=>a.v===v)||{label:v}).label;
  if(f==="status")return STATUS[v]?STATUS[v].label:String(v);
  if(f==="focus")return v?"重點":"非重點";
  return v===""||v==null?"（空白）":String(v);
}
function reasonCodes(text){
  const rs=splitReasons(text);
  return Object.entries(REASON_CODES).filter(([,t])=>rs.includes(t)).map(([k])=>k).join("、");
}
/* 「A.5.16／18；A.8.2」「A.5.18 存取權限」這類寫法都拆成編號 */
function parseControlCodes(text){
  const out=[];
  String(text||"").split(/[、，,；;\s\n]+/).forEach(part=>{
    const m=part.match(/^A\.(\d)\.(\d+)((?:[／\/]\d+)*)/);if(!m)return;
    out.push(`A.${m[1]}.${m[2]}`);
    m[3].split(/[／\/]/).slice(1).forEach(n=>out.push(`A.${m[1]}.${n}`));
  });
  return [...new Set(out)];
}
const CIA_LABEL={C:"機密性",I:"完整性",A:"可用性"};
const TREAT_EXPORT={mitigate:"降低",accept:"接受",transfer:"移轉",avoid:"避免"};

/* ---------- 匯出 ---------- */
/* 回傳 write-excel-file 的工作表陣列：[{sheet, data, columns, stickyRowsCount}] */
/* 工作表共用的儲存格格式；top() 是每張表上方的標題、文件管制列與組織／範圍 */
function sheetKit(p){
  const H=t=>({value:String(t),fontWeight:"bold",backgroundColor:"#DCEBEE",wrap:true});
  const V=v=>v===null||v===undefined||v===""?null:(typeof v==="number"?{value:v,type:Number}:{value:String(v),wrap:true});
  const W=a=>a.map(w=>({width:w}));
  const table=(head,rows)=>[head.map(H),...rows.map(r=>r.map(V))];
  const T=v=>v?{value:String(v)}:null;   // 表頭與註記不換行，讓文字延伸到右側空白儲存格
  const top=title=>[[{value:title,fontWeight:"bold",fontSize:14}],[T(docLine(p))],[T(`${p.org||p.name||""}${p.scope?"｜驗證範圍："+p.scope:""}`)],[]];
  return {H,V,W,table,T,top};
}
function buildWorkbook(p,opts={}){
  const now=opts.now||new Date();
  const ctl=code=>(p.controls||{})[code]||{app:"",status:0,owner:"",evidence:"",reason:""};
  const cls=code=>(p.clauses||{})[code]||{status:0,owner:"",evidence:""};
  const {H,V,W,table,T,top}=sheetKit(p);
  const FM=focusMap(p), rbc=risksByControl(p), risks=p.risks||[];
  const lvTxt=s=>s?`${s}（${riskLevel(s,p).label}）`:"";

  const soa=ANNEX.map(c=>{const v=ctl(c.code);
    return [c.code,THEMES.find(t=>t.id===c.theme).name,c.name,c.isNew?"是":"",FM[c.code]?FM[c.code].map(f=>(FEATURE_MAP[f]||{label:"自行標示"}).label).join("、"):"",
      v.app?APP.find(a=>a.v===v.app).label:"",reasonCodes(v.reason),v.reason,v.impl||"",v.app==="N"?"":(v.app?STATUS[v.status].label:""),v.owner,v.co||"",v.evidence,(rbc[c.code]||[]).join("、"),c.ev,v.status===3?(v.verifier||""):"",v.status===3?(v.verifiedAt||""):"",v.checked||""]});
  const soaData=[...top("適用性聲明（Statement of Applicability）"),
    ...table(["控制措施編號","主題","控制措施","2022 新增","產業建議重點","適用性","理由代碼","納入或排除理由","實施方式","執行狀態","負責人","協辦單位","證據位置","關聯風險","常見證據參考","確認人","確認日期","最近抽查確認"],soa),
    [],[T("理由代碼：RA 風險評鑑結果、LR 法律或法規、CO 契約或客戶要求、BP 營運需求與業界最佳實務。控制措施名稱為工具自撰摘要，不含 ISO/IEC 27001 原文。")],[],
    ["編製","","審查","","核准",""].map((t,k)=>k%2?null:H(t)),["日期","","日期","","日期",""].map((t,k)=>k%2?null:H(t))];

  const rk=risks.map(r=>[r.id,r.title,r.asset,r.threat,r.vuln||"",r.existing||"",[...(r.cia||"")].map(x=>CIA_LABEL[x]).join("、"),r.owner,r.l||"",r.i||"",lvTxt(inherentScore(r)),
    TREAT_EXPORT[r.treat]||"",(r.controls||[]).map(c=>c+" "+ANNEX_MAP[c].name).join("\n"),r.plan,r.due,r.rl||"",r.ri||"",lvTxt(residualScore(r)),r.accepted?"已核准":"",r.status||""]);
  const rkData=[...top("風險評鑑表暨風險處理計畫"),
    ...table(["風險編號","風險描述","相關資產","威脅","脆弱性","現有控制","影響","風險擁有者","可能性","衝擊","固有風險","處理方式","選定控制措施","處理計畫","預計完成","殘餘可能性","殘餘衝擊","殘餘風險","擁有者核准","處理狀態"],rk)];

  const crit=riskCriteria(p);
  const critData=[...top("風險評鑑準則"),
    ["風險等級","分數下限","分數上限","處理原則"].map(H),...crit.levels.map(l=>[V(l.label),V(SCORES.find(x=>x>=l.min)||l.min),V(l.max),V(POLICIES.find(x=>x.v===l.policy).label)]),[],
    [H("風險分數"),T("可能性 × 衝擊（各 1–5 級），範圍 1–25")],
    [H("核准規定"),T("「需擁有者核准」等級的風險，處理後仍在此等級時須由風險擁有者核准接受；「不可接受」等級須處理至較低等級。")],[],
    ["等級","可能性","衝擊","可能性定義","衝擊定義"].map(H),...[1,2,3,4,5].map(n=>[V(n),V(LIKELIHOOD[n]),V(IMPACT[n]),V(((p.scale||{}).l||[])[n-1]||""),V(((p.scale||{}).i||[])[n-1]||"")])];

  const ck=riskChecks(p).map(c=>[{err:"衝突",warn:"待確認",info:"提醒"}[c.sev],c.rid||"",c.code||"",c.msg]);
  const clRows=CLAUSES.map(c=>{const v=cls(c.code);return [c.code,c.name,c.phase,c.desc,STATUS[v.status].label,v.owner,v.evidence]});

  const sum=[["專案",p.name],["組織",p.org],["驗證範圍",p.scope||""],["產業",INDUSTRY_MAP[p.industry||""]?INDUSTRY_MAP[p.industry||""].label:""],
    ["業務特性",projFeatures(p).map(f=>FEATURE_MAP[f].label).join("、")],["風險準則",criteriaText(p)],["匯出時間",now.toLocaleString("zh-TW",{hour12:false})],[]].map(r=>r.map(V));
  sum.push(["主題","控制措施數","適用","不適用","未決定","已實施","已驗證"].map(H));
  THEMES.forEach(t=>{const list=ANNEX.filter(c=>c.theme===t.id),vs=list.map(c=>ctl(c.code));
    sum.push([t.name,list.length,vs.filter(v=>v.app==="Y").length,vs.filter(v=>v.app==="N").length,vs.filter(v=>!v.app).length,vs.filter(v=>v.app==="Y"&&v.status===2).length,vs.filter(v=>v.app==="Y"&&v.status===3).length].map(V))});
  sum.push([],["不適用但未填排除理由",ANNEX.filter(c=>missingReason(ctl(c.code))).length].map(V));
  const laws=lawsFor(p);if(laws.length){sum.push([],[H("相關法規與標準（整理於"+RULES_DATE+"，請以官方公告為準）")]);laws.forEach(l=>sum.push([l.name,l.kind,l.note].map(V)))}

  const acts=(p.actions||[]).map(a=>[a.id,(ACTION_TYPE_MAP[a.type]||{}).label||"",a.source,a.raised,a.title,a.cause,a.correction,a.action,
    (a.refs||[]).join("、"),a.owner,a.due,actionOverdue(a,now)?a.status+"（逾期）":a.status,a.doneAt,a.verify,a.carried?"沿用自 "+a.carried:""]);
  const actData=[...top("改善追蹤（不符合、矯正措施與改善事項）"),
    ...table(["編號","類型","來源","提出日期","事項描述","原因分析","立即處置","改善或矯正措施","關聯條款／控制措施","負責人","預計完成","狀態","完成日期","有效性確認","備註"],acts),
    [],[T("依條款 9.2 內部稽核、9.3 管理審查、10.1 持續改善、10.2 不符合事項與矯正措施登錄。不符合事項應完成原因分析，並在措施完成後確認有效性再結案。")]];
  const spotRes={ok:"證據已確認",fail:"找不到或已過期",skip:"略過","":"未完成"};
  const spots=(p.spots||[]).slice().reverse().flatMap(s=>s.items.map(x=>{const c=ANNEX_MAP[x.id],r=x.kind==="risk"?(p.risks||[]).find(y=>y.id===x.id):null;
    return [s.id,s.date,x.kind==="ctl"?"控制措施":"風險",x.id,c?c.name:(r&&r.title)||"",x.kind==="ctl"?(ctl(x.id).evidence||""):(r&&r.plan)||"",(x.why||[]).join("、"),spotRes[x.result]||"",x.act,x.note]}));
  const spotData=[...top("模擬抽查紀錄"),...table(["抽查編號","日期","類型","編號","名稱","證據位置／處理計畫","抽樣原因","結果","改善事項","備註"],spots),
    [],[T("依稽核抽樣的方式，從已實施的控制措施與高風險中抽查，實際打開證據確認。找不到或已過期的項目登錄為改善事項（10.2）。可作為內部稽核（9.2）或稽核前自我檢查的紀錄。")]];
  const lg=(p.log||[]).slice().reverse().map(e=>{const c=ANNEX_MAP[e.c]||CLAUSE_MAP[e.c];
    return [new Date(e.t).toLocaleString("zh-TW",{hour12:false}),e.c,c?c.name:"",FIELD_LABEL[e.f]||e.f,fmtVal(e.f,e.from),fmtVal(e.f,e.to)]});

  return [
    {sheet:"適用性聲明SoA",data:soaData,columns:W([12,10,24,8,18,8,9,30,28,10,14,16,24,14,28,12,11,11]),stickyRowsCount:5},
    {sheet:"風險登錄表",data:rkData,columns:W([9,26,16,24,24,18,12,14,7,7,11,8,28,26,11,7,7,11,9,9]),stickyRowsCount:5},
    {sheet:"風險評鑑準則",data:critData,columns:W([14,30,20,36,44])},
    {sheet:"連動檢查",data:[...top("風險評鑑與 SoA 連動檢查"),...table(["類型","風險","控制措施","說明"],ck)],columns:W([8,9,10,70])},
    {sheet:"改善追蹤",data:actData,columns:W([8,12,16,11,30,24,22,28,14,12,11,12,11,24,12]),stickyRowsCount:5},
    {sheet:"抽查紀錄",data:spotData,columns:W([9,11,9,9,24,26,20,14,9,24]),stickyRowsCount:5},
    {sheet:"條款4-10檢核",data:[...top("管理系統條款 4–10 檢核"),...table(["條款","名稱","PDCA","說明","執行狀態","負責人","證據位置"],clRows)],columns:W([8,24,6,40,10,14,26]),stickyRowsCount:5},
    {sheet:"統計摘要",data:sum,columns:W([22,14,10,10,10,10,10])},
    {sheet:"修改紀錄",data:table(["時間","編號","名稱","欄位","變更前","變更後"],lg),columns:W([20,9,24,10,18,18]),stickyRowsCount:1}
  ];
}

/* 稽核用 SoA：只放正式文件需要的 8 欄，統計用公式，在 Excel 修改後會自動更新。
   產業建議、關聯風險、常見證據等工作資訊留在完整工作底稿（buildWorkbook）。 */
function buildAuditWorkbook(p){
  const ctl=code=>(p.controls||{})[code]||{app:"",status:0,evidence:"",reason:"",impl:""};
  const {H,V,W,T}=sheetKit(p);
  const known=new Set(Object.values(REASON_CODES));
  const theme=c=>{const t=THEMES.find(x=>x.id===c.theme);return `A.${t.id} ${t.name}`};
  const rows=ANNEX.map(c=>{const v=ctl(c.code),rs=splitReasons(v.reason);
    const note=v.app==="N"?rs.join("；"):[v.impl||"",...rs.filter(r=>!known.has(r))].filter(Boolean).join("；");
    return [theme(c),c.code,c.name,v.app?APP.find(a=>a.v===v.app).label:"",v.app==="Y"?reasonCodes(v.reason):"",
      v.app==="N"?"不適用":v.app==="Y"?STATUS[v.status].label:"",note,v.evidence||""].map(V)});
  const HEAD=5,first=HEAD+1,last=HEAD+ANNEX.length,S="'適用性聲明SoA'!";
  const soaData=[[{value:"適用性聲明（Statement of Applicability）　ISO/IEC 27001:2022 附錄 A",fontWeight:"bold",fontSize:14}],[T(docLine(p))],
    [T(`${p.org||p.name||""}${p.scope?"｜驗證範圍："+p.scope:""}`)],
    [T("理由代碼：RA 風險評鑑結果、LR 法律或法規、CO 契約或客戶要求、BP 營運需求與業界最佳實務")],
    ["主題","控制措施編號","控制措施","適用性","理由代碼","執行狀態","實施方式／排除理由","證據位置／對應文件"].map(H),...rows,
    [],[T("控制措施名稱為工具自撰摘要，不含 ISO/IEC 27001 原文。")],[],
    ["編製","","審查","","核准",""].map((t,k)=>k%2?null:H(t)),["日期","","日期","","日期",""].map((t,k)=>k%2?null:H(t))];
  const F=f=>({value:f,type:"Formula"});
  const rng=col=>`${S}$${col}$${first}:$${col}$${last}`;
  const cnt=(col,val)=>F(`COUNTIF(${rng(col)},"${val}")`);
  const stat=[[{value:"適用性聲明統計",fontWeight:"bold",fontSize:14}],[T("數字以公式計算，修改「適用性聲明SoA」後會自動更新")],[],
    [H("一、適用性"),H("數量")],[V("適用"),cnt("D","適用")],[V("不適用"),cnt("D","不適用")],
    [V("未決定"),F(`COUNTA(${rng("B")})-COUNTIF(${rng("D")},"適用")-COUNTIF(${rng("D")},"不適用")`)],[V("控制措施總數"),F(`COUNTA(${rng("B")})`)],[],
    [H("二、執行狀態（適用項目）"),H("數量")],...STATUS.map(s=>[V(s.label),cnt("F",s.label)]),[],
    [H("三、依主題"),H("控制措施數"),H("適用"),H("已實施或已驗證")],
    ...THEMES.map(t=>{const k=`A.${t.id} ${t.name}`;return [V(k),cnt("A",k),F(`COUNTIFS(${rng("A")},"${k}",${rng("D")},"適用")`),
      F(`COUNTIFS(${rng("A")},"${k}",${rng("F")},"已實施")+COUNTIFS(${rng("A")},"${k}",${rng("F")},"已驗證")`)]})];
  return [
    {sheet:"適用性聲明SoA",data:soaData,columns:W([14,12,24,8,10,10,40,24]),stickyRowsCount:HEAD},
    {sheet:"SoA統計",data:stat,columns:W([26,12,10,16])}
  ];
}

/* ---------- 匯入 ---------- */
/* 欄位名稱的各種寫法（去除空白與括號內文字後比對） */
const IMPORT_COLS={
  soa:{code:["控制措施編號","控制編號"],app:["適用性","是否適用"],codes:["理由代碼","選擇理由"],reason:["納入或排除理由","排除理由","納入理由"],
    impl:["實施方式","實施方式/排除理由"],status:["執行狀態","實施狀態"],owner:["負責人"],co:["協辦單位","協辦"],evidence:["證據位置","對應文件","證據位置/對應文件"]},
  risk:{id:["風險編號"],title:["風險描述","風險名稱"],asset:["相關資產","資產/範圍","資產"],threat:["威脅","威脅與弱點"],vuln:["脆弱性","弱點","脆弱性/待確認"],
    existing:["現有控制","現有控制待查證"],cia:["影響","CIA"],owner:["風險擁有者","擁有者","擁有者/期限"],l:["可能性","L"],i:["衝擊","I"],
    treat:["處理方式","擬採處理"],controls:["選定控制措施","選用控制","對應控制"],plan:["處理計畫"],due:["預計完成","預計完成日","處理期限"],
    rl:["殘餘可能性","殘餘L"],ri:["殘餘衝擊","殘餘I"],accepted:["擁有者核准"],status:["處理狀態","狀態"]},
  action:{id:["編號","改善編號","矯正編號"],type:["類型"],source:["來源"],raised:["提出日期","發現日期"],title:["事項描述","問題描述","不符合事項"],
    cause:["原因分析"],correction:["立即處置"],action:["改善或矯正措施","矯正措施","改善措施"],refs:["關聯條款/控制措施","關聯條款"],owner:["負責人"],
    due:["預計完成","預計完成日"],status:["狀態","處理狀態"],doneAt:["完成日期"],verify:["有效性確認"],note:["備註"]},
  clause:{code:["條款"],status:["執行狀態","實施狀態"],owner:["負責人"],evidence:["證據位置","對應文件"]}
};
/* 匯入結果顯示用的欄位名稱；important 是沒對到時要提醒的欄位 */
const IMPORT_LABEL={
  soa:{kind:"適用性聲明（SoA）",f:{code:"控制措施編號",app:"適用性",codes:"理由代碼",reason:"納入／排除理由",impl:"實施方式",status:"執行狀態",owner:"負責人",evidence:"證據位置"},important:["reason","status","owner"]},
  risk:{kind:"風險評鑑表",f:{id:"風險編號",title:"風險描述",asset:"相關資產",threat:"威脅",vuln:"脆弱性",existing:"現有控制",cia:"影響（CIA）",owner:"風險擁有者",l:"可能性",i:"衝擊",treat:"處理方式",controls:"選定控制措施",plan:"處理計畫",due:"預計完成",rl:"殘餘可能性",ri:"殘餘衝擊",accepted:"擁有者核准",status:"處理狀態"},important:["title","owner","l","i","treat","controls"]},
  action:{kind:"改善追蹤",f:{id:"編號",type:"類型",source:"來源",raised:"提出日期",title:"事項描述",cause:"原因分析",correction:"立即處置",action:"改善或矯正措施",refs:"關聯條款",owner:"負責人",due:"預計完成",status:"狀態",doneAt:"完成日期",verify:"有效性確認",note:"備註"},important:["owner","due"]},
  clause:{kind:"條款 4–10",f:{code:"條款",status:"執行狀態",owner:"負責人",evidence:"證據位置"},important:["status"]}
};
/* 記錄某張表的欄位對應：哪個 Excel 欄名對到哪個欄位、哪些欄被略過、哪些重要欄位沒找到 */
function colReport(sheet,type,row,m){
  const L=IMPORT_LABEL[type],used=new Set(Object.values(m));
  return {sheet,kind:L.kind,
    mapped:Object.entries(m).sort((a,b)=>a[1]-b[1]).map(([f,k])=>({from:cellText(row[k]),to:L.f[f]||f})),
    ignored:(row||[]).map((h,k)=>used.has(k)?"":cellText(h)).filter(Boolean),
    // 理由寫在「理由代碼」欄或「實施方式／排除理由」合併欄時，不算缺少理由欄
    missing:L.important.filter(f=>!(f in m)&&!(type==="soa"&&f==="reason"&&("codes" in m||"impl" in m))).map(f=>L.f[f])};
}
function normHead(h){return String(h??"").replace(/[（(][^）)]*[）)]/g,"").replace(/\s+/g,"").replace(/／/g,"/")}
function cellText(v){
  if(v===null||v===undefined)return "";
  if(v instanceof Date&&!isNaN(v))return v.toISOString().slice(0,10);
  return String(v).trim();
}
function findHeader(data,keys){
  for(let r=0;r<Math.min(data.length,25);r++)if((data[r]||[]).some(h=>keys.includes(normHead(h))))return r;
  return -1;
}
/* 先找完全相同的欄名，再找開頭相同的，避免「擁有者」吃掉「擁有者核准」 */
function mapColumns(row,spec){
  const hs=row.map(normHead),m={},used=new Set();
  for(const [f,al] of Object.entries(spec)){const k=hs.findIndex((h,i)=>!used.has(i)&&al.includes(h));if(k>=0){m[f]=k;used.add(k)}}
  for(const [f,al] of Object.entries(spec)){if(f in m)continue;const k=hs.findIndex((h,i)=>h&&!used.has(i)&&al.some(a=>h.startsWith(a)));if(k>=0){m[f]=k;used.add(k)}}
  return m;
}
function appFrom(t){return /^(適用|納入|是|Y|Yes)$/i.test(t)?"Y":/^(不適用|排除|否|N|No)$/i.test(t)?"N":""}
function statusFrom(t){if(t in STATUS_ALIAS)return STATUS_ALIAS[t];const k=STATUS.findIndex(s=>s.label===t);return k<0?0:k}
function treatFrom(t){return {"降低":"mitigate","接受":"accept","移轉":"transfer","轉移":"transfer","避免":"avoid"}[t]||""}
function dueFrom(v){
  if(v instanceof Date&&!isNaN(v))return v.toISOString().slice(0,10);
  const m=String(v||"").trim().match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.](\d{1,2}))?$/);
  return m?`${m[1]}-${m[2].padStart(2,"0")}${m[3]?"-"+m[3].padStart(2,"0"):""}`:"";
}
/* 「須處理，或經擁有者核准後條件接受」屬於需核准，所以先判斷「不可接受」，再判斷「核准」 */
function policyFrom(t){return /不可接受|不得|須優先/.test(t)?"treat":/核准/.test(t)?"approve":/可接受/.test(t)?"accept":/須處理|必須處理/.test(t)?"treat":""}
/* 風險評鑑準則表中的「可能性定義」「衝擊定義」 */
/* 文字描述格式：「可能性 L｜5 幾乎必然(每月) / 3 可能(每年) / 1 幾乎不發生(數年)」，只填有寫到的等級 */
function parseScaleText(data){
  const s={l:["","","","",""],i:["","","","",""]};let hit=false;
  for(const row of data){const cells=(row||[]).map(cellText);
    for(let k=0;k<cells.length-1;k++){const lab=cells[k].replace(/\s+/g,"");const key=/^可能性(L)?$/i.test(lab)?"l":/^(衝擊|影響)(I)?$/i.test(lab)?"i":null;if(!key)continue;
      for(const part of cells[k+1].split(/[\/／；;\n]+/)){const m=part.trim().match(/^([1-5])\s*[:：.、]?\s*(.+)$/);if(m){s[key][+m[1]-1]=m[2].trim().slice(0,200);hit=true}}}}
  return hit?sanitizeScale(s):null;
}
function parseScale(data){
  const h=data.findIndex(r=>(r||[]).map(normHead).includes("可能性定義"));if(h<0)return parseScaleText(data);
  const hs=data[h].map(normHead),cl=hs.indexOf("可能性定義"),ci=hs.indexOf("衝擊定義"),cn=hs.indexOf("等級");
  const s={l:["","","","",""],i:["","","","",""]};
  for(const row of data.slice(h+1,h+8)){const n=Number(cellText((row||[])[cn<0?0:cn]));if(!(n>=1&&n<=5))continue;
    s.l[n-1]=cellText(row[cl]);if(ci>=0)s.i[n-1]=cellText(row[ci])}
  return sanitizeScale(s);
}
function parseCriteria(data){
  // 本工具格式：風險等級｜分數下限｜分數上限｜處理原則
  const h=data.findIndex(r=>(r||[]).map(normHead).includes("風險等級")&&(r||[]).map(normHead).includes("分數上限"));
  if(h>=0){const m=mapColumns(data[h],{label:["風險等級"],max:["分數上限"],policy:["處理原則"]}),lv=[];
    for(let r=h+1;r<data.length;r++){const row=data[r]||[],label=cellText(row[m.label]);if(!label)break;
      lv.push({label,max:Number(cellText(row[m.max])),policy:policyFrom(cellText(row[m.policy]))||(POLICIES.find(x=>x.label===cellText(row[m.policy]))||{}).v||""})}
    const c=sanitizeCriteria({levels:lv});if(c)return c;
  }
  // 文字描述格式：「高風險｜R 15~25：不可接受…」
  const lv=[];
  for(const row of data){const cells=(row||[]).map(cellText);
    for(let k=0;k<cells.length-1;k++){const a=cells[k].match(/^(.{1,4})風險$/),b=cells[k+1].match(/R\s*(\d+)\s*[~～–-]\s*(\d+)\s*[:：]?\s*(.*)$/);
      if(a&&b)lv.push({label:a[1],max:Number(b[2]),policy:policyFrom(b[3])})}}
  return sanitizeCriteria({levels:lv.sort((x,y)=>x.max-y.max)});
}
/* sheets：[{sheet, data:[[儲存格值…]…]}]，回傳 {raw, report}；raw 再交給 sanitizeProject() */
function importWorkbook(sheets,opts={}){
  const raw={name:opts.name||"匯入專案",org:"",controls:{},clauses:{},risks:[],actions:[],criteria:null,doc:null};
  const report={controls:0,risks:0,clauses:0,actions:0,criteria:false,sheets:[],warnings:[],columns:[],seen:[]};
  const seenRisk=new Set(),warn=m=>{if(report.warnings.length<50)report.warnings.push(m)};
  for(const {sheet,data} of sheets||[]){
    if(!Array.isArray(data))continue;
    report.seen.push(sheet);
    if(!raw.doc)for(const row of data.slice(0,5)){for(const c of row||[]){const d=parseDocLine(c);if(d){raw.doc=d;break}}if(raw.doc)break}
    if(!raw.org)for(const row of data.slice(0,5)){const t=cellText((row||[])[0]);const m=t.match(/^(.+?)｜驗證範圍：(.+)$/);if(m){const ph=x=>/^（.*）$/.test(x)?"":x;raw.org=ph(m[1]);raw.scope=ph(m[2]);break}}
    // 統計摘要的「產業」「業務特性」列
    for(const row of data.slice(0,12)){const k=cellText((row||[])[0]),v=cellText((row||[])[1]);if(!v)continue;
      if(k==="專案"&&!raw.projName)raw.projName=v.slice(0,120);
      if(k==="產業"&&!raw.industry){const ind=INDUSTRIES.find(x=>x.label===v);if(ind)raw.industry=ind.id}
      if(k==="業務特性"&&!raw.features){raw.features=FEATURES.filter(f=>f.id!=="manual"&&v.includes(f.label)).map(f=>f.id)/* 標籤本身可能含「、」，所以用包含比對 */}}
    const hs=findHeader(data,IMPORT_COLS.soa.code);
    const ms=hs>=0?mapColumns(data[hs],IMPORT_COLS.soa):null;
    // 沒有「適用性」欄的表（例如修訂對照、證據清單）不當成 SoA
    if(ms&&!("app" in ms)){if(!/準則/.test(sheet))continue}
    if(ms&&"app" in ms){const m=ms;let n=0;
      for(const row of data.slice(hs+1)){const code=cellText(row&&row[m.code]);if(!/^A\.\d\.\d+$/.test(code))continue;
        if(!ANNEX_MAP[code]){warn(`「${sheet}」的 ${code} 不是 2022 版附錄 A 的編號，已略過`);continue}
        if(raw.controls[code]){warn(`${code} 在多個工作表出現，保留第一次讀到的「${report.sheets[0]||sheet}」內容`);continue}
        const g=k=>k in m?cellText(row[m[k]]):"";
        let app=appFrom(g("app")),st=g("status");if(st==="不適用"){app="N";st=""}
        const rs=splitReasons(g("reason"));
        (g("codes").match(/RA|LR|CO|BP/g)||[]).forEach(k=>{if(!rs.includes(REASON_CODES[k]))rs.push(REASON_CODES[k])});
        let impl=g("impl");if(app==="N"&&!g("reason")&&impl){rs.push(impl);impl=""}
        if(app==="Y"&&/待驗證|待確認|待查證/.test(st))(report.pending=report.pending||[]).push(code);
        raw.controls[code]={app,status:app==="N"?0:statusFrom(st),owner:g("owner"),evidence:g("evidence"),reason:rs.join("；"),impl};if(g("co"))raw.controls[code].co=g("co");n++}
      report.controls+=n;if(n){report.sheets.push(sheet);report.columns.push(colReport(sheet,"soa",data[hs],m))}
      if(n&&n<93)warn(`「${sheet}」只有 ${n} 項控制措施，其餘項目為未決定`);
      continue}
    // 改善追蹤表：要有「事項描述」與「狀態」
    const ha=findHeader(data,IMPORT_COLS.action.title);
    const ma=ha>=0?mapColumns(data[ha],IMPORT_COLS.action):null;
    if(ma&&"id" in ma&&"status" in ma){const m=ma,seen=new Set(raw.actions.map(a=>a.id));let n=0;
      for(const row of data.slice(ha+1)){const id=cellText(row&&row[m.id]);if(!/^I-\d{1,4}$/.test(id))continue;
        if(seen.has(id)){warn(`改善事項 ${id} 重複，只保留第一筆`);continue}
        const g=k=>k in m?cellText(row[m[k]]):"";
        const t=ACTION_TYPES.find(x=>x.label===g("type"));
        const carried=(g("note").match(/^沿用自\s*(.+)$/)||[])[1]||"";
        raw.actions.push({id,type:t?t.v:"nc",source:g("source"),raised:dueFrom(row[m.raised]),title:g("title"),cause:g("cause"),correction:g("correction"),
          action:g("action"),refs:parseRefCodes(g("refs")),owner:g("owner"),due:dueFrom(row[m.due]),status:g("status").replace(/（.*）$/,""),
          doneAt:dueFrom(row[m.doneAt]),verify:g("verify"),carried});
        seen.add(id);n++}
      report.actions+=n;if(n){report.sheets.push(sheet);report.columns.push(colReport(sheet,"action",data[ha],m))}continue}
    const hr=findHeader(data,IMPORT_COLS.risk.id);
    const mr=hr>=0?mapColumns(data[hr],IMPORT_COLS.risk):null;
    // 至少要有編號以外的兩個風險欄位，才當成風險表（避免說明頁裡提到「風險編號」）
    if(mr&&["asset","threat","l","i","treat","controls","owner","title"].filter(k=>k in mr).length>=2){const m=mr;let n=0;
      for(const row of data.slice(hr+1)){const id=cellText(row&&row[m.id]);if(!id)continue;
        if(!/^[A-Z]{1,4}-\d{1,4}$/.test(id)){warn(`「${sheet}」的風險編號「${id}」格式不符（例如 R-001），已略過`);continue}
        if(seenRisk.has(id)){warn(`風險編號 ${id} 重複，只保留第一筆`);continue}
        const g=k=>k in m?cellText(row[m[k]]):"";
        // 範本預留的空白列（只有編號）略過
        if(["title","asset","threat","l","i","treat","controls","owner"].every(k=>!g(k)))continue;
        const treatTxt=g("treat"),treat=treatFrom(treatTxt);
        const codes=parseControlCodes(g("controls"));
        codes.filter(c=>!ANNEX_MAP[c]).forEach(c=>warn(`${id} 引用的 ${c} 不是 2022 版附錄 A 的編號，已略過`));
        let owner=g("owner"),due=dueFrom(k_due(row,m));
        if(owner.includes("／")||owner.includes("/")){const [o,d]=owner.split(/[／\/]/);owner=o.trim();if(!due)due=dueFrom(d)}
        const title=g("title")||[g("asset"),g("threat")].filter(Boolean).join("：");
        raw.risks.push({id,title,asset:g("asset"),threat:g("threat"),vuln:g("vuln"),existing:g("existing"),
          cia:[..."CIA"].filter(x=>g("cia").includes(x)||g("cia").includes(CIA_LABEL[x])).join(""),owner,
          l:Number(g("l"))||0,i:Number(g("i"))||0,rl:Number(g("rl"))||0,ri:Number(g("ri"))||0,
          treat,plan:g("plan")||(treat?"":treatTxt),controls:codes.filter(c=>ANNEX_MAP[c]),due,
          accepted:/已核准|^是$|^Y$|✓|^V$/i.test(g("accepted")),status:RISK_STATUS.includes(g("status"))?g("status"):""});
        seenRisk.add(id);n++}
      report.risks+=n;if(n){report.sheets.push(sheet);report.columns.push(colReport(sheet,"risk",data[hr],m))}continue}
    const hc=findHeader(data,IMPORT_COLS.clause.code);
    if(hc>=0){const m=mapColumns(data[hc],IMPORT_COLS.clause);let n=0;
      for(const row of data.slice(hc+1)){const code=cellText(row&&row[m.code]);if(!CLAUSE_MAP[code])continue;
        const g=k=>k in m?cellText(row[m[k]]):"";
        raw.clauses[code]={status:statusFrom(g("status")),owner:g("owner"),evidence:g("evidence")};n++}
      report.clauses+=n;if(n){report.sheets.push(sheet);report.columns.push(colReport(sheet,"clause",data[hc],m))}continue}
    if(!raw.scale){const sc=parseScale(data);if(sc)raw.scale=sc}
    if(/準則/.test(sheet)||!raw.criteria){const c=parseCriteria(data);if(c&&!raw.criteria){raw.criteria=c;report.criteria=true;report.sheets.push(sheet)}}
  }
  if(report.pending&&report.pending.length)warn(`${report.pending.length} 項執行狀態寫「待驗證」，已先當成「已實施」匯入（${report.pending.slice(0,6).join("、")}${report.pending.length>6?"…":""}）；建議用稽核準備的「模擬抽查」實際確認證據`);
  function k_due(row,m){return "due" in m?row[m.due]:""}
  if(!report.controls&&!report.risks)throw new Error(`找不到 SoA 或風險評鑑表：需要有「控制措施編號」加「適用性」欄，或「風險編號」加風險描述、可能性等欄位${report.seen.length?`（已檢查工作表：${report.seen.slice(0,6).join("、")}${report.seen.length>6?" 等":""}）`:""}。可下載空白範本對照欄位名稱`);
  return {raw,report};
}

/* ---------- 負責人個人填報表與局部匯回 ---------- */
/* 產出只含單一負責人項目的精簡 Excel：不含「適用性」欄，避免誤改 SoA 適用性判定；
   對方填好執行狀態、實施方式、證據位置或進度後，寄回即可用 diffPartialWorkbook / applyPartialMerge 局部合併。 */
function buildOwnerWorkbook(p,owner,opts={}){
  const scope=opts.scope==="all"?"all":"pending";
  const now=opts.now||new Date();
  const sum=ownerSummary(p,owner,now);
  const {H,V,W,table,T}=sheetKit(p);
  const ctls=scope==="all"?sum.controls:sum.controls.filter(x=>x.pending);
  const cls=scope==="all"?sum.clauses:sum.clauses.filter(x=>x.pending);
  const rks=scope==="all"?sum.risks:sum.risks.filter(x=>x.pending);
  const acts=sum.actions;
  const header=(title,hint)=>[
    [{value:`${title}｜${sum.owner}`,fontWeight:"bold",fontSize:14}],
    [T(`${p.org||p.name||""}${p.scope?"｜驗證範圍："+p.scope:""}`)],
    [T(hint)],
    []
  ];
  const sheets=[];
  if(ctls.length){
    const rows=ctls.map(x=>[x.code,x.name,x.gaps.join("、")||"例行確認",x.statusLabel,x.impl,x.evidence,x.evExample,sum.owner]);
    sheets.push({sheet:"控制措施填報",stickyRowsCount:5,columns:W([12,24,18,12,30,28,28,14]),
      data:[...header("附錄 A 控制措施填報表","請填寫「執行狀態」「實施方式」「證據位置」，完成後寄回資安窗口即可局部匯回；執行狀態可填：未開始、部分實施、已實施"),
        ...table(["控制措施編號","控制措施","待補說明","執行狀態","實施方式","證據位置","常見證據參考","負責人"],rows)]});
  }
  if(cls.length){
    const rows=cls.map(x=>[x.code,x.name,x.gaps.join("、")||"例行確認",x.statusLabel,x.evidence,sum.owner]);
    sheets.push({sheet:"條款4-10填報",stickyRowsCount:5,columns:W([10,24,18,12,30,14]),
      data:[...header("管理系統條款 4–10 填報表","請填寫「執行狀態」「證據位置」，完成後寄回資安窗口即可局部匯回；執行狀態可填：未開始、部分實施、已實施"),
        ...table(["條款","名稱","待補說明","執行狀態","證據位置","負責人"],rows)]});
  }
  if(rks.length){
    const lvTxt=s=>s?`${s}（${riskLevel(s,p).label}）`:"";
    const rows=rks.map(x=>[x.id,x.title,lvTxt(x.score),TREAT_EXPORT[x.treat]||"",x.plan,x.due,x.status,x.accepted?"已核准":"",sum.owner]);
    sheets.push({sheet:"風險處理填報",stickyRowsCount:5,columns:W([10,28,12,10,30,12,12,12,14]),
      data:[...header("風險處理計畫填報表","請更新「處理計畫」「預計完成」「處理狀態」（規劃中／處理中／已完成）或「擁有者核准」（已核准），寄回後即可局部匯回"),
        ...table(["風險編號","風險描述","固有風險","處理方式","處理計畫","預計完成","處理狀態","擁有者核准","風險擁有者"],rows)]});
  }
  if(acts.length){
    const rows=acts.map(x=>{const a=(p.actions||[]).find(y=>y.id===x.id)||{};
      return [x.id,x.typeLabel,x.title,a.correction||"",a.cause||"",a.action||"",x.due,x.status,a.doneAt||"",a.verify||"",sum.owner]});
    sheets.push({sheet:"改善事項填報",stickyRowsCount:5,columns:W([9,12,28,22,24,28,12,12,12,24,14]),
      data:[...header("改善事項填報表","請更新「立即處置」「原因分析」「改善或矯正措施」「預計完成」「狀態」（待處理／處理中／已完成）與「完成日期」，寄回後即可局部匯回"),
        ...table(["編號","類型","事項描述","立即處置","原因分析","改善或矯正措施","預計完成","狀態","完成日期","有效性確認","負責人"],rows)]});
  }
  if(!sheets.length){
    sheets.push({sheet:"填報清單",columns:W([16,44]),
      data:[...header("負責人填報清單","目前沒有需要補充的項目。"),[H("說明"),V(`${sum.owner} 目前沒有待補項目`)]]});
  }
  return sheets;
}

const PARTIAL_FIELD_LABEL={
  ctl:{status:"執行狀態",impl:"實施方式",evidence:"證據位置",owner:"負責人",co:"協辦單位"},
  clause:{status:"執行狀態",evidence:"證據位置",owner:"負責人"},
  risk:{plan:"處理計畫",due:"預計完成",status:"處理狀態",accepted:"擁有者核准",owner:"風險擁有者"},
  action:{correction:"立即處置",cause:"原因分析",action:"改善或矯正措施",due:"預計完成",status:"狀態",doneAt:"完成日期",verify:"有效性確認",owner:"負責人"}
};
/* 比對同事填回的 Excel（個人填報表或完整工作底稿）與目前專案的差異。
   只比對有填值的欄位，不會清空既有資料、不會新增或刪除項目，也不會修改適用性判定。 */
function diffPartialWorkbook(p,sheets){
  if(!p)throw new Error("目前沒有開啟的專案");
  const changes=[],skipped=[],usedSheets=[],seen=[];
  let matchedRows=0,unchanged=0;
  const addSkip=m=>{if(skipped.length<40)skipped.push(m)};
  const ctl=code=>(p.controls||{})[code]||{app:"",status:0,owner:"",evidence:"",reason:"",impl:"",co:""};
  const cls=code=>(p.clauses||{})[code]||{status:0,owner:"",evidence:""};
  const rMap=Object.fromEntries((p.risks||[]).map(r=>[r.id,r]));
  const aMap=Object.fromEntries((p.actions||[]).map(a=>[a.id,a]));
  const seenIds=new Set();
  const pushDiff=(kind,code,title,field,fromVal,toVal,fmt)=>{
    const id=`${kind}:${code}:${field}`;
    if(fromVal===toVal||seenIds.has(id))return false;
    seenIds.add(id);
    const f=fmt||(v=>v===""||v==null?"（空白）":String(v));
    changes.push({id,kind,code,title,field,fieldLabel:(PARTIAL_FIELD_LABEL[kind]||{})[field]||field,fromVal,toVal,from:f(fromVal),to:f(toVal)});
    return true;
  };
  const statusVal=t=>{if(!t)return null;if(t in STATUS_ALIAS)return STATUS_ALIAS[t];const k=STATUS.findIndex(s=>s.label===t);return k<0?null:k};

  for(const {sheet,data} of sheets||[]){
    if(!Array.isArray(data))continue;
    seen.push(sheet);
    // 1. 控制措施（可無適用性欄，只要有控制措施編號＋任一可填欄位）
    const hs=findHeader(data,IMPORT_COLS.soa.code);
    const ms=hs>=0?mapColumns(data[hs],IMPORT_COLS.soa):null;
    if(ms&&["status","impl","evidence","owner","co"].some(k=>k in ms)){
      let hit=false;
      for(const row of data.slice(hs+1)){
        const code=cellText(row&&row[ms.code]);if(!/^A\.\d\.\d+$/.test(code))continue;
        const c=ANNEX_MAP[code];if(!c){addSkip(`${code} 不是 2022 版附錄 A 編號，已略過`);continue}
        const curV=ctl(code);
        if(curV.app==="N"){addSkip(`${code} ${c.name} 目前判為不適用，已略過`);continue}
        hit=true;matchedRows++;
        const g=k=>k in ms?cellText(row[ms[k]]):"";
        let rowChanged=false;
        const stTxt=g("status"),st=statusVal(stTxt);
        if(st!==null){
          if(curV.app!=="Y")addSkip(`${code} 尚未判定適用性，未更新執行狀態（${stTxt}）`);
          else if(pushDiff("ctl",code,c.name,"status",curV.status||0,st,v=>STATUS[v]?STATUS[v].label:String(v)))rowChanged=true;
        }
        for(const f of ["impl","evidence","owner","co"]){
          const v=g(f);if(!v)continue;
          const next=f==="co"?normCo(v):v;
          if(pushDiff("ctl",code,c.name,f,curV[f]||"",next))rowChanged=true;
        }
        if(!rowChanged)unchanged++;
      }
      if(hit)usedSheets.push(sheet);
      continue;
    }
    // 2. 改善事項（需有編號＋事項描述或改善欄位）
    const ha=findHeader(data,IMPORT_COLS.action.title);
    const ma=ha>=0?mapColumns(data[ha],IMPORT_COLS.action):null;
    if(ma&&"id" in ma&&["status","action","cause","correction","verify","doneAt","due","owner"].some(k=>k in ma)){
      let hit=false;
      for(const row of data.slice(ha+1)){
        const id=cellText(row&&row[ma.id]);if(!/^I-\d{1,4}$/.test(id))continue;
        const curA=aMap[id];if(!curA){addSkip(`改善事項 ${id} 不在目前專案中，已略過`);continue}
        hit=true;matchedRows++;
        const g=k=>k in ma?cellText(row[ma[k]]):"";
        let rowChanged=false;
        for(const f of ["correction","cause","action","verify","owner"]){
          const v=g(f);if(v&&pushDiff("action",id,curA.title||id,f,curA[f]||"",v))rowChanged=true;
        }
        for(const f of ["due","doneAt"]){
          if(!(f in ma))continue;
          const v=dueFrom(row[ma[f]]);if(v&&pushDiff("action",id,curA.title||id,f,curA[f]||"",v))rowChanged=true;
        }
        const st=g("status").replace(/（.*）$/,"");
        if(st&&ACTION_STATUS.includes(st)&&pushDiff("action",id,curA.title||id,"status",curA.status||"",st))rowChanged=true;
        if(!rowChanged)unchanged++;
      }
      if(hit)usedSheets.push(sheet);
      continue;
    }
    // 3. 風險處理（需有風險編號＋處理相關欄位）
    const hr=findHeader(data,IMPORT_COLS.risk.id);
    const mr=hr>=0?mapColumns(data[hr],IMPORT_COLS.risk):null;
    if(mr&&["plan","due","status","accepted","owner"].some(k=>k in mr)){
      let hit=false;
      for(const row of data.slice(hr+1)){
        const id=cellText(row&&row[mr.id]);if(!/^[A-Z]{1,4}-\d{1,4}$/.test(id))continue;
        const curR=rMap[id];if(!curR){addSkip(`風險 ${id} 不在目前專案中，已略過`);continue}
        hit=true;matchedRows++;
        const g=k=>k in mr?cellText(row[mr[k]]):"";
        let rowChanged=false;
        for(const f of ["plan","owner"]){
          const v=g(f);if(v&&pushDiff("risk",id,curR.title||id,f,curR[f]||"",v))rowChanged=true;
        }
        if("due" in mr){
          const v=dueFrom(row[mr.due]);if(v&&pushDiff("risk",id,curR.title||id,"due",curR.due||"",v))rowChanged=true;
        }
        const st=g("status");
        if(st&&RISK_STATUS.includes(st)&&pushDiff("risk",id,curR.title||id,"status",curR.status||"",st))rowChanged=true;
        const accTxt=g("accepted");
        if(accTxt){
          const acc=/已核准|^是$|^Y$|✓|^V$/i.test(accTxt)?true:/^(未核准|否|N|No)$/i.test(accTxt)?false:null;
          if(acc!==null&&pushDiff("risk",id,curR.title||id,"accepted",!!curR.accepted,acc,v=>v?"已核准":"未核准"))rowChanged=true;
        }
        if(!rowChanged)unchanged++;
      }
      if(hit)usedSheets.push(sheet);
      continue;
    }
    // 4. 條款 4–10
    const hc=findHeader(data,IMPORT_COLS.clause.code);
    const mc=hc>=0?mapColumns(data[hc],IMPORT_COLS.clause):null;
    if(mc&&["status","evidence","owner"].some(k=>k in mc)){
      let hit=false;
      for(const row of data.slice(hc+1)){
        const code=cellText(row&&row[mc.code]);const c=CLAUSE_MAP[code];if(!c)continue;
        hit=true;matchedRows++;
        const curV=cls(code);
        const g=k=>k in mc?cellText(row[mc[k]]):"";
        let rowChanged=false;
        const st=statusVal(g("status"));
        if(st!==null&&pushDiff("clause",code,c.name,"status",curV.status||0,st,v=>STATUS[v]?STATUS[v].label:String(v)))rowChanged=true;
        for(const f of ["evidence","owner"]){
          const v=g(f);if(v&&pushDiff("clause",code,c.name,f,curV[f]||"",v))rowChanged=true;
        }
        if(!rowChanged)unchanged++;
      }
      if(hit)usedSheets.push(sheet);
    }
  }
  if(!usedSheets.length&&!skipped.length){
    throw new Error(`找不到可局部匯回的工作表（需要有「控制措施編號」「條款」「風險編號」或改善「編號」欄${seen.length?`；已檢查：${seen.slice(0,6).join("、")}`:""}）`);
  }
  return {changes,skipped,sheets:usedSheets,matchedRows,unchanged};
}

/* 將已勾選的局部變更套用到專案 p，並回傳可復原的紀錄 undo（交給 undoToast 使用） */
function applyPartialMerge(p,changes,selectedIds,now){
  const sel=selectedIds?new Set(selectedIds):null;
  const list=(changes||[]).filter(ch=>!sel||sel.has(ch.id));
  const undo=[],ts=(now?+now:Date.now());
  if(!p.controls)p.controls={};
  if(!p.clauses)p.clauses={};
  if(!Array.isArray(p.log))p.log=[];
  const rMap=Object.fromEntries((p.risks||[]).map(r=>[r.id,r]));
  const aMap=Object.fromEntries((p.actions||[]).map(a=>[a.id,a]));
  for(const ch of list){
    if(ch.kind==="ctl"){
      const v=p.controls[ch.code]||(p.controls[ch.code]={app:"",status:0,owner:"",evidence:"",reason:""});
      undo.push({kind:"ctl",code:ch.code,field:ch.field,val:v[ch.field]});
      v[ch.field]=ch.toVal;
      p.log.push({t:ts,c:ch.code,f:ch.field,from:ch.fromVal,to:ch.toVal});
    }else if(ch.kind==="clause"){
      const v=p.clauses[ch.code]||(p.clauses[ch.code]={status:0,owner:"",evidence:""});
      undo.push({kind:"clause",code:ch.code,field:ch.field,val:v[ch.field]});
      v[ch.field]=ch.toVal;
      p.log.push({t:ts,c:ch.code,f:ch.field,from:ch.fromVal,to:ch.toVal});
    }else if(ch.kind==="risk"){
      const r=rMap[ch.code];if(!r)continue;
      undo.push({kind:"risk",code:ch.code,field:ch.field,val:r[ch.field]});
      r[ch.field]=ch.toVal;
    }else if(ch.kind==="action"){
      const a=aMap[ch.code];if(!a)continue;
      undo.push({kind:"action",code:ch.code,field:ch.field,val:a[ch.field]});
      a[ch.field]=ch.toVal;
    }
  }
  if(p.log.length>500)p.log=p.log.slice(-500);
  return {count:undo.length,undo};
}

