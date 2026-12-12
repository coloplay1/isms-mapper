/* ISMS 條款對照台：27 家虛構範例公司定義與建置
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

const SAMPLE_DEFS=[
  {id:"sample:intro",ind:"health",stageId:"intro",stage:"導入初期",name:"綠葉聯合診所",industry:"health",features:["pii","health","vendor","onprem"],desc:"剛決定導入 ISMS，正在訂定範圍與政策。大部分控制措施還沒判定適用性，負責人也還沒分派。",
   seed:3,undec:.6,cum:[.72,.95,1,1],owners:["資訊組 黃組長","行政組 吳專員","行政組 吳專員","資訊組 黃組長"],ownerFrom:1,
   na:["A.8.25","A.8.26","A.8.27","A.8.28","A.8.29","A.8.30","A.8.4","A.8.31","A.8.33"],naReason:"診所未自行開發系統，皆採購套裝軟體",
   cl:i=>i<4?1:i===5?2:0,scope:"診所門診與病歷資訊系統",
   risks:[[29,"病歷系統","C",-1,4,5,"",0,0,false,""],[6,"病歷資料庫","A",0,0,0,"",0,0,false,""]]},
  {id:"sample:build",ind:"general",stageId:"build",stage:"建置中",name:"示範科技",industry:"general",features:["cloud","remote","vendor","onprem"],desc:"適用性聲明大致完成，各部門正在落實控制措施，邊做邊整理紀錄與證據。",
   seed:7,undec:.08,cum:[.18,.4,.73,1],owners:["資訊部 王經理","人資部 林專員","總務部 陳課長","研發部 張主任"],ownerFrom:0,
   na:["A.8.30","A.8.4","A.7.12","A.8.28"],naReason:"範圍內無自行開發系統",
   cl:i=>i<12?3:i<20?2:i<23?1:0,scope:"台北總部資訊機房與核心營運系統",
   // [案例編號, 資產, CIA, 擁有者, 可能性, 衝擊, 處理, 殘餘可能性, 殘餘衝擊, 已核准, 處理計畫]
   risks:[[0,"CRM 與 AD 帳號","C",1,4,3,"mitigate",2,3,false,"人資離職單串接資訊部，最後工作日停用帳號"],
     [10,"檔案伺服器與 ERP","IA",0,3,5,"mitigate",2,4,true,"導入離線備份與 EDR，每季還原演練"],
     [23,"ERP 系統","CIA",0,3,4,"mitigate",0,0,false,"廠商遠端連線改經跳板機並全程錄影"],
     [14,"業務筆電","C",0,3,3,"mitigate",1,3,true,"全面啟用 BitLocker 與遠端抹除"],
     [24,"Microsoft 365","CIA",0,2,4,"mitigate",2,2,true,"啟用條件式存取與稽核紀錄"],
     [19,"台北機房","A",2,2,2,"accept",0,0,false,""]]},
  {id:"sample:audit",ind:"mfg",stageId:"audit",stage:"驗證稽核前",name:"北辰精密製造",industry:"mfg",features:["ot","onprem","vendor","remote"],desc:"內部稽核與管理審查已完成，正在補齊最後幾項證據，準備迎接第三方驗證稽核。",
   seed:11,undec:0,cum:[0,.04,.3,1],owners:["資訊處 周處長","人資處 許經理","廠務課 蔡課長","研發處 鄭經理","稽核室 何稽核"],ownerFrom:0,
   na:["A.8.30","A.7.12","A.8.11"],naReason:"經風險評鑑判定不適用",
   cl:i=>i===24?2:3,scope:"台中廠區生產管理系統與總部 IT",criteria:"three",
   doc:{no:"NC-ISMS-D-01",ver:"2.0",date:"2026/10/01",author:"資訊處 周處長",reviewer:"稽核室 何稽核",approver:"總經理 林董",approvedAt:"2026/10/05",status:"已核准"},
   risks:[[10,"生產管理系統與檔案伺服器","IA",0,3,5,"mitigate",1,4,true,"OT 與 IT 網段隔離、離線備份、EDR"],
     [23,"產線設備與 MES","CIA",2,4,4,"mitigate",2,3,true,"設備商遠端維護改用一次性帳號並錄影"],
     [11,"全體員工信箱","CI",1,4,3,"mitigate",2,3,true,"每季社交工程演練與郵件過濾"],
     [0,"AD 與 ERP 帳號","C",1,3,3,"mitigate",1,3,true,"離職流程表單化，每月帳號清查"],
     [33,"廠區防火牆","IA",0,2,4,"mitigate",1,4,true,"規則變更須申請與覆核"],
     [19,"台中廠機房","A",2,2,5,"mitigate",1,5,true,"UPS 擴充與發電機每月測試"],
     [27,"研發測試環境","C",3,3,4,"mitigate",1,4,true,"測試資料去識別化"],
     [16,"報廢設備","C",2,2,2,"accept",0,0,true,""]]}
];
/* ---------- 依產業產生其餘範例：每個產業三家虛構公司，對應三個導入階段 ---------- */
const SAMPLE_STAGES={
  intro:{stage:"導入初期",seed:3,undec:.6,cum:[.72,.95,1,1],ownerFrom:1,cl:i=>i<4?1:i===5?2:0,criteria:"four",
    desc:"剛決定導入 ISMS，正在訂定範圍與政策。大部分控制措施還沒判定適用性，風險評鑑剛開始。",
    risks:[[4,5,"",0,0,false,-1],[0,0,"",0,0,false,0]]},
  build:{stage:"建置中",seed:7,undec:.08,cum:[.18,.4,.73,1],ownerFrom:0,cl:i=>i<12?3:i<20?2:i<23?1:0,criteria:"four",
    desc:"適用性聲明大致完成，各部門正在落實控制措施，風險處理計畫還有幾項待完成。",
    risks:[[4,3,"mitigate",2,3,false],[3,5,"mitigate",2,4,true],[3,4,"mitigate",0,0,false],[3,3,"mitigate",1,3,true],[2,4,"mitigate",2,2,true],[2,2,"accept",0,0,false]]},
  audit:{stage:"驗證稽核前",seed:11,undec:0,cum:[0,.04,.3,1],ownerFrom:0,cl:i=>i===24?2:3,criteria:"three",
    desc:"內部稽核與管理審查已完成，風險都已處理並經擁有者核准，正在準備第三方驗證稽核。",
    risks:[[3,5,"mitigate",1,4,true],[4,4,"mitigate",2,3,true],[4,3,"mitigate",2,3,true],[3,3,"mitigate",1,3,true],[2,4,"mitigate",1,4,true],[2,5,"mitigate",1,5,true],[3,4,"mitigate",1,4,true],[2,2,"accept",0,0,true]]}
};
/* 公司名稱皆為虛構；[導入初期, 建置中, 驗證稽核前]，已有的三家沿用原本的範例 */
const SAMPLE_COMPANIES={
  general:{cos:["晨光商務顧問",null,"遠揚國際貿易"],scope:"總部辦公室與資訊系統",depts:["資訊組","人資部","總務部","業務部","稽核室"]},
  ecom:{cos:["好物選物網","樂購生活電商","星禾購物"],scope:"電商平台、會員資料與訂單作業",depts:["技術部","人資部","營運部","產品開發部","稽核室"]},
  saas:{cos:["雲橋軟體","青嵐雲端服務","數衡科技"],scope:"雲端服務平台與研發環境",depts:["維運部","人資部","行政部","研發部","資安室"]},
  finance:{cos:["長青保險經紀","晴川投資顧問","穩泰融資租賃"],scope:"總公司資訊系統與客戶資料作業",depts:["資訊處","人資處","總務處","業務處","稽核處"]},
  health:{cos:[null,"康寧復健科診所","和光醫院"],scope:"門診、病歷與醫療資訊系統",depts:["資訊室","人事室","總務室","醫務室","品管室"]},
  mfg:{cos:["宏鈞精密模具","鋒群電子",null],scope:"廠區生產管理系統與總部 IT",depts:["資訊課","人資課","廠務課","研發部","稽核室"]},
  gov:{cos:["青松資訊服務","市立示範圖書館","濱海水務"],scope:"受委託維運之資訊系統與機房",depts:["資訊科","人事室","秘書室","系統開發科","政風室"]},
  edu:{cos:["晨曦補習班","啟明實驗高中","示範大學推廣教育部"],scope:"學員資料、線上課程與行政系統",depts:["資訊組","人事室","總務處","教務處","稽核室"]},
  lab:{cos:["澄川環境檢驗","青嶺環境分析","瑞昇檢測科技"],scope:"檢驗室、檢測數據與報告作業系統",depts:["資訊組","人事組","總務組","檢驗部","品保室"]}
};
const SAMPLE_NAMES=["王","林","陳","張","黃"],SAMPLE_TITLES=["主任","專員","組長","經理","稽核"];
/* 依業務特性挑選風險情境：[案例標題, 資產, CIA] */
const SAMPLE_RISK_POOLS={
  pii:[["客戶個資外洩","客戶／會員個資","C"],["郵件誤寄給錯誤的收件人","客戶資料郵件","C"]],
  payment:[["網站被入侵或首頁遭置換","官網與交易系統","CIA"],["網站遭 DDoS 阻斷服務攻擊","線上交易服務","A"]],
  dev:[["程式上線與系統變更","正式系統","IA"],["API 金鑰或密碼被上傳到 GitHub","雲端服務金鑰","C"]],
  cloud:[["導入雲端服務","雲端服務","CIA"],["雲端分享連結設為「任何人可檢視」","雲端文件","C"]],
  remote:[["在家遠距工作","遠端存取環境","C"],["遠端桌面直接開放到網際網路","對外伺服器","CIA"]],
  vendor:[["委外廠商遠端維護系統","委外維護的系統","CIA"],["定期評估供應商資安","主要供應商","CIA"]],
  ci:[["發生資安事件要通報","資安事件通報作業","I"],["法規遵循（資通安全管理法、個資法）","法規遵循","I"]],
  listed:[["發生資安事件要通報","重大資安事件與重大訊息","I"],["員工點擊釣魚郵件","全體員工信箱","CI"]],
  health:[["客戶個資外洩","病歷與病患資料","C"]],
  finance:[["假冒主管或廠商要求變更匯款帳戶","付款作業","I"],["帳號遭暴力破解攻擊","客戶線上帳戶","C"]],
  lab:[["檢測數據遭誤改或刪除","LIMS 與檢測原始數據","I"],["儀器電腦作業系統過舊無法更新","分析儀器電腦","IA"],["檢測報告寄錯客戶","檢測報告","C"],["現場採樣紀錄遺失或補登","現場採樣紀錄","IA"]],
  ot:[["駭客入侵內網並橫向移動","產線與 OT 網路","IA"],["設備送修或廠商到場維修","產線設備","C"]],
  onprem:[["機房漏水或火災","機房","A"],["極端氣候（颱風、豪雨、高溫）影響營運","辦公室與機房","A"],["系統容量不足或硬碟空間爆滿","伺服器儲存空間","A"]],
  base:[["員工離職，帳號未即時停用","各系統帳號","C"],["電腦遭勒索軟體加密","檔案伺服器與核心系統","IA"],["員工點擊釣魚郵件","全體員工信箱","CI"],
    ["筆電遺失或遭竊","行動筆電","C"],["備份還原測試","核心資料備份","A"],["機房停電、UPS 與空調","機房與網路設備","A"]]
};
function genSampleDef(ind,stageId,name){
  const st=SAMPLE_STAGES[stageId],co=SAMPLE_COMPANIES[ind],feats=INDUSTRY_MAP[ind].features;
  const owners=co.depts.map((d,k)=>`${d} ${SAMPLE_NAMES[k]}${SAMPLE_TITLES[k]}`);
  const na=feats.includes("dev")?[]:[...DEV_ONLY,...(feats.includes("vendor")?[]:["A.8.30"])];
  if(!feats.includes("onprem")&&!feats.includes("ot"))na.push("A.7.12");
  const pool=[],seen=new Set();
  [...feats.flatMap(f=>SAMPLE_RISK_POOLS[f]||[]),...SAMPLE_RISK_POOLS.base].forEach(x=>{if(!seen.has(x[0])&&CASES.some(c=>c.t===x[0])){seen.add(x[0]);pool.push(x)}});
  const risks=st.risks.map((r,k)=>{const [title,asset,cia]=pool[k%pool.length];const [l,i,treat,rl,ri,acc,ow]=r;
    return [CASES.findIndex(c=>c.t===title),asset,cia,ow===undefined?k%owners.length:ow,l,i,treat,rl,ri,acc,treat==="mitigate"?"依選定的控制措施落實，並於下次風險評鑑確認成效":""]});
  return {id:`sample:${ind}:${stageId}`,ind,stageId,stage:st.stage,name,industry:ind,features:[...feats],desc:st.desc,seed:st.seed+name.length,undec:st.undec,cum:st.cum,
    owners,ownerFrom:st.ownerFrom,na,naReason:feats.includes("dev")?"經風險評鑑判定不適用":"範圍內沒有自行開發系統",cl:st.cl,scope:co.scope,criteria:st.criteria,risks,
    doc:stageId==="audit"?{no:"ISMS-D-01",ver:"1.0",date:"2026/10/01",author:owners[0],reviewer:owners[4],approver:"總經理",approvedAt:"2026/10/05",status:"已核准"}:undefined};
}
Object.entries(SAMPLE_COMPANIES).forEach(([ind,co])=>["intro","build","audit"].forEach((sid,k)=>{if(co.cos[k])SAMPLE_DEFS.push(genSampleDef(ind,sid,co.cos[k]))}));
const SAMPLE_INDS=Object.keys(SAMPLE_COMPANIES);
const STAGE_ORDER={intro:0,build:1,audit:2};
const samplesOf=ind=>SAMPLE_DEFS.filter(d=>d.ind===ind).sort((a,b)=>STAGE_ORDER[a.stageId]-STAGE_ORDER[b.stageId]);
let sampleInd="general";
const SAMPLES={};
function buildSample(d){
  const p={id:d.id,sample:true,stage:d.stage,name:`範例｜${d.stage}：${d.name}`,org:d.name,scope:d.scope,industry:d.industry,features:[...d.features],created:0,updated:0,controls:{},clauses:{}};
  let seed=d.seed; const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280};
  const na=new Set(d.na);
  ANNEX.forEach(c=>{
    if(na.has(c.code)){p.controls[c.code]={app:"N",status:0,owner:"",evidence:"",reason:d.naReason};return}
    if(rnd()<d.undec){p.controls[c.code]={app:"",status:0,owner:"",evidence:"",reason:""};return}
    const r=rnd(); const st=d.cum.findIndex(x=>r<x);
    const ow=d.owners[sampleOwnerIdx(c.code,d.owners)];
    p.controls[c.code]={app:"Y",status:st<0?3:st,owner:st>=d.ownerFrom?ow:"",evidence:st>=2?c.ev.split("、")[0]:"",reason:REASONS_IN[0]};
  });
  CLAUSES.forEach((c,i)=>{const st=d.cl(i);p.clauses[c.code]={status:st,owner:st?"資安小組":"",evidence:st>=2?c.ev:""}});
  // 範例的跨單位控制措施：主責之外填上協辦單位（0 資訊、1 人資、2 總務／行政、4 稽核／資安室）
  {const CO={"A.5.18":[1],"A.5.15":[1],"A.5.16":[1],"A.5.11":[0,2],"A.6.5":[0,2],"A.6.1":[0],"A.6.3":[0],"A.6.4":[4],"A.6.6":[3],
      "A.5.24":[4],"A.5.25":[4],"A.5.26":[4],"A.5.27":[4],"A.5.12":[4],"A.5.14":[3],"A.5.34":[1],"A.5.37":[0,4],
      "A.7.2":[0],"A.7.7":[1],"A.7.9":[0],"A.7.10":[2],"A.7.14":[0],"A.8.10":[2],"A.5.29":[0],"A.5.30":[2],"A.5.19":[0],"A.5.20":[3],"A.8.1":[2],
      ...((d.features||[]).includes("lab")?{"A.8.15":[4],"A.5.33":[3,4],"A.8.3":[3],"A.8.19":[3]}:{})};
    Object.entries(CO).forEach(([code,idx])=>{const v=p.controls[code];if(!v||v.app!=="Y"||!v.owner)return;const co=normCo(idx.map(i=>d.owners[i]).filter(Boolean),v.owner);if(co)v.co=co})}
  // 範例的已驗證項目由稽核或資安單位確認，避免負責人自己確認
  {const aud=d.owners[4]||d.owners[2]||d.owners[0]||"稽核室";
    [...Object.values(p.controls),...Object.values(p.clauses)].forEach(v=>{if(v.status===3){v.verifier=v.owner===aud?(d.owners[0]||"資安小組"):aud;v.verifiedAt="2026-09-15"}})}
  p.criteria=presetCriteria(d.criteria||"four");p.criteriaOk=true;p.identOk=true;p.identBy=d.owners[4]||d.owners[0]||"資安小組";p.identAt="2026-08-01";p.doc=sanitizeDoc(d.doc);
  p.risks=(d.risks||[]).map(([ci,asset,cia,ow,l,i,treat,rl,ri,accepted,plan],k)=>{const c=CASES[ci];
    return {...blankRisk("R-"+String(k+1).padStart(3,"0")),title:c.t,threat:c.s,asset,cia,owner:ow>=0?d.owners[ow]:"",l,i,treat,rl,ri,accepted,plan,
      controls:treat==="mitigate"?c.r.filter(x=>ANNEX_MAP[x]&&!na.has(x)):[]}});
  // 範例的處理計畫期限與狀態：建置中多在進行，驗證稽核前大多完成、留一項逾期示範到期提醒；導入初期尚未排期限
  {const sid=d.stageId||(d.stage==="建置中"?"build":d.stage==="驗證稽核前"?"audit":"intro");
    const demo={build:[["2026-09-30","處理中"],["2026-11-15","處理中"],["2026-12","規劃中"],["2027-03","規劃中"],["2027-06","規劃中"]],
      audit:[["2026-06-30","已完成"],["2026-08-31","已完成"],["2026-10-15","處理中"],["2026-12","處理中"],["2027-03","規劃中"]]}[sid];
    if(demo){let j=0;p.risks.forEach(r=>{if(r.treat&&r.treat!=="accept"){const [due,st]=demo[Math.min(j++,demo.length-1)];r.due=due;r.status=st}})}}
  // 納入理由：被風險引用的寫「依風險評鑑結果」，其餘輪流使用其他理由
  const byC=risksByControl(p);let k=0;
  ANNEX.forEach(c=>{const v=p.controls[c.code];if(v.app==="Y")v.reason=byC[c.code]?RISK_REASON:REASONS_IN[1+(k++%(REASONS_IN.length-1))]});
  p.actions=sampleActions(d);
  if(p.stage!=="導入初期")p.scale={l:[...SCALE_REF.l],i:SCALE_REF.i.map(t=>t.replace("【金額】","10 萬元"))};
  return p;
}
/* 範例的改善事項：建置中有 2 項，驗證稽核前做過內部稽核與管理審查，有 5 項 */
/* 範例的負責人依控制措施性質分給不同部門：0 資訊、1 人資、2 總務／行政、3 研發／業務、4 稽核／資安室
   治理與法遵（含職責區隔 A.5.3）不由資訊單位自己負責，避免球員兼裁判 */
