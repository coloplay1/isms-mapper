/* ISMS 條款對照台：稽核準備、送審確認單、反向查詢與模擬抽查
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

/* ================= 稽核準備 =================
   把同一份資料換成驗證稽核兩個階段的角度。總覽只放一行摘要，完整內容在「稽核準備」分頁。 */
const AUD_GRADE={nc:"可能不符合",obs:"可能列為觀察",ok:"資料齊全",na:"尚無資料"};
function auditSum(s){const n=g=>s.items.filter(x=>x.grade===g).length,nc=n("nc"),ob=n("obs"),na=n("na");
  return nc||ob||na?(nc?`<span class="ag nc">不符合 ${nc}</span>`:"")+(ob?`<span class="ag obs">觀察 ${ob}</span>`:"")+(na?`<span class="ag nd">尚無資料 ${na}</span>`:""):`<span class="ag ok">資料齊全</span>`}
/* 總覽最上方的四張數字卡：做到哪、還沒決定、逾期、稽核會被抓的；點卡片直接前往對應的清單 */
function kpiCards(p,c,pct){
  const now=Date.now(),risks=p.risks||[];
  const due=risks.map(r=>planDue(r,now)).filter(Boolean),late=due.filter(d=>d.state==="late").length,soon=due.filter(d=>d.state==="soon").length;
  const items=auditReadiness(p,now).flatMap(x=>x.items),nc=items.filter(x=>x.grade==="nc").length,obs=items.filter(x=>x.grade==="obs").length;
  const clPct=Math.round(CLAUSES.filter(x=>cls(x.code).status>=2).length/CLAUSES.length*100);
  const done=ANNEX.filter(x=>{const v=ctl(x.code);return v.app==="Y"&&v.status>=2}).length;
  const card=(cls2,attrs,k,v,s)=>`<button class="kpi ${cls2}" ${attrs}><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></button>`;
  return `<div class="kpis" aria-label="重點數字">
    ${card("hero",c.app?`data-goto="annex" data-gofilter="notimpl" data-tip="列出適用但還沒實施的控制措施"`:`data-goto="annex" data-gofilter="undec"`,"適用項目已實施",c.app?`${pct}<small>%</small>`:"—",c.app?`${done}／${c.app} 項・條款 4–10 ${clPct}%`:"判定適用性後開始計算")}
    ${card(c.undec?"":"good",`data-goto="annex" data-gofilter="undec" data-tip="列出還沒判定適用性的控制措施"`,"未決定適用性",c.undec,c.undec?`共 93 項，已判定 ${93-c.undec} 項`:"93 項都已判定")}
    ${card(late?"bad":risks.length?"good":"",`data-goto="risks" ${late||soon?`data-riskf="${late?"late":"soon"}"`:""} data-tip="風險處理計畫的期限"`,"逾期處理計畫",risks.length?late:"—",risks.length?(soon?`30 天內到期 ${soon} 項`:late?"請更新進度或期限":"沒有逾期"):"還沒有風險")}
    ${card(c.app&&nc?"bad":c.app?"good":"",`data-goto="audit" data-tip="用稽核員的角度檢查"`,"稽核準備",c.app?nc:"—",c.app?(nc?`可能不符合${obs?`・另有觀察 ${obs} 項`:""}`:obs?`可能列為觀察 ${obs} 項`:"沒有明顯缺口"):"判定適用性後檢查")}
  </div>`;
}
function auditBar(p){
  const st=auditReadiness(p);
  return `<div class="panel audbar"><b>稽核準備</b><span class="audsum">${st.map(s=>`<span class="audst">${esc(s.name.split("：")[0])}${auditSum(s)}</span>`).join("")}</span>
    <button class="btn" data-goto="audit">查看稽核準備 →</button></div>`;
}
function renderAudit(){
  const p=cur(),st=auditReadiness(p);
  const card=x=>{const g=x.grade;return `<li class="${g}">
      <div class="audh"><span class="ag ${g}">${g==="ok"?"✓ ":""}${AUD_GRADE[g]}</span><b>${esc(x.title)}</b><span class="mono rcl">${esc(x.clause)}</span></div>
      ${g==="ok"?"":`<div class="audask">稽核員會問：${esc(x.ask)}</div>`}
      ${x.detail.length&&g!=="ok"?`<ul class="auddet">${x.detail.map(d=>`<li>${esc(d)}</li>`).join("")}</ul>`:""}
      <div class="audrule"><b>資料齊全的條件</b>${esc(x.rule)}</div>
      ${x.go?`<div class="audgo">${stepBtn(x.go,false)}</div>`:""}</li>`};
  const spotN0=activeSpot(p)?spotStats(activeSpot(p)).pending:0;
  $("#view-audit").innerHTML=`<h2>稽核準備</h2>
  <div class="seg audseg" role="tablist" aria-label="稽核準備">${[["ready","準備度"],["trace","反向查詢"],["spot","模擬抽查"+(spotN0?`（進行中 ${spotN0}）`:"")]].map(([k,t])=>`<button role="tab" data-audv="${k}" aria-pressed="${auditView===k}">${t}</button>`).join("")}</div>
  ${auditView==="trace"?reverseHTML(p):auditView==="spot"?spotHTML(p):`<p class="lede" style="margin-top:14px">用驗證稽核的角度看同一份資料：第一階段看 ISMS 有沒有建立，第二階段抽樣看有沒有確實執行。標示為依常見稽核做法的參考判斷，實際結果依稽核員與驗證機構而定。</p>
  <div class="audsign"><span><b>送審確認單</b>把下面的判斷結果整理成一頁，加上工具看不到的確認事項與簽名欄，列印後由資安窗口與管理代表簽名留存。</span><button class="btn" id="audPrint">列印送審確認單</button></div>
  <p class="audwarn">「資料齊全」只代表工具裡填的資料沒有缺口。工具看不到證據檔案本身，稽核前請抽查證據位置的檔案確實存在、而且是最新的。</p>
  <div class="audgrid">${st.map(s=>{const shown=s.items.filter(x=>x.grade!=="na"),nd=s.items.filter(x=>x.grade==="na");
    return `<section class="audcol"><div class="audch"><h3>${esc(s.name)}</h3><span class="audsum">${auditSum(s)}</span></div><p class="note" style="margin:0 0 10px">${esc(s.desc)}</p>
      <ul class="audlist">${shown.map(card).join("")}</ul>
      ${nd.length?`<div class="audnd"><b>尚無資料（${nd.length}）</b><span class="note">這些項目要先有資料才查得到</span><ul>${nd.map(x=>`<li><b>${esc(x.title)}</b>：${esc(x.detail[0]||"")}</li>`).join("")}</ul></div>`:""}
    </section>`}).join("")}</div>
`}`;
  if(auditView==="trace"){const i=$("#rvQ");if(i&&rvFocus){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}
  const pb=$("#audPrint");if(pb)pb.addEventListener("click",printSignoff);
}
/* ---------- 送審確認單（列印） ---------- */
function appVersion(){const m=(document.querySelector('script[src*="js/app.js"]')||{}).src?.match(/[?&]v=([\d.]+)/);return m?m[1]:""}
function signoffHTML(p,now){
  const sh=signoffSheet(p,now),d=new Date(now||Date.now()),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const mark={ok:"✓ 資料齊全",obs:"△ 可能列為觀察",nc:"✕ 可能不符合",na:"－ 尚無資料"};
  const row=r=>`<tr class="g-${r.grade}"><td>${esc(r.title)}</td><td class="cl">${esc(r.clause)}</td><td class="g">${mark[r.grade]}</td><td>${r.grade==="ok"?"":esc(r.detail.join("；"))}</td></tr>`;
  const stage=(id,name)=>`<tr class="st"><th colspan="4">${esc(name)}</th></tr>${sh.rows.filter(r=>r.stage===id).map(row).join("")}`;
  const names=[...new Set(sh.rows.map(r=>r.stage))].map(id=>[id,sh.rows.find(r=>r.stage===id).stageName]);
  const c=sh.count,sp=sh.spot;
  return `<article class="signoff">
    <header><h1>ISMS 驗證稽核送審確認單</h1>
      <table class="meta"><tr><th>組織</th><td>${esc(p.org||"")}</td><th>產生日期</th><td>${ds}</td></tr>
      <tr><th>專案</th><td>${esc(p.name||"")}</td><th>工具版本</th><td>ISMS 條款對照台 ${esc(appVersion())}</td></tr>
      <tr><th>驗證範圍</th><td colspan="3">${esc(p.scope||"（未填寫）")}</td></tr></table></header>
    <h2>一、系統判斷（依工具內資料自動產生）</h2>
    <p class="sum">資料齊全 ${c.ok} 項・可能列為觀察 ${c.obs} 項・可能不符合 ${c.nc} 項・尚無資料 ${c.na} 項</p>${c.nc?`<p class="warnl">建議先處理「可能不符合」的 ${c.nc} 項再送審。</p>`:""}
    <table class="res"><thead><tr><th style="width:25%">項目</th><th style="width:15%">條款</th><th style="width:17%">判斷</th><th>待處理</th></tr></thead>
      <tbody>${names.map(([id,n])=>stage(id,n)).join("")}</tbody></table>
    <p class="fine">模擬抽查：${sp?`最近一次 ${esc(sp.id)}（${esc(sp.date)}）抽查 ${sp.total} 項，確認 ${sp.ok} 項、找不到 ${sp.fail} 項${sp.pending?`、尚未查 ${sp.pending} 項`:""}`:"尚未進行"}</p>
    <h2>二、人工確認（工具無法判斷，請確認後勾選）</h2>
    <table class="man">${sh.manual.map(m=>`<tr><td class="box">☐</td><td>${esc(m.text)}</td><td class="cl">${esc(m.clause)}</td></tr>`).join("")}</table>
    <section class="keep"><h2>三、簽核</h2>
    <table class="sign"><tr><th>確認人（資安窗口）</th><td></td><th>日期</th><td></td></tr><tr><th>核准（管理代表）</th><td></td><th>日期</th><td></td></tr></table>
    <p class="fine">「系統判斷」依常見稽核做法整理，僅代表工具內填寫的資料沒有缺口，不代表驗證結果；實際判定依稽核員與驗證機構而定。</p></section>
  </article>`;
}
function printSignoff(){
  const p=cur();if(!p)return;
  let host=$("#printHost");if(!host){host=document.createElement("div");host.id="printHost";document.body.appendChild(host)}
  host.innerHTML=signoffHTML(p);document.body.classList.add("printing");
  const done=()=>{document.body.classList.remove("printing");host.innerHTML="";window.removeEventListener("afterprint",done)};
  window.addEventListener("afterprint",done);
  try{window.print()}catch(e){done();toast("這個檢視無法列印，請在瀏覽器中開啟")}
}
/* ---------- 反向查詢 ---------- */
let auditView="ready",rvMode="person",rvQ="",rvFocus=false;
const RV_MODES=[["person","人員","例如：資訊處 周處長","訪談前先看這個人負責哪些事、哪些還沒完成"],["asset","資產或系統","例如：ERP、AD 帳號","看到一套系統，回查風險評鑑有沒有涵蓋它"],["evidence","文件或證據","例如：帳號清查紀錄、POL-04","拿到一份紀錄或文件，看它能證明哪些要求"],["event","事件或改善事項","例如：I-002、釣魚","發生過的事件，回查風險評鑑有沒有更新"]];
function reverseHTML(p){
  const m=RV_MODES.find(x=>x[0]===rvMode);
  return `<p class="lede" style="margin-top:14px">稽核員常從現場看到的東西往回追：一個人、一套系統、一份紀錄或一起事件，回頭查它對應到哪些要求、風險評鑑有沒有考慮到。最容易發現「文件寫一套、實際做一套」的落差。</p>
  <div class="panel rv"><div class="rvmodes">${RV_MODES.map(([k,t])=>`<button class="chip" data-rvmode="${k}" aria-pressed="${rvMode===k}">${t}</button>`).join("")}</div>
    <p class="note" style="margin:8px 0">${esc(m[3])}</p>
    <input id="rvQ" type="search" placeholder="${esc(m[2])}" value="${esc(rvQ)}" autocomplete="off" aria-label="${esc(m[1])}">
    <div id="rvRes">${reverseResHTML(p)}</div></div>`;
}
function reverseResHTML(p){
  const r=reverseLookup(p,rvMode,rvQ);
  const lk=x=>`<button class="tlink ${x.state||"na"}" ${x.kind==="risk"?`data-risk="${esc(x.id)}"`:x.kind==="act"?`data-act="${esc(x.id)}"`:`data-open="${esc(x.id)}"`}>${esc(x.label)}${x.note?`<span>${esc(x.note)}</span>`:""}</button>`;
  if(!rvQ.trim())return r.suggest.length?`<div class="rvsug"><span class="note">從專案資料挑一個開始：</span>${r.suggest.map(x=>`<button class="chip" data-rvq="${esc(x.q)}">${esc(x.label)}</button>`).join("")}</div>`:`<p class="note">專案裡還沒有可以查的資料。</p>`;
  return `${r.notes.map(n=>`<p class="rvnote">${esc(n)}</p>`).join("")}
    ${r.groups.map(g=>`<div class="rvgrp"><h4>${esc(g.title)}<span class="note">（${g.items.length}）</span></h4><div class="tlinks">${g.items.map(lk).join("")}</div></div>`).join("")}`;
}
document.addEventListener("click",e=>{
  if(tab!=="audit")return;
  const v=e.target.closest("[data-audv]");if(v){auditView=v.dataset.audv;rvFocus=false;renderAudit();return}
  const m=e.target.closest("[data-rvmode]");if(m){rvMode=m.dataset.rvmode;rvQ="";rvFocus=true;renderAudit();return}
  const q=e.target.closest("[data-rvq]");if(q){rvQ=q.dataset.rvq;rvFocus=false;renderAudit();return}
});
document.addEventListener("input",e=>{if(e.target.id!=="rvQ")return;rvQ=e.target.value;const r=$("#rvRes");if(r)r.innerHTML=reverseResHTML(cur())});
/* ---------- 模擬抽查 ---------- */
let spotN=5,spotRisk=true,spotOpenHist=null;
const SPOT_LABEL={ctl:{ok:"證據已確認",fail:"找不到或已過期",skip:"略過"},risk:{ok:"進度已確認",fail:"未如期執行",skip:"略過"}};
function activeSpot(p){const l=p.spots||[];const s=l[l.length-1];return s&&!s.done?s:null}
/* 抽查提問帶入這項控制措施的常見證據，負責人一看就知道要交什麼 */
function spotRequestText(x){const c=ANNEX_MAP[x.id],v=ctl(x.id);
  const co=coList(v);
  return `【ISMS 稽核前抽查】${v.owner?v.owner+" 您好，":""}請協助提供「${x.id} ${c.name}」最近一次執行的紀錄，例如${spotEvExample(c)}。目前登記的證據位置：${v.evidence||"（未填寫）"}。${co.length?`紀錄若在協辦單位（${co.join("、")}），也請協助轉請提供。`:""}謝謝！`}
function spotItemHTML(x,i){
  const p=cur(),done=!!x.result;
  let head,body;
  if(x.kind==="ctl"){const c=ANNEX_MAP[x.id],v=ctl(x.id);
    head=`<button class="ref" data-open="${x.id}"><span class="mono">${x.id}</span>${esc(c.name)}</button>`;
    body=`<div class="audask">稽核員會問：請出示最近一次執行的紀錄，例如${esc(spotEvExample(c))}。</div>
      <dl class="spotdl"><div><dt>你填的證據位置</dt><dd>${v.evidence?esc(v.evidence):`<span class="muted">（沒有填寫）</span>`}</dd></div>
      <div><dt>負責人</dt><dd>${v.owner?esc(v.owner):`<span class="muted">未指定</span>`}${coList(v).length?`<span class="saved">（協辦：${esc(coList(v).join("、"))}）</span>`:""}</dd></div>
      <div><dt>上次確認</dt><dd>${(x.result==="ok"?x.prev:v.checked)?esc(x.result==="ok"?x.prev:v.checked):`<span class="muted">從未</span>`}</dd></div></dl>`;
  }else{const r=riskById(x.id);
    head=r?`<button class="ref" data-risk="${x.id}"><span class="mono">${x.id}</span>${esc(r.title||"（未命名風險）")}</button>`:`<span class="mono">${x.id}</span>（風險已刪除）`;
    const d=r?planDue(r):null;
    body=`<div class="audask">稽核員會問：這個風險的處理計畫執行到哪裡？請出示進度或完成的紀錄。</div>
      ${r?`<dl class="spotdl"><div><dt>處理計畫</dt><dd>${r.plan?esc(r.plan):`<span class="muted">（沒有填寫）</span>`}</dd></div>
      <div><dt>預計完成</dt><dd>${r.due?esc(r.due):`<span class="muted">未設定</span>`}${dueTag(d)}</dd></div>
      <div><dt>處理狀態</dt><dd>${r.status?esc(r.status):`<span class="muted">未設定</span>`}</dd></div></dl>`:""}`;
  }
  const L=SPOT_LABEL[x.kind];
  return `<li class="spotitem ${x.result||"todo"}"><div class="spoth"><span class="spotn">${i+1}</span>${head}${(x.why||[]).map(w=>`<span class="spotwhy">${esc(w)}</span>`).join("")}</div>
    ${body}
    ${done?`<div class="spotres"><span class="ag ${x.result==="ok"?"ok":x.result==="fail"?"nc":"nd"}">${L[x.result]}</span>${x.act?`<button class="linkbtn" data-act="${x.act}">已建立改善事項 ${x.act} →</button>`:""}<button class="linkbtn" data-spotundo="${i}">改回未確認</button></div>`
      :`<div class="spotbtns"><button class="btn primary" data-spotres="${i}" data-r="ok">✓ ${L.ok}</button><button class="btn" data-spotres="${i}" data-r="fail">✕ ${L.fail}</button><button class="btn" data-spotres="${i}" data-r="skip">${L.skip}</button>${x.kind==="ctl"?`<button class="linkbtn" data-spotcopy="${i}" title="複製一段請負責人提供紀錄的文字">複製請求給負責人</button>`:""}</div>
      <p class="note" style="margin:6px 0 0">${x.kind==="ctl"?"打開證據位置，確認檔案存在、是最新的，而且真的能證明有在執行。":"對照實際進度與紀錄，確認是否照計畫執行。"}${x.kind==="ctl"?"「找不到或已過期」會自動建立一筆觀察事項。":"「未如期執行」會自動建立一筆觀察事項。"}</p>`}
  </li>`;
}
function spotHTML(p){
  const s=activeSpot(p),cand=spotCandidates(p),hist=(p.spots||[]).filter(x=>x.done).slice().reverse();
  const start=cand.ctls.length?`<div class="spotstart"><label>抽查 <select id="spotN">${[3,5,10].map(n=>`<option ${n===spotN?"selected":""}>${n}</option>`).join("")}</select> 項控制措施</label>
      ${cand.risks.length?`<label class="chk"><input type="checkbox" id="spotRisk" ${spotRisk?"checked":""}> 另外抽 ${spotN>=10?"2":"1"} 個高風險，追處理計畫</label>`:""}
      <button class="btn primary" id="spotGo">開始抽查</button><span class="note">可抽 ${cand.ctls.length} 項（已實施或已驗證的控制措施）</span></div>`
    :`<p class="note">還沒有標為「已實施」或「已驗證」的控制措施，落實後就可以抽查。</p>`;
  const st=s?spotStats(s):null;
  return `<section class="panel spot" id="spotPanel"><div class="secthead"><h3>模擬抽查</h3><span class="note">像稽核員一樣抽幾項，實際打開證據確認；結果會記錄下來，可匯出到 Excel 的「抽查紀錄」</span></div>
    ${s?`<div class="spotbar"><b>${esc(s.id)}　${esc(s.date)}</b><span class="note">已確認 ${st.ok}・找不到 ${st.fail}・略過 ${st.skip}・未完成 ${st.pending}</span><button class="btn" id="spotEnd" style="margin-left:auto">${st.pending?"結束抽查":"完成抽查"}</button></div>
      <ol class="spotlist">${s.items.map(spotItemHTML).join("")}</ol>`:start}
    ${hist.length?`<h4 style="margin:18px 0 6px">抽查紀錄</h4><ul class="spothist">${hist.map(h=>{const t=spotStats(h);return `<li><button class="spothh" data-spothist="${h.id}" aria-expanded="${spotOpenHist===h.id}"><b>${esc(h.id)}</b> ${esc(h.date)}　抽 ${t.total} 項：確認 ${t.ok}${t.fail?`・<span class="bad">找不到 ${t.fail}</span>`:""}${t.skip?`・略過 ${t.skip}`:""}${t.pending?`・未完成 ${t.pending}`:""}</button>
      ${spotOpenHist===h.id?`<ul class="spotdet">${h.items.map(x=>{const nm=x.kind==="ctl"?(ANNEX_MAP[x.id]||{}).name:((riskById(x.id)||{}).title||"");return `<li><span class="mono">${x.id}</span> ${esc(nm||"")}　<span class="${x.result==="fail"?"bad":"muted"}">${x.result?SPOT_LABEL[x.kind][x.result]:"未完成"}</span>${x.act?` <button class="linkbtn" data-act="${x.act}">${x.act}</button>`:""}</li>`}).join("")}</ul>`:""}</li>`}).join("")}</ul>`:""}
  </section>`;
}
function spotFail(p,s,x){
  const a={...blankAction(nextActionId(p)),type:"obs",source:"模擬抽查 "+s.id,raised:todayStr(),status:"待處理"};
  if(x.kind==="ctl"){const c=ANNEX_MAP[x.id];a.title=`抽查 ${x.id} ${c.name}：找不到證據或證據已過期`;a.refs=[x.id];a.owner=ctl(x.id).owner||""}
  else{const r=riskById(x.id);a.title=`抽查 ${x.id} ${(r&&r.title)||""}：風險處理計畫未如期執行`;a.refs=r?(r.controls||[]).slice(0,20):[];a.owner=(r&&r.owner)||""}
  p.actions=p.actions||[];p.actions.push(a);return a.id;
}
document.addEventListener("click",e=>{
  const p=cur();if(!p||tab!=="audit")return;
  if(e.target.closest("#spotGo")){const items=pickSpot(p,spotN,{risks:spotRisk});if(!items.length)return;
    p.spots=p.spots||[];p.spots.push({id:nextSpotId(p),date:todayStr(),done:false,items});touchRisk();renderAudit();
    const el=$("#spotPanel");if(el)el.scrollIntoView({block:"start"});return}
  if(e.target.closest("#spotEnd")){const s=activeSpot(p);if(s){s.done=true;touchRisk();renderAudit();toast(`已完成抽查 ${s.id}，紀錄可在 Excel 的「抽查紀錄」查看`)}return}
  const r=e.target.closest("[data-spotres]");if(r){const s=activeSpot(p),x=s&&s.items[+r.dataset.spotres];if(!x)return;
    x.result=r.dataset.r;
    if(x.kind==="ctl"&&x.result==="ok"){x.prev=ctl(x.id).checked||"";setField(x.id,"checked",todayStr(),{silent:true})}
    if(x.result==="fail")x.act=spotFail(p,s,x);
    touchRisk();renderAudit();if(x.act&&x.result==="fail")toast(`已建立觀察事項 ${x.act}，可到改善追蹤指定負責人與期限`);return}
  const u=e.target.closest("[data-spotundo]");if(u){const s=activeSpot(p),x=s&&s.items[+u.dataset.spotundo];if(!x)return;
    if(x.kind==="ctl"&&x.result==="ok")setField(x.id,"checked",x.prev||"",{silent:true});
    if(x.act){const i=p.actions.findIndex(a=>a.id===x.act),a=p.actions[i];if(a&&a.status==="待處理"&&!a.action&&!a.cause)p.actions.splice(i,1);x.act=""}
    x.result="";x.prev="";touchRisk();renderAudit();return}
  const cp=e.target.closest("[data-spotcopy]");if(cp){const s=activeSpot(p),x=s&&s.items[+cp.dataset.spotcopy];if(!x)return;const t=spotRequestText(x);
    const done=()=>toast("已複製，可以貼到 Email 或 Teams 給負責人");
    if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(done,()=>prompt("複製下面的文字",t));else prompt("複製下面的文字",t);return}
  const h=e.target.closest("[data-spothist]");if(h){spotOpenHist=spotOpenHist===h.dataset.spothist?null:h.dataset.spothist;renderAudit();return}
});
document.addEventListener("change",e=>{
  if(e.target.id==="spotN"){spotN=+e.target.value;renderAudit()}
  if(e.target.id==="spotRisk")spotRisk=e.target.checked});
