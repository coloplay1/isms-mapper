/* ISMS 條款對照台：風險評鑑、挑選視窗、風險詳細頁與自訂準則
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

/* ================= 風險評鑑與處理 ================= */
const riskView={mode:"in",cell:null,stage:null,due:null};   // due：處理計畫期限篩選 late／soon／nodue
/* 風險管理流程圖：對應 ISO/IEC 27005 的流程，每一步顯示進度，點一下篩選卡在這一步的風險 */
/* 點流程圖的步驟：說明這一步做什麼、工具裡對應哪些欄位，以及可以直接做的動作 */
const RF_INFO={
  ctx:{what:"決定風險管理的範圍與規則：驗證範圍、內外部議題，以及風險準則（可能性、衝擊的定義與可接受水準）。",acts:[]},
  ident:{what:"找出可能影響機密性、完整性、可用性的事件：涉及哪些資產、有什麼威脅與脆弱性，並指定風險擁有者。",acts:[["new","新增風險"]]},
  anal:{what:"評估每個風險發生的可能性與衝擊，風險分數＝可能性 × 衝擊。可參考準則裡各級的定義與過去的事件。",acts:[["criteria","查看可能性與衝擊定義"]]},
  eval:{what:"把風險分數與準則比較，決定哪些須處理、哪些需擁有者核准、哪些可接受，排出處理的優先順序。",acts:[]},
  treat:{what:"選擇處理方式（降低、移轉、避免、接受），選定控制措施並寫處理計畫與期限。選定的控制措施在 SoA 必須是適用。",acts:[["goto:annex","前往附錄 A"]]},
  accept:{what:"評估處理後的殘餘風險；仍屬需核准等級的，由風險擁有者核准接受（6.1.3 f）。",acts:[]},
  consult:{what:"風險評鑑的每一步都要與風險擁有者、管理階層及相關人員溝通：評估結果、處理計畫與殘餘風險由誰決定、如何告知（7.4 溝通）。工具無法判斷溝通是否做到，請以會議紀錄或核准紀錄佐證。",acts:[]},
  record:{what:"保存風險評鑑與處理的文件化資訊（6.1.2、6.1.3、8.2、8.3），並向管理階層報告。匯出的工作底稿 Excel 含風險登錄表、風險評鑑準則與連動檢查，文件狀態改為「已核准」後即可作為紀錄。",acts:[["xls","匯出工作底稿 Excel"],["goto:projects","文件管制資訊"]]},
  monitor:{what:"定期與重大變更時重新評估，追蹤處理計畫是否如期完成。每年可在專案管理建立新年度。",acts:[["goto:projects","前往年度循環"]]}
};
/* 依尚未涵蓋的業務特性與 CIA 面向，從常見情境挑出可一鍵加入的風險 */
function identSuggestions(p){
  const rs=(p&&p.risks)||[],has=t=>rs.some(r=>r.title===t),out=[],seen=new Set();
  const push=(x,why)=>{if(seen.has(x[0])||has(x[0])||!CASES.some(c=>c.t===x[0]))return;seen.add(x[0]);out.push({title:x[0],asset:x[1],cia:x[2],why})};
  for(const fid of identMissFeatures(p))(SAMPLE_RISK_POOLS[fid]||[]).forEach(x=>push(x,FEATURE_MAP[fid].label));
  for(const [k,t] of [["C","機密性"],["I","完整性"],["A","可用性"]])
    if(!rs.some(r=>String(r.cia||"").includes(k)))SAMPLE_RISK_POOLS.base.filter(x=>x[2].includes(k)).slice(0,2).forEach(x=>push(x,t));
  return out.slice(0,8);
}
function identMissFeatures(p){
  const rs=(p&&p.risks)||[];
  return projFeatures(p).filter(fid=>{const f=FEATURE_MAP[fid];if(!f||!f.codes)return false;const pool=(SAMPLE_RISK_POOLS[fid]||[]).map(x=>x[0]);
    return !rs.some(r=>pool.includes(r.title)||(r.controls||[]).some(c=>f.codes.includes(c)))});
}
function addSuggestedRisk(s){
  const c=CASES.find(x=>x.t===s.title);if(!c)return null;
  return newRisk({title:c.t,threat:c.s,controls:c.r.filter(x=>ANNEX_MAP[x]),asset:s.asset,cia:s.cia});
}
/* 建立全景：直接在這裡填驗證範圍、確認風險準則，不必切換分頁 */
let ctxScopeEdit=false;   // 已有驗證範圍時預設只顯示文字，按「修改」才變成輸入框
function ctxEditHTML(p){
  if(!p)return "";const scopeOk=!!String(p.scope||"").trim(),critOk=p.criteriaOk!==false;
  return `<div class="idcov ctxedit">
    <div class="ctxrow"><span class="ctxk">${scopeOk?'<span class="ok">✓</span>':'<span class="miss">✗</span>'} 驗證範圍</span>
      ${scopeOk&&!ctxScopeEdit?`<span class="ctxv">${esc(p.scope)}</span><button class="btn" data-rfact="scopeedit">修改</button>`:
      `<input id="rfScope" value="${esc(p.scope||"")}" placeholder="例如：台北總部資訊機房與核心系統" aria-label="驗證範圍"><button class="btn primary" data-rfact="scope">儲存</button>`}</div>
    <div class="ctxrow"><span class="ctxk">${critOk?'<span class="ok">✓</span>':'<span class="miss">✗</span>'} 風險準則</span>
      <span class="ctxv">${esc(criteriaText(p))}${critOk?"":`<br><span class="miss">目前是預設值，請確認符合組織可接受的風險程度</span>`}</span>
      ${critOk?"":`<button class="btn primary" data-rfact="criteria">確認準則</button>`}</div>
    <p class="note">內外部議題（4.1，含氣候變遷判斷）與利害關係者（4.2）請在「條款 4–10」追蹤，並可用文件範本記錄。</p>
  </div>`;
}
/* 風險識別的涵蓋情形：只提供線索，是否完整由使用者確認 */
function identCoverageHTML(p){
  const rs=(p&&p.risks)||[];if(!rs.length)return "";
  const cia=[["C","機密性"],["I","完整性"],["A","可用性"]].map(([k,t])=>[t,rs.some(r=>String(r.cia||"").includes(k))]);
  const assets=new Set(rs.map(r=>String(r.asset||"").trim()).filter(Boolean)).size;
  const miss=identMissFeatures(p),sug=identSuggestions(p);
  return `<div class="idcov"><b>涵蓋情形</b>
    <span>${rs.length} 項風險・${assets} 種資產</span>
    <span>${cia.map(([t,ok])=>`<span class="${ok?"ok":"miss"}">${ok?"✓":"✗"} ${t}</span>`).join(" ")}</span>
    ${miss.length?`<span class="miss">尚未看到對應風險的業務特性：${miss.map(f=>esc(FEATURE_MAP[f].label)).join("、")}</span>`:""}
    ${sug.length?`<div class="idsug"><span class="note">建議補充（點一下加入，之後再評分與修改）：</span>
      ${sug.map((s,i)=>`<button class="chip" data-rfadd="${i}" data-tip="${esc("對應："+s.why)}">＋ ${esc(s.title)}</button>`).join("")}
      ${sug.length>1?`<button class="btn" data-rfadd="all">全部加入（${sug.length}）</button>`:""}</div>`:""}
    <p class="note">稽核會確認風險清單涵蓋驗證範圍內的主要資產與流程，實務上通常有數十項，只有幾項很難說明已完整識別。確認範圍內的人員、資訊、系統、實體環境與委外廠商都檢視過後再按確認。</p>
    <div class="identok">${p.identOk?"":`<input id="rfIdentBy" data-owner autocomplete="off" placeholder="確認人，例如資安小組召集人" aria-label="確認人" value="${esc(p.identBy||"")}">`}<button class="btn ${p.identOk?"":"primary"}" data-rfact="identok">${p.identOk?"取消確認":"確認風險識別完成"}</button>${p.identOk?` <span class="rstate ok">已確認涵蓋範圍${p.identBy?`（${esc(p.identBy)}${p.identAt?"，"+esc(p.identAt):""}）`:"（沒有記錄確認人）"}</span>`:""}</div>
  </div>`;
}
function rfInfoHTML(x){
  if(!x)return "";
  const info=RF_INFO[x.id]||{what:"",acts:[]},n=x.pending.length;
  const btn=([k,t])=>k==="xls"?`<button class="btn" data-rfact="xls">${t}</button>`:k==="new"?`<button class="btn" data-rfact="new">${t}</button>`:k==="criteria"?`<button class="btn" data-rfact="criteria">${t}</button>`:`<button class="btn" data-goto="${k.slice(5)}">${t}</button>`;
  return `<div class="rfinfo"><div class="rfih"><b>${esc(x.name)}</b><span class="mono rcl">${esc(x.clause)}</span>
      <span class="rstate ${x.done?"ok":n&&!x.info?"warn":""}">${x.neutral?"說明":x.done?"✓ 已完成":n?`${n} 項${esc(x.note)}`:"尚未完成"}</span><button class="chip rfclose" style="margin-left:auto">收合</button></div>
    <p>${esc(info.what)}</p>
    ${x.wait?`<p class="note" style="margin:-4px 0 8px">前面的步驟還沒完成（例如還有風險未評分，或風險識別尚未確認），完成後這一步才會打勾。</p>`:""}
    ${x.id==="ident"?identCoverageHTML(cur()):x.id==="ctx"?ctxEditHTML(cur()):""}
    <div class="rfiact">${n?`<span class="note">下方清單已篩選出這 ${n} 項。</span>`:x.neutral||x.wait||x.id==="record"||x.id==="ctx"?"":`<span class="note">這一步目前沒有待處理的風險。</span>`}${info.acts.map(btn).join("")}</div></div>`;
}
function riskFlowHTML(p){
  const st=riskStages(p),g=id=>st.find(x=>x.id===id);
  const box=x=>{const n=x.pending.length,cls=(x.neutral?"neutral":x.done?"done":x.idle?"idle":n&&!x.info?"todo":"")+(x.next?" next":"");const sel=riskView.stage===x.id;
    return `<button class="rfbox ${cls} ${sel?"sel":""}" data-rstage="${x.id}" aria-pressed="${sel}" aria-expanded="${sel}">
      <span class="rfn">${esc(x.name)}${x.done?` <span class="rfok" aria-label="已完成">✓</span>`:""}${x.next?` <span class="rfnext">下一步</span>`:""}</span><span class="rfen">${esc(x.en)}</span><span class="rfv">${esc(x.value)}</span></button>`};
  const arr=`<span class="rfarr" aria-hidden="true">→</span>`;
  const done=st.filter(x=>!x.side&&x.done).length,total=st.filter(x=>!x.side).length;
  return `<div class="rflow" aria-label="風險管理流程">
    <div class="rfhead"><b>風險管理流程</b><span class="note">ISO/IEC 27005、ISO 31000｜${done}／${total} 步完成。點任一步驟可看說明與該做的事；紅色表示有風險卡在這一步</span></div>
    <div class="rfrow">${box(g("ctx"))}${arr}
      <div class="rfgroup"><span class="rfglab">風險評鑑（Risk assessment，6.1.2）</span><div class="rfgin">${box(g("ident"))}${arr}${box(g("anal"))}${arr}${box(g("eval"))}</div></div>${arr}
      <div class="rfgroup"><span class="rfglab">風險處理（Risk treatment，6.1.3）</span><div class="rfgin">${box(g("treat"))}${arr}${box(g("accept"))}</div></div>
    </div>
    <div class="rfbands">${box(g("consult"))}${box(g("record"))}${box(g("monitor"))}</div>
    ${riskView.stage?rfInfoHTML(st.find(x=>x.id===riskView.stage)):`<p class="rfloop">溝通與諮詢、記錄與報告、監督與審查貫穿每一個步驟；每年與重大變更時重新評估，結果回到風險識別。</p>`}
  </div>`;
}
function risks(){const p=cur();if(!p)return [];if(!Array.isArray(p.risks))p.risks=[];return p.risks}
function riskById(id){return risks().find(r=>r.id===id)}
function lvlBadge(score){
  if(!score)return `<span class="rk rk-none">未評估</span>`;
  const l=riskLevel(score,cur());return `<span class="rk rk-${l.id}">${score} ${esc(l.label)}</span>`;
}
/* 「進度」是使用者填的處理狀態；「檢查」是風險與 SoA 連動檢查的結果，兩者分開顯示 */
function riskProgress(r){
  if(!inherentScore(r))return `<span class="muted">待評估</span>`;
  if(r.treat==="accept")return r.accepted?`<span class="rstate ok">已核准接受</span>`:`<span class="muted">接受</span>`;
  if(!r.treat)return `<span class="muted">—</span>`;
  return (r.status==="已完成"?`<span class="rstate ok">已完成</span>`:r.status?esc(r.status):`<span class="muted">未設定</span>`)+dueTag(planDue(r));
}
/* 處理計畫期限的小標籤：逾期紅色、即將到期黃色，其餘不顯示 */
function dueTag(d){
  if(!d)return "";
  if(d.state==="late")return `<span class="duetag late" data-tip="已超過預計完成日 ${-d.days} 天">逾期 ${-d.days} 天</span>`;
  if(d.state==="soon")return `<span class="duetag soon" data-tip="${PLAN_SOON_DAYS} 天內到期">${d.days?`剩 ${d.days} 天`:"今天到期"}</span>`;
  if(d.state==="nodue")return `<span class="duetag none">未設期限</span>`;
  return "";
}
const DUE_FILTER={late:"處理計畫逾期",soon:`處理計畫 ${PLAN_SOON_DAYS} 天內到期`,nodue:"處理計畫未設期限"};
function riskState(r,checks){
  if(r.reassess)return `<span class="rstate warn">待重新評估</span>`;
  const mine=checks.filter(c=>c.rid===r.id&&c.sev!=="info");
  if(!inherentScore(r))return `<span class="muted">—</span>`;
  const tag=r.id+(r.title?"「"+r.title+"」":"");
  const tip=mine.map(c=>c.msg.replace(tag,"").trim()).join("；");
  return mine.length?`<button class="rstate warn rchk" data-risk="${r.id}" data-tip="${esc(tip)}">待確認 ${mine.length}</button>`:`<span class="rstate ok">✓ 無問題</span>`;
}
function touchRisk(){const p=cur();if(!p)return;p.updated=Date.now();
  if(!p.sample){p.changesSinceBackup=(p.changesSinceBackup||0)+1;if(p.changesSinceBackup%5===0)renderBackupBanner()}
  saveSoon()}