const OWNER_GROUPS=[
  [4,["A.5.1","A.5.2","A.5.3","A.5.4","A.5.5","A.5.6","A.5.8","A.5.31","A.5.32","A.5.34","A.5.35","A.5.36"]],
  [1,["A.5.10","A.5.11"]],
  [2,["A.5.9","A.5.12","A.5.13","A.5.19","A.5.20","A.5.21","A.5.22","A.5.29","A.5.30","A.5.33","A.5.37"]],
  [3,["A.8.25","A.8.26","A.8.27","A.8.28","A.8.29","A.8.30","A.8.31","A.8.32","A.8.33","A.8.4"]]
];
function sampleOwnerIdx(code,owners){
  const th=code.split(".")[1];let k=th==="6"?1:th==="7"?2:0;
  for(const [idx,codes] of OWNER_GROUPS)if(codes.includes(code)){k=idx;break}
  if(!owners[k])k=k===4&&owners[2]?2:k===3&&owners[2]?2:0;
  return k;
}
function sampleActions(d){
  const o=k=>d.owners[k]||d.owners[0]||"",sid=d.stageId||(d.stage==="建置中"?"build":d.stage==="驗證稽核前"?"audit":"intro");
  const A=(n,x)=>({...blankAction("I-"+String(n).padStart(3,"0")),...x});
  if(sid==="build")return [
    A(1,{type:"ofi",source:"資安小組會議",raised:"2026-05-12",title:"備份還原沒有定期測試",action:"每季挑一套系統做還原演練並留紀錄",refs:["A.8.13"],owner:o(0),due:"2026-09-30",status:"處理中"}),
    A(2,{type:"inc",source:"資安事件 2026-04",raised:"2026-04-20",title:"同仁點擊釣魚郵件連結並輸入帳密",correction:"立即重設密碼並檢查登入紀錄",cause:"未啟用多因子驗證，教育訓練未涵蓋釣魚辨識",action:"全員啟用多因子驗證，加入釣魚演練",refs:["A.5.24","A.6.3","A.8.5"],owner:o(0),due:"2026-07-31",status:"已完成",doneAt:"2026-07-15"})];
  if(sid==="audit")return [
    A(1,{type:"nc",source:"2026 內部稽核",raised:"2026-08-18",title:"抽查 5 名離職人員，2 名的 VPN 帳號未於 3 日內停用",correction:"當日停用 2 個帳號並檢查登入紀錄",cause:"離職通知只送人資與主管，沒有通知資訊部",action:"離職單加入資訊部簽核，每月比對人事名單與帳號清單",refs:["A.5.18","A.6.5"],owner:o(0),due:"2026-09-30",status:"已確認有效",doneAt:"2026-09-10",verify:"10 月抽查 6 名離職人員，帳號皆於當日停用"}),
    A(2,{type:"nc",source:"2026 內部稽核",raised:"2026-08-18",title:"委外廠商遠端維護沒有存取紀錄",correction:"暫停該廠商遠端帳號，改為申請制",cause:"合約未要求紀錄，系統未開啟稽核日誌",action:"開啟遠端連線紀錄並每月檢視，合約增訂資安條款",refs:["A.5.20","A.8.15"],owner:o(0),due:"2026-10-15",status:"已完成",doneAt:"2026-10-08"}),
    A(3,{type:"obs",source:"2026 內部稽核",raised:"2026-08-19",title:"資產清冊部分設備缺少擁有者",action:"補齊擁有者並於季度盤點時更新",refs:["A.5.9"],owner:o(2),due:"2026-11-30",status:"處理中"}),
    A(4,{type:"mr",source:"2026 第 1 次管理審查",raised:"2026-09-05",title:"社交工程演練由每年一次改為每季一次",action:"排定季度演練並將結果列入下次管理審查",refs:["A.6.3","9.3"],owner:o(1),due:"2026-12-31",status:"處理中"}),
    A(5,{type:"mr",source:"2026 第 1 次管理審查",raised:"2026-09-05",title:"編列預算更換已停止支援的作業系統",action:"盤點 EOS 設備並提出汰換計畫",refs:["A.8.8"],owner:o(0),due:"2026-08-31",status:"待處理"})];
  return [];
}
function resetSample(id){const d=SAMPLE_DEFS.find(x=>x.id===id);if(d)SAMPLES[id]=buildSample(d)}
SAMPLE_DEFS.forEach(d=>resetSample(d.id));
const isSample=id=>typeof id==="string"&&id.startsWith("sample:");