function newRisk(init){
  const p=cur();if(!p)return null;
  const r=Object.assign(blankRisk(nextRiskId(p)),init||{});
  risks().push(r);touchRisk();return r;
}
function deleteRisk(id){
  const list=risks(),i=list.findIndex(r=>r.id===id);if(i<0)return;
  const [r]=list.splice(i,1);touchRisk();$("#drawerHost").innerHTML="";render();
  undoToast(`已刪除 ${r.id}${r.title?" "+r.title:""}`,()=>{list.splice(i,0,r);touchRisk();render()});
}
/* 新增風險：先從案例挑一個情境（帶入描述、威脅與建議的控制措施），或建立空白風險 */
const PICK_HINTS=["離職","勒索","釣魚","遠端","備份","停電","廠商","個資","筆電","密碼","雲端","漏洞"];
function openRiskPicker(){
  if(!cur())return;
  const host=$("#drawerHost");let q="";
  const has=t=>risks().some(r=>r.title===t);
  const keyOf=c=>c.id&&/^C-/.test(c.id)?c.id:String(CASES.indexOf(c));
  const item=c=>`<li><div class="pkbody"><b>${esc(c.t)}</b>${c.id&&/^C-/.test(c.id)?`<span class="ctag">自訂</span>`:""}${has(c.t)?`<span class="ctag">已登錄</span>`:""}
      <span class="saved">${esc(c.s)}</span>
      <span class="pkcodes">${c.r.filter(x=>ANNEX_MAP[x]).slice(0,4).map(x=>`<span class="mono">${x}</span>`).join(" ")}</span></div>
    <button class="btn" data-pick="${esc(keyOf(c))}">建立</button></li>`;
  const list=()=>{
    const custom=customCases();
    if(!q.trim())return custom.length?`<h3 style="margin:14px 0 6px">組織的自訂案例</h3><ul class="pklist">${custom.map(item).join("")}</ul>`:
      `<p class="note" style="margin-top:14px">輸入關鍵字，或點上面的常見情境。共有 ${CASES.length} 個內建案例可以挑選。</p>`;
    const r=search(q,custom).cases.map(x=>x.c);
    return r.length?`<ul class="pklist" style="margin-top:12px">${r.slice(0,8).map(item).join("")}</ul>`:`<p class="note" style="margin-top:14px">找不到相符的案例。可以換個說法，或建立空白風險自己填寫。</p>`;
  };
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="新增風險">
    <button class="btn x" data-close>關閉</button>
    <div class="code">條款 6.1.2</div><h2>新增風險</h2>
    <p class="lede">從常見情境挑一個當起點，會帶入描述、威脅與建議的控制措施，之後再依公司情況修改與評分。</p>
    <label class="lbl">搜尋情境<input id="pkQ" autocomplete="off" placeholder="例如：同事離職、廠商遠端連線、勒索軟體"></label>
    <div class="hints" style="margin:8px 0 0">${PICK_HINTS.map(h=>`<button class="chip" data-pkh="${h}">${h}</button>`).join("")}</div>
    <div id="pkList">${list()}</div>
    <div class="pkblank"><span class="note">沒有合適的情境？</span><button class="btn" id="pkBlank">建立空白風險</button></div>
  </aside>`;
  const upd=()=>{$("#pkList").innerHTML=list()};
  $("#pkQ").addEventListener("input",e=>{q=e.target.value;upd()});
  host.querySelectorAll("[data-pkh]").forEach(b=>b.addEventListener("click",()=>{q=b.dataset.pkh;$("#pkQ").value=q;upd();$("#pkQ").focus()}));
  host.querySelector("aside").addEventListener("click",e=>{const b=e.target.closest("[data-pick]");if(!b)return;riskFromCase(b.dataset.pick)});
  $("#pkBlank").addEventListener("click",()=>{const r=newRisk();host.innerHTML="";renderRisks();openRiskDrawer(r.id)});
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  $("#pkQ").focus();
}
function riskFromCase(idx){
  const c=/^C-/.test(idx)?customCases().find(x=>x.id===idx):CASES[+idx];if(!c||!cur())return;
  const r=newRisk({title:c.t,threat:c.s,controls:c.r.filter(x=>ANNEX_MAP[x])});
  Object.defineProperty(r,"fromCase",{value:true,enumerable:false});   // 只在這次開啟時提示，不存檔
  tab="risks";render();window.scrollTo(0,0);openRiskDrawer(r.id);
  toast(`已建立 ${r.id}，請評估可能性與衝擊`);
}
/* 本次從連動檢查設為適用的控制措施：還要補負責人、執行狀態與證據，在連動檢查下方提醒，並可在附錄 A 篩出來 */
const RECENT={pid:null,set:new Set()};
function recentApplied(){const p=cur();const id=p&&(p.id||S.activeId);if(RECENT.pid!==id){RECENT.pid=id;RECENT.set=new Set()}return RECENT.set}
function recentPending(){return [...recentApplied()].filter(c=>{const v=ctl(c);return v.app==="Y"&&((v.status||0)<2||!String(v.owner||"").trim())})}
const NEED_TXT="還需要補：負責人、執行狀態、證據位置";
function gotoRecent(){Object.assign(filt,{theme:"all",status:"recent",q:"",lc:""});$("#drawerHost").innerHTML="";delete $("#view-annex").dataset.built;tab="annex";render();window.scrollTo(0,0)}
/* 一次把所有風險引用、但 SoA 尚未判定的控制措施設為適用（可復原） */
function applyAllRiskToSoA(){
  const codes=[...new Set(riskChecks(cur()).filter(c=>c.kind==="undecided").map(c=>c.code))];if(!codes.length)return;
  const before=codes.map(c=>({c,reason:ctl(c).reason}));
  codes.forEach(code=>{const v=ctl(code);setField(code,"app","Y",{silent:true});
    if(!splitReasons(v.reason).includes(RISK_REASON))setField(code,"reason",[...splitReasons(v.reason),RISK_REASON].join(SEP),{silent:true})});
  codes.forEach(c=>recentApplied().add(c));
  undoToast(`${codes.length} 項已設為適用（依風險評鑑結果）。${NEED_TXT}`,()=>{before.forEach(({c,reason})=>{setField(c,"reason",reason,{silent:true});setField(c,"app","",{silent:true});recentApplied().delete(c)});render()},
    {label:"前往附錄 A",fn:gotoRecent});
  render();
}
/* 把風險引用、但 SoA 尚未判定的控制措施設為適用，並補上納入理由（使用者按下才執行） */
function applyRiskToSoA(code){
  const v=ctl(code);if(v.app!=="")return;
  setField(code,"app","Y",{silent:true});
  if(!splitReasons(v.reason).includes(RISK_REASON))setField(code,"reason",[...splitReasons(v.reason),RISK_REASON].join(SEP),{silent:true});
  recentApplied().add(code);
  undoToast(`${code} 已設為適用（依風險評鑑結果）。${NEED_TXT}`,()=>{setField(code,"reason","",{silent:true});setField(code,"app","",{silent:true});recentApplied().delete(code);render()},
    {label:`開啟 ${code}`,fn:()=>openDrawer(code)});
  render();
}
function riskMatrix(mode){
  const pick=mode==="res"?(r=>[r.rl,r.ri]):(r=>[r.l,r.i]);
  const cnt={};risks().forEach(r=>{const [l,i]=pick(r);if(riskScore(l,i))cnt[l+"-"+i]=(cnt[l+"-"+i]||0)+1});
  const p=cur();let cells="";
  for(let i=5;i>=1;i--){
    cells+=`<div class="mx-y" title="${IMPACT[i]}">${i}</div>`;
    for(let l=1;l<=5;l++){const s=l*i,lv=riskLevel(s,p),n=cnt[l+"-"+i]||0,sel=riskView.cell===l+"-"+i;
      cells+=`<button class="mx rk-${lv.id} ${lv.policy==="accept"?"acc":""} ${sel?"sel":""}" data-mx="${l}-${i}" ${n?"":"disabled"} aria-label="可能性 ${l}、衝擊 ${i}，${n} 項" data-tip="可能性 ${l} ${LIKELIHOOD[l]} × 衝擊 ${i} ${IMPACT[i]} = ${s} 分（${esc(lv.label)}・${POLICIES.find(x=>x.v===lv.policy).label}）${n?"｜"+n+" 項":""}">${n||""}</button>`}
  }
  cells+=`<div></div>`+[1,2,3,4,5].map(l=>`<div class="mx-x" title="${LIKELIHOOD[l]}">${l}</div>`).join("");
  return `<div class="mxwrap"><div class="mx-ylab">衝擊</div><div class="matrix">${cells}</div><div class="mx-xlab">可能性</div></div>`;
}
function checkRow(c){
  const act=c.kind==="undecided"?`<button class="btn" data-apply="${c.code}">設為適用</button>`:
    c.kind==="conflict"||c.kind==="orphan"?`<button class="btn" data-open="${c.code}">查看 ${c.code}</button>`:"";
  const open=c.rid?`<button class="btn" data-risk="${c.rid}">開啟 ${c.rid}</button>`:"";
  return `<li class="ck ${c.sev}"><span class="ckmsg">${esc(c.msg)}</span><span class="ckact">${act}${c.kind!=="orphan"?open:""}</span></li>`;
}
let showAllChecks=false;
function renderRisks(){
  const p=cur(),list=risks(),checks=riskChecks(p);
  const issues=checks.filter(c=>c.sev!=="info"),info=checks.filter(c=>c.sev==="info");
  const pickScore=riskView.mode==="res"?residualScore:inherentScore;
  const stg=riskView.stage?riskStages(p).find(x=>x.id===riskView.stage):null;
  const dueOf=r=>(planDue(r)||{}).state,dueN=k=>list.filter(r=>dueOf(r)===k).length;
  const shown=riskView.cell?list.filter(r=>{const [l,i]=riskView.mode==="res"?[r.rl,r.ri]:[r.l,r.i];return l+"-"+i===riskView.cell}):riskView.due?list.filter(r=>dueOf(r)===riskView.due):stg&&stg.pending.length?list.filter(r=>stg.pending.includes(r.id)):list;
  const dueChips=["late","soon","nodue"].filter(k=>dueN(k)||riskView.due===k);
  const ck=showAllChecks?issues:issues.slice(0,6);
  $("#view-risks").innerHTML=`<h2>風險評鑑與處理</h2>
  <p class="lede">依條款 6.1.2 識別與評估風險，依 6.1.3 決定處理方式並選定控制措施。風險選定的控制措施會連到附錄 A，作為適用性聲明（SoA）納入理由的依據；這裡只提出不一致的地方，不會自動改變判定。</p>
  <div class="filters">
    <button class="btn primary" id="rNew">＋ 新增風險</button>
    <span class="saved critline">風險準則：${esc(criteriaText(p))}</span><button class="btn" id="rCrit">調整準則</button>
    <button class="btn" id="rXls" style="margin-left:auto" data-tip="含風險登錄表、風險評鑑準則與連動檢查">匯出工作底稿 Excel</button>
  </div>
  ${riskFlowHTML(p)}
  <div class="grid2">
    <div class="panel"><div class="secthead"><h3>風險矩陣</h3>
      <div class="seg" id="mxSeg" style="margin-left:auto"><button data-mode="in" aria-pressed="${riskView.mode==="in"}">固有風險</button><button data-mode="res" aria-pressed="${riskView.mode==="res"}">殘餘風險</button></div></div>
      ${riskMatrix(riskView.mode)}
      <p class="note" style="margin:10px 0 0">粗框內為可接受的等級。點有數字的格子可篩選下方清單。</p></div>
    <div class="panel"><div class="secthead"><h3>連動檢查</h3>${(()=>{const u=[...new Set(issues.filter(c=>c.kind==="undecided").map(c=>c.code))];return u.length>1?`<button class="btn" id="ckApplyAll" style="margin-left:auto">全部設為適用（${u.length} 項）</button>`:""})()}</div>
      ${issues.length?`<ul class="cklist">${ck.map(checkRow).join("")}</ul>${issues.length>6?`<button class="chip" id="ckMore" style="margin-top:8px">${showAllChecks?"收合":"顯示全部 "+issues.length+" 項"}</button>`:""}`:
        `<p class="note">${list.length?"風險評鑑與 SoA 沒有發現不一致。":"新增風險後，這裡會檢查風險評鑑與 SoA 是否一致。"}</p>`}
      ${(()=>{const rp=recentPending();return rp.length?`<div class="ckrecent"><span>本次已設為適用 ${rp.length} 項（${rp.slice(0,4).map(esc).join("、")}${rp.length>4?"…":""}），待補負責人與執行狀態</span><button class="btn" data-goto="annex" data-gofilter="recent">前往附錄 A →</button></div>`:""})()}
      ${info.length?`<details class="ckinfo"><summary>${info.length} 項控制措施的理由寫「依風險評鑑結果」，但沒有風險引用</summary><ul class="cklist">${info.map(checkRow).join("")}</ul></details>`:""}
    </div>
  </div>
  ${list.some(r=>r.reassess)?`<p class="note reassess">${list.filter(r=>r.reassess).length} 項風險沿用 ${p.baseline?esc(p.baseline.label):"去年"}的評估，待重新評估。打開風險確認可能性與衝擊後，按「已重新評估」。</p>`:""}
  ${dueChips.length&&!riskView.cell?`<div class="filters duebar" style="margin-top:18px"><span class="count">${riskView.due?`篩選：${DUE_FILTER[riskView.due]}（${shown.length} 項）`:"處理計畫期限"}</span>${dueChips.map(k=>`<button class="chip dchip ${k}" data-duef="${k}" aria-pressed="${riskView.due===k}">${({late:"逾期",soon:PLAN_SOON_DAYS+" 天內到期",nodue:"未設期限"})[k]} ${dueN(k)}</button>`).join("")}${riskView.due?`<button class="chip" id="dueClear">清除篩選</button>`:""}</div>`:""}
  ${stg&&stg.pending.length&&!riskView.cell&&!riskView.due?`<div class="filters" style="margin-top:18px"><span class="count">流程篩選：${esc(stg.name)}－${esc(stg.note)}（${shown.length} 項）</span><button class="chip" id="rsClear">清除篩選</button></div>`:""}
  ${riskView.cell?`<div class="filters" style="margin-top:18px"><span class="count">篩選：${riskView.mode==="res"?"殘餘":"固有"}風險 可能性 ${riskView.cell.split("-")[0]} × 衝擊 ${riskView.cell.split("-")[1]}（${shown.length} 項）</span><button class="chip" id="mxClear">清除篩選</button></div>`:""}
  <div class="table-wrap" style="margin-top:${riskView.cell||riskView.due||dueChips.length||(stg&&stg.pending.length)?8:18}px"><table class="rtable"><thead><tr><th style="width:70px">編號</th><th>風險</th><th style="width:120px">風險擁有者</th><th style="width:84px">固有</th><th style="width:70px">處理方式</th><th>控制措施</th><th style="width:84px">殘餘</th><th style="width:96px">進度</th><th style="width:96px">檢查<span class="saved" style="display:block;font-weight:400">與 SoA 連動</span></th></tr></thead><tbody>
  ${shown.map(r=>`<tr>
    <td class="code"><button data-risk="${r.id}">${r.id}</button></td>
    <td class="name"><button class="rtitle" data-risk="${r.id}">${esc(r.title||"（未命名風險）")}</button>${r.asset?`<div class="saved">${esc(r.asset)}${r.cia?"｜"+[...r.cia].map(x=>({C:"機密性",I:"完整性",A:"可用性"})[x]).join("、"):""}</div>`:""}</td>
    <td>${esc(r.owner)||`<span class="muted">未指定</span>`}</td>
    <td>${lvlBadge(inherentScore(r))}</td>
    <td>${r.treat?esc(TREATMENTS.find(t=>t.v===r.treat).label):`<span class="muted">未決定</span>`}</td>
    <td><div class="rcodes">${(r.controls||[]).slice(0,3).map(c=>{const a=ctl(c).app;return `<button class="rc ${a==="N"?"bad":a===""?"undec":""}" data-open="${c}" data-tip="${c} ${esc(ANNEX_MAP[c].name)}｜SoA：${APP.find(x=>x.v===a).label}">${c}</button>`}).join("")}${(r.controls||[]).length>3?`<span class="saved" data-tip="${esc(r.controls.slice(3).join("、"))}">+${r.controls.length-3}</span>`:""}</div></td>
    <td>${lvlBadge(residualScore(r))}</td>
    <td>${riskProgress(r)}</td>
    <td>${riskState(r,checks)}</td></tr>`).join("")||`<tr><td colspan="9"><div class="empty tblempty">${list.length?(riskView.due?"沒有符合的風險。":"這一格沒有風險。"):`<p style="margin:0 0 12px">還沒有風險。可以從案例挑一個情境建立，或先到案例搜尋看看有哪些常見風險。</p><div class="emptyacts"><button class="btn primary" id="rNew2">＋ 新增風險</button><button class="btn" id="rToSearch">前往案例搜尋 →</button></div>`}</div></td></tr>`}
  </tbody></table></div>`;
  const on=(id,fn)=>{const el=$("#"+id);if(el)el.addEventListener("click",fn)};
  on("rNew",openRiskPicker);
  on("rNew2",openRiskPicker);
  on("rToSearch",()=>{tab="search";render();window.scrollTo(0,0);const si=$("#sInput");if(si)si.focus()});
  on("rXls",()=>exportExcel());
  on("ckMore",()=>{showAllChecks=!showAllChecks;renderRisks()});
  on("ckApplyAll",applyAllRiskToSoA);
  on("mxClear",()=>{riskView.cell=null;renderRisks()});
  on("dueClear",()=>{riskView.due=null;renderRisks()});
  $("#view-risks").querySelectorAll("[data-duef]").forEach(b=>b.addEventListener("click",()=>{riskView.due=riskView.due===b.dataset.duef?null:b.dataset.duef;riskView.cell=null;riskView.stage=null;renderRisks()}));
  $("#view-risks").querySelectorAll("#rsClear,.rfclose").forEach(b=>b.addEventListener("click",()=>{riskView.stage=null;renderRisks()}));
  const rsc=$("#rfScope");if(rsc)rsc.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("#view-risks").querySelector('[data-rfact="scope"]').click()}
    else if(e.key==="Escape"&&ctxScopeEdit){ctxScopeEdit=false;const y=window.scrollY;renderRisks();window.scrollTo(0,y)}});
  $("#view-risks").querySelectorAll("[data-rfadd]").forEach(b=>b.addEventListener("click",()=>{
    const sug=identSuggestions(cur()),k=b.dataset.rfadd,list=k==="all"?sug:[sug[+k]].filter(Boolean);
    const added=list.map(addSuggestedRisk).filter(Boolean);if(!added.length)return;
    const y=window.scrollY;renderRisks();window.scrollTo(0,y);
    toast(added.length>1?`已加入 ${added.length} 項風險（${added[0].id}–${added[added.length-1].id}），請指定擁有者並評分`:`已加入 ${added[0].id}「${added[0].title}」，請指定擁有者並評分`)}));
  $("#view-risks").querySelectorAll("[data-rfact]").forEach(b=>b.addEventListener("click",()=>{const a=b.dataset.rfact;if(a==="scopeedit"){ctxScopeEdit=true;const y=window.scrollY;renderRisks();window.scrollTo(0,y);const i=$("#rfScope");if(i){i.focus({preventScroll:true});i.select()}return}
    if(a==="scope"){const p=cur(),v=$("#rfScope").value.trim();p.scope=v;ctxScopeEdit=false;touchRisk();const y=window.scrollY;renderRisks();window.scrollTo(0,y);toast(v?"已更新驗證範圍":"已清除驗證範圍");return}if(a==="identok"){const p=cur();p.identOk=!p.identOk;
      if(p.identOk){const by=(($("#rfIdentBy")||{}).value||"").trim();if(by)p.identBy=by;else delete p.identBy;p.identAt=todayStr()}else{delete p.identBy;delete p.identAt}
      touchRisk();const y=window.scrollY;renderRisks();window.scrollTo(0,y);toast(p.identOk?"已確認風險識別完成":"已取消確認");return}if(a==="new")openRiskPicker();else if(a==="xls")exportExcel();else openCriteriaDrawer()}));
  $("#view-risks").querySelectorAll("[data-rstage]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.rstage,y=window.scrollY;riskView.stage=riskView.stage===id?null:id;riskView.cell=null;riskView.due=null;renderRisks();
    // 不捲動頁面：說明框就在流程圖下方，清單的篩選結果往下看即可
    window.scrollTo(0,y);const nb=document.querySelector(`[data-rstage="${id}"]`);if(nb)nb.focus({preventScroll:true})}));
  on("rCrit",openCriteriaDrawer);
  $("#mxSeg").addEventListener("click",e=>{const b=e.target.closest("[data-mode]");if(!b)return;riskView.mode=b.dataset.mode;riskView.cell=null;renderRisks()});
  $("#view-risks").querySelectorAll("[data-mx]").forEach(b=>b.addEventListener("click",()=>{riskView.cell=riskView.cell===b.dataset.mx?null:b.dataset.mx;riskView.stage=null;riskView.due=null;renderRisks()}));
}
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-apply]");if(a){e.preventDefault();applyRiskToSoA(a.dataset.apply);return}
  const r=e.target.closest("[data-risk]");if(r){e.preventDefault();
    if(r.closest(".drawer")&&r.dataset.risk!==riskDrawerId&&pushTrail())openRiskDrawer(r.dataset.risk,true);else openRiskDrawer(r.dataset.risk);return}
  const n=e.target.closest("[data-newrisk]");if(n){e.preventDefault();riskFromCase(n.dataset.newrisk)}
});
function levelSelect(id,val,labels){
  return `<select id="${id}">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${n===+val?"selected":""}>${n?n+"　"+labels[n]:"未評估"}</option>`).join("")}</select>`;
}
function openRiskDrawer(id,trail){
  const r=riskById(id);if(!r)return;
  const host=$("#drawerHost");
  if(!trail&&(id!==riskDrawerId||!host.innerHTML))drawerTrail=[];
  riskDrawerId=id;drawerCode=null;
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(r.id)} 風險">
    <button class="btn x" data-close>關閉</button>
    ${trailBackHTML()}
    <div class="code">${r.id}　風險登錄</div>
    <div id="rCkTop"></div>
    <div id="rTrace"></div>
    <h3 class="rstep"><span>1</span>識別</h3>
    <dl>
      <div><dt>風險描述</dt><dd><input id="rTitle" value="${esc(r.title)}" placeholder="例如：離職員工帳號未停用，資料遭不當存取"><div class="saved" style="margin-top:4px;white-space:normal">寫成「可能發生」的事件；已發生的事件請登錄在改善追蹤，並作為評估可能性的依據。</div></dd></div>
      <div><dt>相關資產</dt><dd><input id="rAsset" value="${esc(r.asset)}" placeholder="例如：CRM 系統、AD 帳號"></dd></div>
      <div><dt>風險擁有者</dt><dd><input id="rOwner" data-owner autocomplete="off" value="${esc(r.owner)}" placeholder="對這個風險負責、核准處理方式的人"></dd></div>
    </dl>
    <details class="rmore" ${r.threat||r.vuln||r.existing||r.cia?"open":""}><summary>更多細節<span class="saved">威脅、脆弱性、現有控制、影響（選填，風險評鑑表會用到）</span></summary>
    ${r.fromCase?`<p class="note" style="margin:6px 0 0">「威脅」帶入的是案例的情境範例，請改寫成貴公司可能遇到的情況。</p>`:""}
    <dl>
      <div><dt>威脅</dt><dd><textarea id="rThreat" rows="2" placeholder="可能發生什麼事，例如：離職人員不當存取">${esc(r.threat)}</textarea></dd></div>
      <div><dt>脆弱性</dt><dd><textarea id="rVuln" rows="2" placeholder="為什麼會發生，例如：離職帳號未即時停用">${esc(r.vuln||"")}</textarea></dd></div>
      <div><dt>現有控制</dt><dd><input id="rExist" value="${esc(r.existing||"")}" placeholder="目前已有的措施，例如：到職／離職流程"></dd></div>
      <div><dt>影響</dt><dd class="ciabox">${[["C","機密性"],["I","完整性"],["A","可用性"]].map(([k,l])=>`<label><input type="checkbox" data-cia="${k}" ${r.cia.includes(k)?"checked":""}> ${l}</label>`).join("")}</dd></div>
    </dl></details>
    <h3 class="rstep"><span>2</span>評估（6.1.2）</h3>
    ${r.reassess?`<div class="reabox" id="rReBox"><span>沿用 ${cur().baseline?esc(cur().baseline.label):"去年"}的評估，請依今年情況確認可能性與衝擊。</span><button class="btn" id="rRe">已重新評估</button></div>`:""}
    <div class="r2"><label>可能性${levelSelect("rL",r.l,LIKELIHOOD)}</label><label>衝擊${levelSelect("rI",r.i,IMPACT)}</label><div class="rscore" id="rS"></div></div>
    <h3 class="rstep" style="margin-top:16px"><span>3</span>處理（6.1.3）</h3>
    <p class="note" id="rTreatWait" style="margin:4px 0 0">先評估可能性與衝擊，再決定處理方式。</p>
    <div id="rTreatSec">
    <dl>
      <div><dt>處理方式</dt><dd><select id="rTreat">${TREATMENTS.map(t=>`<option value="${t.v}" ${t.v===r.treat?"selected":""}>${t.label}${TREAT_HINT[t.v]?"："+TREAT_HINT[t.v]:""}</option>`).join("")}</select><div class="saved" id="rTreatHint" style="margin-top:4px"></div></dd></div>
      <div data-show="mitigate"><dt>選定的控制措施</dt><dd id="rCtl"></dd></div>
      <div data-show="mitigate transfer avoid"><dt>處理計畫</dt><dd><textarea id="rPlan" rows="2" placeholder="要做什麼、需要哪些資源">${esc(r.plan)}</textarea></dd></div>
      <div class="r2x" data-show="mitigate transfer avoid"><div><dt>預計完成</dt><dd><input id="rDue" value="${esc(r.due)}" placeholder="例如 2026-12-31 或 2026-12"><div class="saved" id="rDueHint" style="margin-top:4px"></div></dd></div>
        <div><dt>處理狀態</dt><dd><select id="rStat">${RISK_STATUS.map(x=>`<option value="${x}" ${x===(r.status||"")?"selected":""}>${x||"未設定"}</option>`).join("")}</select></dd></div></div>
    </dl>
    <div data-show="mitigate transfer"><h3>處理後的殘餘風險</h3>
    <div class="r2"><label>可能性${levelSelect("rRL",r.rl,LIKELIHOOD)}</label><label>衝擊${levelSelect("rRI",r.ri,IMPACT)}</label><div class="rscore" id="rRS"></div></div></div>
    <label class="rappr" id="rApprRow"><input type="checkbox" id="rAcc2" ${r.accepted?"checked":""}> <span id="rApprText">風險擁有者已核准處理計畫與殘餘風險</span></label>
    </div>
    <div id="rChecks"></div>
    <div style="margin-top:18px;display:flex;gap:8px"><button class="btn danger" id="rDel">刪除這個風險</button></div>
  </aside>`;
  const applied={};   // 這次在詳細頁設為適用的控制措施 → 原本的理由（供復原）
  const refresh=()=>{
    const s=inherentScore(r),rs=residualScore(r),pl=x=>POLICIES.find(y=>y.v===policyOf(x,cur())).label;
    const df=(k,n)=>{const t=((cur().scale||{})[k]||[])[n-1];return n&&t?`${k==="l"?"可能性":"衝擊"} ${n}：${esc(t)}`:""};
    $("#rS").innerHTML=lvlBadge(s)+(s?`<span class="saved">${pl(s)}</span>`:"")+[df("l",r.l),df("i",r.i)].filter(Boolean).map(t=>`<div class="saved sdef">${t}</div>`).join("");
    $("#rRS").innerHTML=lvlBadge(rs)+(rs?`<span class="saved">${pl(rs)}</span>`:"");
    // 依目前的分數與處理方式，只顯示需要填的欄位
    $("#rTreatWait").hidden=!!s;$("#rTreatSec").hidden=!s;
    host.querySelectorAll("[data-show]").forEach(el=>el.hidden=!el.dataset.show.split(" ").includes(r.treat));
    const eff=r.treat==="accept"?s:rs;
    const needAppr=!!r.treat&&r.treat!=="avoid"&&!!eff&&policyOf(eff,cur())==="approve";
    $("#rApprRow").hidden=!(needAppr||r.accepted);
    $("#rApprText").textContent=r.treat==="accept"?"風險擁有者已核准接受此風險":"風險擁有者已核准處理計畫與殘餘風險";
    {const d=planDue(r),h=$("#rDueHint"),bad=r.due&&!/^\d{4}-\d{2}(-\d{2})?$/.test(r.due);
      h.className="saved"+(d&&d.state==="late"?" dlate":d&&d.state==="soon"?" dsoon":"");
      h.textContent=bad?"格式請寫成 2026-12-31 或 2026-12":!d?"":d.state==="late"?`已超過 ${-d.days} 天，請更新進度或調整期限並記錄原因`:d.state==="soon"?(d.days?`還有 ${d.days} 天到期`:"今天到期"):d.state==="nodue"?"建議寫上預計完成日，方便追蹤":`還有 ${d.days} 天`}
    $("#rTreatHint").textContent=!s?"":r.treat?"":`目前 ${s} 分屬「${riskLevel(s,cur()).label}」：${pl(s)}`;
    $("#rTrace").innerHTML=traceHTML(traceChain(cur(),"risk",r.id));
    const cks=riskChecks(cur()).filter(c=>c.rid===r.id);
    const und=cks.filter(c=>c.kind==="undecided").length,nw=cks.filter(c=>c.sev!=="info").length;
    /* 背景的連動檢查會被詳細頁遮住，所以在頂端摘要這個風險的檢查結果，點一下跳到清單 */
    $("#rCkTop").innerHTML=nw?`<button class="ckjump ${cks.some(c=>c.sev==="err")?"err":""}" data-ckjump>連動檢查：${nw} 項待確認<span aria-hidden="true">↓</span></button>`:"";
    const done=Object.keys(applied).filter(c=>ctl(c).app==="Y"&&(r.controls||[]).includes(c));
    $("#rChecks").innerHTML=cks.length||done.length?`<h3 class="ckh">連動檢查</h3>${und>1?`<div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="btn primary" data-dapplyall>全部設為適用（${und}）</button></div>`:""}
      <ul class="cklist" style="margin-top:${und>1?8:6}px">${cks.map(c=>`<li class="ck ${c.sev}"><span class="ckmsg">${esc(c.msg.replace(r.id+(r.title?"「"+r.title+"」":""),"").trim()||c.msg)}</span><span class="ckact">${c.kind==="undecided"?`<button class="btn" data-dapply="${c.code}">設為適用</button>`:""}</span></li>`).join("")}
      ${done.map(c=>`<li class="ck ok"><span class="ckmsg">✓ ${c} ${esc(ANNEX_MAP[c].name)} 已設為適用</span><span class="ckact"><button class="btn" data-dundo="${c}">復原</button></span></li>`).join("")}</ul>`:"";
  };
  const renderCtl=(q="")=>{
    const sel=r.controls||[];
    const sugg=search([r.title,r.threat,r.asset].join(" ")).refs.map(x=>x.code).filter(c=>ANNEX_MAP[c]&&!sel.includes(c)).slice(0,6);
    const nq=norm(q);
    const hits=nq?ANNEX.filter(c=>!sel.includes(c.code)&&norm(c.code+" "+c.name).includes(nq.replace(/^a(?=\d)/,"a."))).slice(0,6).map(c=>c.code):[];
    const addBtn=c=>`<button class="chip" data-addc="${c}">＋ ${c} ${esc(ANNEX_MAP[c].name)}</button>`;
    $("#rCtl").innerHTML=`<div class="rsel">${sel.map(c=>{const a=ctl(c).app;return `<span class="rpick ${a==="N"?"bad":""}"><button class="ref" data-open="${c}"><span class="mono">${c}</span>${esc(ANNEX_MAP[c].name)}</button><span class="saved">${a==="N"?"SoA 不適用":a===""?"SoA 未判定":""}</span><button class="rx" data-rmc="${c}" aria-label="移除 ${c}">×</button></span>`}).join("")||`<span class="saved">尚未選定</span>`}</div>
      ${sugg.length?`<div class="saved" style="margin:8px 0 4px">依描述建議：</div><div class="hints" style="margin:0">${sugg.map(addBtn).join("")}</div>`:""}
      <input id="rcQ" placeholder="輸入編號或名稱加入其他控制措施" value="${esc(q)}" style="width:100%;margin-top:8px" autocomplete="off">
      ${hits.length?`<div class="hints" style="margin:6px 0 0">${hits.map(addBtn).join("")}</div>`:""}`;
    const qi=$("#rcQ");qi.addEventListener("input",()=>{const pos=qi.selectionStart;renderCtl(qi.value);const n=$("#rcQ");n.focus();n.setSelectionRange(pos,pos)});
  };
  // 詳細頁開著時，背景的風險表與矩陣同步更新
  let bgPending=false;
  const bg=()=>{if(bgPending||tab!=="risks")return;bgPending=true;requestAnimationFrame(()=>{bgPending=false;renderRisks()})};
  const set=(f,v)=>{if(r[f]===v)return;r[f]=v;touchRisk();refresh();bg()};
  [["rTitle","title"],["rAsset","asset"],["rThreat","threat"],["rVuln","vuln"],["rExist","existing"],["rOwner","owner"],["rPlan","plan"],["rDue","due"]].forEach(([id,f])=>$("#"+id).addEventListener("input",e=>set(f,e.target.value)));
  const reDone=()=>{if(!r.reassess)return;delete r.reassess;touchRisk();const b=$("#rReBox");if(b)b.remove()};
  [["rL","l"],["rI","i"],["rRL","rl"],["rRI","ri"]].forEach(([id,f])=>$("#"+id).addEventListener("change",e=>{set(f,Number(e.target.value));if(f==="l"||f==="i")reDone()}));
  const rb=$("#rRe");if(rb)rb.addEventListener("click",reDone);
  $("#rTreat").addEventListener("change",e=>set("treat",e.target.value));
  $("#rStat").addEventListener("change",e=>set("status",e.target.value));
  $("#rAcc2").addEventListener("change",e=>set("accepted",e.target.checked));
  host.querySelectorAll("[data-cia]").forEach(b=>b.addEventListener("change",()=>set("cia",[...host.querySelectorAll("[data-cia]:checked")].map(x=>x.dataset.cia).join(""))));
  $("#rTitle").addEventListener("change",()=>renderCtl($("#rcQ")?$("#rcQ").value:""));
  $("#rThreat").addEventListener("change",()=>renderCtl($("#rcQ")?$("#rcQ").value:""));
  $("#rCtl").addEventListener("click",e=>{
    const a=e.target.closest("[data-addc]"),x=e.target.closest("[data-rmc]");
    if(a){r.controls=[...(r.controls||[]),a.dataset.addc];touchRisk();renderCtl("");refresh()}
    if(x){r.controls=r.controls.filter(c=>c!==x.dataset.rmc);touchRisk();renderCtl($("#rcQ").value);refresh()}
  });
  $("#rDel").addEventListener("click",()=>deleteRisk(r.id));
  /* 連動檢查：在詳細頁直接設為適用，設好的項目留在清單上並可復原 */
  const applyOne=code=>{const v=ctl(code);if(v.app!=="")return false;applied[code]=v.reason;recentApplied().add(code);setField(code,"app","Y",{silent:true});
    if(!splitReasons(v.reason).includes(RISK_REASON))setField(code,"reason",[...splitReasons(v.reason),RISK_REASON].join(SEP),{silent:true});return true};
  const afterApply=()=>{renderCtl($("#rcQ")?$("#rcQ").value:"");refresh();if(tab==="risks")renderRisks();else render()};
  $("#rCkTop").addEventListener("click",e=>{if(e.target.closest("[data-ckjump]"))$("#rChecks").scrollIntoView({behavior:"smooth",block:"start"})});
  $("#rChecks").addEventListener("click",e=>{
    const one=e.target.closest("[data-dapply]"),all=e.target.closest("[data-dapplyall]"),un=e.target.closest("[data-dundo]");
    if(one){if(applyOne(one.dataset.dapply))toast(`${one.dataset.dapply} 已設為適用（依風險評鑑結果）。${NEED_TXT}`);afterApply()}
    if(all){const codes=[...new Set(riskChecks(cur()).filter(c=>c.rid===r.id&&c.kind==="undecided").map(c=>c.code))];const n=codes.filter(applyOne).length;if(n)toast(`${n} 項已設為適用（依風險評鑑結果）。${NEED_TXT}`);afterApply()}
    if(un){const c=un.dataset.dundo;setField(c,"reason",applied[c]||"",{silent:true});setField(c,"app","",{silent:true});delete applied[c];recentApplied().delete(c);toast(`${c} 已復原為未判定`);afterApply()}
  });
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  renderCtl();refresh();
  if(!r.title)$("#rTitle").focus();else host.querySelector(".x").focus();
}

/* 風險準則設定：預設組合或自訂 2–4 個等級 */
function openCriteriaDrawer(){
  const p=cur();let lv=riskCriteria(p).levels.map(l=>({label:l.label,max:l.max,policy:l.policy}));
  const sc=JSON.parse(JSON.stringify(sanitizeScale(p.scale)||{l:["","","","",""],i:["","","","",""]}));
  const host=$("#drawerHost");
  const draw=()=>{
    const c=sanitizeCriteria({levels:lv});
    const err=c?"":lv.length<2||lv.length>4?"等級需為 2–4 個":lv.some(l=>!l.label.trim())?"每個等級都要有名稱":"分數上限需由小到大，最後一級為 25";
    host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="風險準則">
      <button class="btn x" data-close>關閉</button>
      <div class="code">條款 6.1.2 a</div><h2>風險評鑑準則</h2>
      <p class="lede">風險分數 = 可能性 × 衝擊（1–25）。設定每個等級的分數上限與處理原則，連動檢查會依此判斷是否需要處理或核准。準則應經管理階層核准。</p>
      ${p.criteriaOk?"":`<p class="warnhint" style="margin:0 0 10px">目前是新專案帶入的預設準則。確認符合組織可接受的風險程度（必要時調整）後按「確認並套用」，路線圖才會標為完成。</p>`}
      <label style="display:grid;gap:4px;font-size:13px;color:var(--muted)">套用預設組合<select id="cPreset"><option value="">（自訂）</option>${Object.entries(CRITERIA_PRESETS).map(([k,x])=>`<option value="${k}">${x.label}</option>`).join("")}</select></label>
      <table class="crit"><thead><tr><th>等級名稱</th><th>分數範圍</th><th>處理原則</th><th></th></tr></thead><tbody>
      ${lv.map((l,k)=>`<tr><td><input data-k="${k}" data-f="label" value="${esc(l.label)}" maxlength="10"></td>
        <td class="mono">${k?(Number(lv[k-1].max)+1):1}–${k===lv.length-1?`25`:`<input data-k="${k}" data-f="max" type="number" min="1" max="24" value="${l.max}" style="width:64px">`}</td>
        <td><select data-k="${k}" data-f="policy">${POLICIES.map(x=>`<option value="${x.v}" ${x.v===l.policy?"selected":""}>${x.short}</option>`).join("")}</select></td>
        <td>${lv.length>2?`<button class="btn" data-del="${k}" aria-label="刪除此等級">刪除</button>`:""}</td></tr>`).join("")}
      </tbody></table>
      ${lv.length<4?`<button class="btn" id="cAdd">＋ 增加等級</button>`:""}
      <p class="${err?"warnhint":"note"}" style="margin-top:12px">${err||"預覽："+esc(criteriaText({criteria:c}))}</p>
      <h3 style="margin-top:18px">可能性與衝擊的定義</h3>
      <p class="note" style="margin:0 0 8px">寫下每一級代表什麼，不同的人評分才會一致。建議用組織自己的頻率、金額與中斷時間；衝擊可同時考量財務、營運、法規、商譽，取最嚴重的一項。</p>
      <table class="crit scale"><thead><tr><th>等級</th><th>可能性</th><th>衝擊</th></tr></thead><tbody>
      ${[1,2,3,4,5].map(n=>`<tr><td class="mono">${n}</td>
        <td><label class="sclab">${LIKELIHOOD[n]}<textarea rows="2" data-sc="l" data-n="${n-1}" placeholder="${esc(SCALE_REF.l[n-1])}">${esc(sc.l[n-1])}</textarea></label></td>
        <td><label class="sclab">${IMPACT[n]}<textarea rows="2" data-sc="i" data-n="${n-1}" placeholder="${esc(SCALE_REF.i[n-1])}">${esc(sc.i[n-1])}</textarea></label></td></tr>`).join("")}
      </tbody></table>
      <button class="btn" id="cRef" style="margin-top:8px">填入參考定義</button><span class="note" style="margin-left:8px">只填空白的欄位，填入後請改成組織的數字</span>
      <div style="display:flex;gap:8px;margin-top:14px"><button class="btn primary" id="cSave" ${c?"":"disabled"}>${p.criteriaOk?"套用":"確認並套用"}</button><button class="btn" data-close>取消</button></div>
    </aside>`;
    host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
    $("#cPreset").addEventListener("change",e=>{if(e.target.value){lv=presetCriteria(e.target.value).levels;draw()}});
    host.querySelectorAll("[data-sc]").forEach(el=>el.addEventListener("input",()=>{sc[el.dataset.sc][+el.dataset.n]=el.value}));
    $("#cRef").addEventListener("click",()=>{["l","i"].forEach(k=>sc[k]=sc[k].map((v,n)=>v.trim()?v:SCALE_REF[k][n]));draw()});
    host.querySelectorAll("tbody [data-f]").forEach(el=>el.addEventListener("change",()=>{const l=lv[+el.dataset.k];
      l[el.dataset.f]=el.dataset.f==="max"?Number(el.value):el.value;if(el.dataset.f!=="label")draw()}));
    host.querySelectorAll("tbody [data-f=label]").forEach(el=>el.addEventListener("input",()=>{lv[+el.dataset.k].label=el.value}));
    host.querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{lv.splice(+b.dataset.del,1);lv[lv.length-1].max=25;draw()}));
    const add=$("#cAdd");if(add)add.addEventListener("click",()=>{const last=lv[lv.length-1],prev=lv.length>1?lv[lv.length-2].max:0;
      last.max=Math.min(24,Math.max(prev+1,Math.round((prev+25)/2)));lv.push({label:"新等級",max:25,policy:"treat"});draw()});
    $("#cSave").addEventListener("click",()=>{const c=sanitizeCriteria({levels:lv});if(!c)return;p.criteria=c;p.criteriaOk=true;const s2=sanitizeScale(sc);if(s2)p.scale=s2;else delete p.scale;touchRisk();closeDrawer();toast("已套用風險準則："+criteriaText(p))});
  };
  draw();
}
