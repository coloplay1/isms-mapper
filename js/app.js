/* ISMS 條款對照台：畫面、事件與儲存
   以一般 <script> 載入（非 ES module），讓使用者直接用瀏覽器開啟本機檔案也能運作。
   各檔頂層宣告共用同一個全域範圍，載入順序見 index.html。 */
"use strict";

function toggleFocus(code,silent){
  const p=cur();if(!p)return;const was=!!FM[code];
  const on=new Set(p.focusOn||[]),off=new Set(p.focusOff||[]),base=baseFocus(p);
  if(FM[code]){ if(on.has(code))on.delete(code); else if(base[code])off.add(code); }
  else { if(off.has(code))off.delete(code); else on.add(code); }
  p.focusOn=[...on];p.focusOff=[...off];
  logChange(code,"focus",was,!was);save();refreshFocus();
  if(!silent)undoToast(FM[code]?`已將 ${code} 標為重點`:`已取消 ${code} 的重點標示`,()=>toggleFocus(code,true));
  if($("#drawerHost").innerHTML)openDrawer(code,!!lastList);
  if(tab==="annex")renderAnnexRows();
  else if(tab==="overview")renderOverview();
}
function resetFocus(){const p=cur();if(!p)return;p.focusOn=[];p.focusOff=[];save();refreshFocus();render();toast("已恢復預設建議")}
document.addEventListener("click",e=>{const t=e.target.closest("[data-ftoggle]");if(t){e.preventDefault();e.stopPropagation();toggleFocus(t.dataset.ftoggle)}
  if(e.target.closest("[data-freset]"))resetFocus()},true);
let FM={},NAC={},RBC={};   // 建議重點、可能不適用、控制措施 → 風險編號（render 時更新）
function refreshFocus(){const p=cur();FM=focusMap(p);NAC=naCandidates(p);RBC=risksByControl(p)}
function featureChips(selected,name){
  return FEATURES.map(f=>`<label class="fchip"><input type="checkbox" name="${name}" value="${f.id}" ${selected.includes(f.id)?"checked":""}><span>${esc(f.label)}</span></label>`).join("");
}
function industryOptions(sel){return INDUSTRIES.map(i=>`<option value="${i.id}" ${i.id===sel?"selected":""}>${esc(i.label)}</option>`).join("")}
function wireIndustry(root,selId,name,countId){
  const sel=root.querySelector("#"+selId);
  const upd=()=>{if(!countId)return;const fs=[...root.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
    const n=Object.keys(focusMap({features:fs})).length;const el=root.querySelector("#"+countId);if(el)el.textContent=n?`會標示 ${n} 項建議重點`:"不選也可以，之後在「專案管理」修改"};
  sel.addEventListener("change",()=>{const ind=INDUSTRY_MAP[sel.value];root.querySelectorAll(`input[name="${name}"]`).forEach(cb=>cb.checked=ind.features.includes(cb.value));upd()});
  root.querySelectorAll(`input[name="${name}"]`).forEach(cb=>cb.addEventListener("change",upd));upd();
}
const readFeatures=(root,name)=>[...root.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);


/* ================= STATE & STORAGE ================= */
const KEY = "isms-mapper-v1";
let storeOK = true;
const OLD_SAMPLE_NAME="範例：示範科技股份有限公司（示範資料）";
function load(){
  try{
    const raw = localStorage.getItem(KEY);
    if(raw){const s=JSON.parse(raw);
      if(s&&s.projects){
        // 舊版自動產生的範例改由內建範例提供，不再放在「我的專案」
        Object.values(s.projects).forEach(p=>{if(p.name===OLD_SAMPLE_NAME)delete s.projects[p.id]});
        return {activeId:s.activeId&&s.projects[s.activeId]?s.activeId:null,projects:s.projects};
      }}
  }catch(e){storeOK=false}
  return {activeId:null,projects:{}};
}
let S = load();
let lastSaved = null;
function save(){
  const p = cur(); if(p&&!p.sample) p.updated = Date.now();
  try{localStorage.setItem(KEY,JSON.stringify(S));lastSaved=new Date();storeOK=true}
  catch(e){storeOK=false}
  renderSaved();
}
let saveTimer=null;
function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,300)}
/* 已封存（唯讀）的專案：開啟時改用一份工作副本，可以查看、篩選、匯出，修改不會寫回原專案 */
const RO_COPY=Object.create(null);
function cur(){if(isSample(S.activeId))return SAMPLES[S.activeId];const p=S.projects[S.activeId];if(!p)return null;
  if(!p.archived)return p;return RO_COPY[p.id]||(RO_COPY[p.id]=JSON.parse(JSON.stringify(p)))}
function savedCur(){const p=S.projects[S.activeId];return p&&p.archived?p:cur()}   // 匯出用：封存專案一律匯出已儲存的內容
function setArchived(id,on){const p=S.projects[id];if(!p)return;p.archived=!!on;delete RO_COPY[id];save();resetBuilt();render();
  toast(on?`已封存「${p.name}」：之後只能查看與匯出，修改不會儲存`:`已解除封存「${p.name}」，可以繼續編輯`)}
function ctl(code){const p=cur();if(!p)return {app:"",status:0,owner:"",evidence:"",reason:""};return p.controls[code]||(p.controls[code]={app:"",status:0,owner:"",evidence:"",reason:""})}
function cls(code){const p=cur();if(!p)return {status:0,owner:"",evidence:""};return p.clauses[code]||(p.clauses[code]={status:0,owner:"",evidence:""})}
function newProject(name,org,scope,start,industry,features){roadSel=null;
  const p=blankProject(name||"未命名專案",org);p.scope=scope||"";p.industry=industry||"";p.features=features||[];p.people=[];p.risks=[];p.criteria=presetCriteria("four");p.criteriaOk=false;p.doc=sanitizeDoc({});
  if(start==="all")ANNEX.forEach(c=>p.controls[c.code]={app:"Y",status:0,owner:"",evidence:"",reason:""});
  S.projects[p.id]=p;S.activeId=p.id;save();resetBuilt();ensurePersist();return p;
}
/* 預覽範例前開著的專案，結束預覽時回到這裡 */
let previewFrom=null;
function endPreview(){
  const sid=S.activeId;if(!isSample(sid))return;
  copying=false;resetSample(sid);
  const back=previewFrom&&S.projects[previewFrom]?previewFrom:null;previewFrom=null;
  S.activeId=back;save();resetBuilt();tab=back?"overview":"home";render();window.scrollTo(0,0);
  toast(back?`已結束預覽，回到「${S.projects[back].name}」`:"已結束預覽");
}
function openProject(id,toTab){roadSel=null;if(isSample(id)&&!isSample(S.activeId))previewFrom=S.activeId;
  else if(isSample(id)&&isSample(S.activeId)&&id!==S.activeId)resetSample(S.activeId);
  else if(!isSample(id))previewFrom=null;
  copying=false;const sd=SAMPLE_DEFS.find(d=>d.id===id);if(sd)sampleInd=sd.ind;editingId=null;S.activeId=id;pendingDelete=null;save();resetBuilt();tab=toTab||"overview";render();window.scrollTo(0,0)}
let copying=false;
function copySample(name){
  const sp=cur(); if(!sp||!sp.sample)return;
  copying=false;
  const p=JSON.parse(JSON.stringify(sp)); p.id=uid(); delete p.sample; delete p.stage; p.log=[];
  p.name=(typeof name==="string"&&name.trim())||sp.org+"（由範例建立）"; p.created=p.updated=Date.now();
  S.projects[p.id]=p; S.activeId=p.id; save(); resetSample(sp.id); resetBuilt(); render(); toast("已建立專案："+p.name);
}

/* 專案清單列：開啟、重新命名、刪除（首頁與專案頁共用） */
let editingId=null;
function projRows(list,ctx){
  return `<div class="plist" data-plist="${ctx}">${list.map(p=>{
    const st=sampleStats(p), isCur=p.id===S.activeId;
    const meta=editingId===p.id
      ?`<div class="meta" style="display:flex;gap:6px;flex-wrap:wrap;flex:1"><input data-rename-in="${p.id}" value="${esc(p.name)}" aria-label="專案名稱" style="flex:1 1 180px"><button class="btn primary" data-pact="rsave" data-id="${p.id}">儲存</button><button class="btn" data-pact="rcancel">取消</button></div>`
      :`<div class="meta"><b>${esc(p.name)}${p.archived?`<span class="tag" style="margin-left:8px;vertical-align:2px">已封存</span>`:""}</b><small>${p.org?esc(p.org)+"・":""}最後修改 ${fmtDate(p.updated)}・已實施 ${st.impl}%${isCur?"・目前專案":""}</small></div>`;
    const acts=editingId===p.id?"":pendingDelete===p.id
      ?`<span class="saved">刪除後無法復原</span><button class="btn danger" data-pact="del2" data-id="${p.id}">確認刪除</button><button class="btn" data-pact="dcancel">取消</button>`
      :`<button class="btn ${isCur&&ctx==="home"?"primary":""}" data-pact="open" data-id="${p.id}">${isCur?"繼續":"開啟"}</button><button class="btn" data-pact="rename" data-id="${p.id}">重新命名</button><button class="btn" data-pact="del" data-id="${p.id}">刪除</button>`;
    return `<div class="prow ${isCur?"active":""}">${meta}${acts?`<div class="pacts">${acts}</div>`:""}</div>`}).join("")}</div>`;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-arch]");if(!b||!S.projects[S.activeId])return;setArchived(S.activeId,b.dataset.arch==="1")});
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-pact]"); if(!b)return;
  const a=b.dataset.pact, id=b.dataset.id;
  if(a==="open"){editingId=null;openProject(id);return}
  if(a==="rename"){editingId=id;pendingDelete=null}
  if(a==="rcancel"||a==="dcancel"){editingId=null;pendingDelete=null}
  if(a==="rsave"){const inp=document.querySelector(`[data-rename-in="${id}"]`);const n=inp&&inp.value.trim();
    if(!n){toast("專案名稱不能空白");return}
    S.projects[id].name=n;S.projects[id].updated=Date.now();delete RO_COPY[id];editingId=null;save();toast("已重新命名")}
  if(a==="del"){pendingDelete=id;editingId=null}
  if(a==="del2"){const n=S.projects[id]&&S.projects[id].name;delete S.projects[id];delete RO_COPY[id];pendingDelete=null;if(S.activeId===id)S.activeId=null;save();resetBuilt();toast("已刪除："+n)}
  render();
  if(a==="rename"){const inp=document.querySelector(`[data-rename-in="${id}"]`);if(inp){inp.focus();inp.select()}}
});
document.addEventListener("keydown",e=>{const inp=e.target.closest&&e.target.closest("[data-rename-in]");if(!inp)return;
  if(e.key==="Enter"){e.preventDefault();inp.parentElement.querySelector('[data-pact="rsave"]').click()}
  if(e.key==="Escape"){e.stopPropagation();editingId=null;render()}});

/* ================= HELPERS ================= */
const $=(s,r=document)=>r.querySelector(s);
function lvlColor(v){return `var(--s${v})`}
function toast(msg){const t=document.createElement("div");t.className="toast";t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)}
function fmtTime(d){return d.toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"})}
function fmtDate(ts){return new Date(ts).toLocaleDateString("zh-TW")}
function renderBackupBanner(){
  const b=$("#backupBanner"),p=cur();if(!b)return;
  if(!backupDue(p)){b.hidden=true;return}
  const last=p.lastBackupAt?`上次備份是 ${fmtDate(p.lastBackupAt)}`:"這個專案還沒有備份過";
  b.hidden=false;
  b.innerHTML=`<span class="msg"><b>建議備份</b>：${last}，之後已有 ${p.changesSinceBackup} 筆修改。資料只存在這個瀏覽器，清除瀏覽資料或換電腦就會消失。</span>
    <button class="btn primary" id="bkNow">匯出專案檔</button><button class="btn" id="bkLater">明天再提醒</button>`;
  $("#bkNow").addEventListener("click",exportJSON);
  $("#bkLater").addEventListener("click",()=>{p.backupSnoozeUntil=Date.now()+864e5;save();renderBackupBanner()});
}
/* 向瀏覽器申請持久儲存，降低被自動清除的機率 */
let persistState="unknown";
async function ensurePersist(){
  try{ if(!navigator.storage||!navigator.storage.persist)return;
    persistState=(await navigator.storage.persisted())?"yes":((await navigator.storage.persist())?"yes":"no");
  }catch(e){persistState="unknown"}
}
async function storageInfo(){
  let usage="";try{ if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();usage=`已使用約 ${(e.usage/1024).toFixed(0)} KB`}}catch(e){}
  let local=0;try{local=(localStorage.getItem(KEY)||"").length*2}catch(e){}
  return {usage,local:(local/1024).toFixed(0)};
}
function renderSaved(){
  const p=cur();
  $("#savedAt").classList.toggle("isSample",!!(p&&p.sample));
  $("#savedAt").textContent = p&&p.sample ? "範例：修改不會儲存" : !storeOK ? "無法自動儲存" : !p ? "" : (lastSaved?`已自動儲存 ${fmtTime(lastSaved)}`:"自動儲存已開啟");
  $("#storeBanner").hidden = storeOK;
  renderBackupBanner();
}
function refLabel(code){
  if(ANNEX_MAP[code]) return {code, name:ANNEX_MAP[code].name, kind:"annex"};
  if(CLAUSE_MAP[code]) return {code:"第 "+code+" 條", raw:code, name:CLAUSE_MAP[code].name, kind:"clause"};
  return {code,name:"",kind:"?"};
}
function refStatus(code){
  if(ANNEX_MAP[code]){const c=ctl(code);return c.app==="N"?"na":c.status}
  if(CLAUSE_MAP[code]) return cls(code).status;
  return 0;
}
function refChip(code){
  const r=refLabel(code), st=refStatus(code);
  const dot = st==="na"?`<span class="dot na"></span>`:`<span class="dot" style="background:${lvlColor(st)}"></span>`;
  return `<button class="ref" data-open="${esc(code)}">${dot}<span class="mono">${esc(r.code)}</span>${esc(r.name)}</button>`;
}

/* ================= DOWNLOADS ================= */
const dlReady = (window.claude && typeof window.claude.use==="function") ? window.claude.use("downloads").catch(()=>null) : Promise.resolve(null);
async function saveFile(filename, data, mime){
  const dl = await dlReady;
  if(dl){
    try{await dl.save({filename,data});toast("已匯出 "+filename);}
    catch(e){toast(e&&e.code==="declined"?"已取消匯出":"這個檢視中無法匯出檔案");}
    return;
  }
  const blob = data instanceof Blob?data:new Blob([data],{type:mime});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast("已匯出 "+filename);
}
/* kind：audit＝稽核用 SoA（精簡 8 欄＋公式統計）；其他＝完整工作底稿 */
function exportExcel(kind){
  refreshFocus();
  if(typeof writeXlsxFile!=="function"){toast("Excel 元件沒有載入，請確認 vendor/write-excel-file.min.js 存在");return}
  const p=savedCur(),audit=kind==="audit";
  writeXlsxFile(audit?buildAuditWorkbook(p):buildWorkbook(p)).toBlob()
    .then(blob=>{if(!p.sample&&!p.archived){p.lastExcelAt=Date.now();save();if(tab==="risks")renderRisks()}return blob})
    .then(blob=>saveFile(`${audit?"SoA_稽核用":"ISMS工作底稿"}_${safeName(p.name)}_${new Date().toISOString().slice(0,10)}.xlsx`,blob,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
    .catch(err=>{console.error(err);toast("Excel 產生失敗："+(err&&err.message||err))});
}
/* 從 Excel（本工具範本、匯出檔，或欄位名稱相近的自訂 SoA／風險表）建立新專案 */
async function importExcelFile(f){
  if(typeof readXlsxFile!=="function"){toast("Excel 讀取元件沒有載入，請確認 vendor/read-excel-file.min.js 存在");return}
  if(f.size>MAX_IMPORT_BYTES){toast("檔案超過 5 MB");return}
  try{
    const sheets=await readXlsxFile(f);
    const {raw,report}=importWorkbook(sheets,{name:f.name.replace(/\.xlsx$/i,"")});
    raw.name=raw.projName||raw.org||raw.name;   // 本工具匯出的檔案保留原專案名稱，其他檔案用組織名稱
    const p=sanitizeProject(raw);
    S.projects[p.id]=p;S.activeId=p.id;save();resetBuilt();tab="overview";render();window.scrollTo(0,0);
    showImportReport(p,report);
  }catch(err){
    // 本工具丟出的錯誤是中文說明；元件丟出的（例如不是 xlsx）改成一般說明
    const msg=err&&/[\u4e00-\u9fff]/.test(err.message)?err.message:"檔案不是有效的 Excel（.xlsx）檔，或已損毀";
    toast("無法匯入："+msg)}
}
function showImportReport(p,rep){
  const n=riskChecks(p).filter(c=>c.sev!=="info").length;
  $("#drawerHost").innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="匯入結果">
    <button class="btn x" data-close>關閉</button>
    <div class="code">Excel 匯入完成</div><h2>${esc(p.name)}</h2>
    <ul class="kvlist" style="margin-top:14px">
      <li><span>讀取的工作表</span><b>${esc(rep.sheets.join("、")||"—")}</b></li>
      <li><span>控制措施</span><b>${rep.controls} 項</b></li>
      <li><span>風險</span><b>${rep.risks} 項</b></li>${rep.actions?`<li><span>改善事項</span><b>${rep.actions} 項</b></li>`:""}
      <li><span>條款 4–10</span><b>${rep.clauses} 條</b></li>
      <li><span>風險準則</span><b>${rep.criteria?"已匯入":"未找到，使用預設四級"}</b></li>
      <li><span>連動檢查</span><b>${n?n+" 項待確認":"沒有發現不一致"}</b></li>
    </ul>
    <p class="note" style="margin-top:10px">${esc(criteriaText(p))}</p>
    ${(rep.columns||[]).length?`<details class="colmap" ${(rep.columns||[]).some(c=>c.missing.length)?"open":""}><summary>欄位對應（${rep.columns.length} 張表）<span class="note">確認 Excel 的欄位有沒有對到正確的地方</span></summary>
      ${rep.columns.map(c=>`<div class="cmsheet"><b>${esc(c.sheet)}</b><span class="note">當成${esc(c.kind)}讀取</span>
        <ul>${c.mapped.map(x=>`<li><span>${esc(x.from)}</span><span aria-hidden="true">→</span><b>${esc(x.to)}</b></li>`).join("")}</ul>
        ${c.missing.length?`<p class="warnhint">沒找到：${c.missing.map(esc).join("、")}。如果原檔有這些資料，把欄名改成範本上的名稱再匯入一次。</p>`:""}
        ${c.ignored.length?`<p class="note">未使用的欄位：${c.ignored.map(esc).join("、")}</p>`:""}</div>`).join("")}
      <p class="note">欄名不同時，對照<a href="${TPL_BASE}isms-soa-risk-template.xlsx" download>空白範本</a>的欄位名稱修改後重新匯入即可。</p>
    </details>`:""}
    ${rep.warnings.length?`<h3 style="margin-top:16px">注意事項（${rep.warnings.length}）</h3><ul class="cklist">${rep.warnings.map(w=>`<li class="ck warn"><span class="ckmsg">${esc(w)}</span></li>`).join("")}</ul>`:""}
    <div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">${p.risks.length?`<button class="btn primary" id="irRisk">查看風險評鑑</button>`:""}<button class="btn" id="irAnnex">查看附錄 A</button></div>
  </aside>`;
  const host=$("#drawerHost");
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  const go=t=>{host.innerHTML="";tab=t;render();window.scrollTo(0,0)};
  const a=$("#irRisk");if(a)a.addEventListener("click",()=>go("risks"));
  $("#irAnnex").addEventListener("click",()=>go("annex"));
}
/* 範本檔的位置；預覽環境不能存放 Office 檔時，建置時改成網站的完整網址 */
const TPL_BASE="templates/";
function exportJSON(){
  const p=savedCur();
  if(!p.sample){p.lastBackupAt=Date.now();p.changesSinceBackup=0;p.backupSnoozeUntil=0;save();renderBackupBanner()}
  saveFile(`ISMS專案_${safeName(p.name)}.json`,JSON.stringify({app:"isms-mapper",version:1,project:p},null,2),"application/json");
}


/* ================= VIEWS ================= */
let tab="overview";
const filt={theme:"all",status:"all",q:"",lc:""};
let searchQ="";

const NEEDS_PROJECT=new Set(["overview","risks","annex","clauses","audit","improve"]);
let renderedTab=null;
function render(){
  // 換到別的分頁時，關掉還開著的右側詳細頁（例如在寬螢幕點了數字卡或選單）
  if(renderedTab!==null&&tab!==renderedTab&&$("#drawerHost").innerHTML){$("#drawerHost").innerHTML="";drawerTrail=[];drawerCode=null;riskDrawerId=null;lastList=null}
  renderedTab=tab;
  if(!document.getElementById("view-"+tab))tab="overview";   // 已移除的分頁（例如舊版的路線圖）
  if(!cur()&&NEEDS_PROJECT.has(tab))tab="home";
  refreshFocus();refreshOwnerList();personEdit=personDel=null;
  renderProjSel(); renderSaved(); renderSampleBanner();
  const fg=$("#footGuide");if(fg)fg.hidden=tab==="home";
  const fv=$("#footVer");if(fv&&!fv.dataset.v){const m=(document.querySelector('script[src*="js/app.js"]')||{}).src?.match(/[?&]v=([\d.]+)/);if(m){fv.dataset.v=m[1];fv.textContent=`版本 ${m[1]}｜更新紀錄`}}   // 版本號取自載入網址，不另外維護   // 首頁已有使用指南連結，頁尾不重複
  document.querySelectorAll("#tabs button").forEach(b=>{b.setAttribute("aria-selected",b.dataset.tab===tab);
    b.setAttribute("aria-disabled",!cur()&&NEEDS_PROJECT.has(b.dataset.tab))});
  updateNavBadges();
  ["home","overview","search","risks","annex","clauses","audit","improve","docs","projects"].forEach(v=>$("#view-"+v).hidden=v!==tab);
  ({home:renderHome,overview:renderOverview,search:renderSearch,risks:renderRisks,annex:renderAnnex,docs:renderDocs,clauses:renderClauses,audit:renderAudit,improve:renderImprove,projects:renderProjects})[tab]();
}
function renderProjSel(){
  const sel=$("#projSel");
  const mine=Object.values(S.projects).sort((a,b)=>b.updated-a.updated);
  // 第一次來（沒有自己的專案、也沒在預覽範例）時不顯示專案選單，避免一進來就看到「尚未開啟專案」
  const show=mine.length>0||!!cur();sel.hidden=!show;const lb=document.querySelector('label[for="projSel"]');if(lb)lb.hidden=!show;const pb=sel.closest(".proj");if(pb)pb.hidden=!show;
  sel.innerHTML=(cur()?"":`<option value="" selected>尚未開啟專案</option>`)+
    (mine.length?`<optgroup label="我的專案">${mine.map(p=>`<option value="${p.id}" ${p.id===S.activeId?"selected":""}>${esc(p.name)}</option>`).join("")}</optgroup>`:"")+
    `<optgroup label="範例：${esc(INDUSTRY_MAP[sampleInd].label)}（不會儲存）">${[...samplesOf(sampleInd),...SAMPLE_DEFS.filter(d=>d.id===S.activeId&&d.ind!==sampleInd)].map(d=>`<option value="${d.id}" ${d.id===S.activeId?"selected":""}>${esc(d.stage)}：${esc(d.name)}</option>`).join("")}</optgroup>`;
}
function renderSampleBanner(){
  const p=cur(), b=$("#sampleBanner");
  if(p&&p.archived&&!p.sample&&tab!=="home"){b.hidden=false;
    b.innerHTML=`<span class="msg">「${esc(p.name)}」已封存（唯讀）：可以查看與匯出，修改不會儲存。</span><button class="btn" id="sbUnarch">解除封存</button>`;
    $("#sbUnarch").addEventListener("click",()=>setArchived(p.id,false));return}
  if(!p||!p.sample||tab==="home"){b.hidden=true;return}
  b.hidden=false;
  b.innerHTML=`<span class="msg">正在預覽範例「${esc(p.org)}」（${esc(p.stage)}）。可以隨意操作，修改不會儲存。</span>
    <button class="btn primary" id="sbCopy">以此範例建立我的專案</button><button class="btn" id="sbEnd">結束預覽</button>`;
  if(copying){b.innerHTML=`<span class="msg">為新專案取個名字，範例目前的內容會一起複製過去。</span>
    <input id="sbName" value="${esc(p.org)}（由範例建立）" aria-label="新專案名稱" style="flex:1 1 220px">
    <button class="btn primary" id="sbDo">建立</button><button class="btn" id="sbCancel">取消</button>`;
    const go=()=>copySample($("#sbName").value);
    $("#sbDo").addEventListener("click",go);
    $("#sbName").addEventListener("keydown",e=>{if(e.key==="Enter")go();if(e.key==="Escape"){copying=false;renderSampleBanner()}});
    $("#sbCancel").addEventListener("click",()=>{copying=false;renderSampleBanner()});
    const n=$("#sbName");n.focus();n.select();return}
  $("#sbCopy").addEventListener("click",()=>{copying=true;renderSampleBanner()});
  $("#sbEnd").addEventListener("click",endPreview);
}
function sampleStats(p){
  const vs=ANNEX.map(c=>p.controls[c.code]||{app:""});
  const app=vs.filter(v=>v.app==="Y");
  const t={s0:0,s1:0,s2:0,s3:0,undec:0,na:0};vs.forEach(v=>t[v.app==="N"?"na":v.app===""?"undec":"s"+v.status]++);
  return {t,undec:t.undec,impl:app.length?Math.round(app.filter(v=>v.status>=2).length/app.length*100):0,evid:t.s3};
}
/* 使用指南的網址帶上目前版本號，更新 PDF 後瀏覽器不會沿用舊的快取 */
const GUIDE_URL="docs/user-guide.pdf"+((((document.querySelector('script[src*="js/app.js"]')||{}).src||"").match(/\?v=[\w.]+/)||[""])[0]);
let homePick=null;   // 首頁三選一目前的選項（null＝依有無專案決定）
function renderHome(){
  const mine=Object.values(S.projects).sort((a,b)=>b.updated-a.updated);
  const nDocs=DOCS.filter(d=>d.status!=="planned").length;
  const start=(id,icon,t,d,extra="")=>`<div class="start" ${id?`id="${id}"`:""}><span class="sicon" aria-hidden="true">${icon}</span><div><h3>${t}</h3><p>${d}</p>${extra}</div></div>`;
  // 首頁三選一：先看範例／建立專案／匯入既有資料；沒有專案時預設看範例
  const pick=homePick||(mine.length?"create":"look");
  const PICKS=[["look","▶","先看範例公司怎麼做","選產業，看虛構公司從導入初期到驗證前的樣子"],["create","＋","開始導入我們公司","建立專案，照「下一步建議」逐步完成"],["import","⇪","我已經有 SoA 或風險表","匯入 Excel 或專案檔，自動檢查缺漏"]];
  $("#view-home").innerHTML=`<div class="home2">
    ${mine.length?`<section><div class="secthead"><h3>我的專案</h3><span class="note">${mine.length} 個，依最近修改排序</span></div>${projRows(mine,"home")}</section>`:""}
    <section class="intro">
      <h2>${mine.length?"還想做什麼？":"你想先做什麼？"}</h2>
      <p class="note" style="margin:0">依 ISO/IEC 27001:2022，把日常工作對應到條款、完成風險評鑑與適用性聲明（SoA）。資料只存在這個瀏覽器，不會上傳。</p>
      <div class="pick3" role="tablist" aria-label="開始方式">${PICKS.map(([k,ic,t,d])=>`<button role="tab" id="pk-${k}" data-hpick="${k}" aria-selected="${k===pick}" aria-controls="pp-${k}" class="${k===pick?"on":""}"><span class="pi" aria-hidden="true">${ic}</span><b>${t}</b><small>${d}</small></button>`).join("")}</div>
      <div class="pickpanel">
      <div id="pp-look" role="tabpanel" aria-labelledby="pk-look" ${pick==="look"?"":"hidden"}>
        <p class="note" style="margin:0 0 10px">選擇產業，查看同產業的公司在三個導入階段的樣子。範例中的修改不會儲存，也可以複製成自己的專案。</p>
        <div class="seg indseg" id="indSeg" role="tablist" aria-label="範例產業">${SAMPLE_INDS.map(i=>`<button role="tab" data-sind="${i}" aria-pressed="${i===sampleInd}" aria-selected="${i===sampleInd}">${esc(INDUSTRY_MAP[i].label)}</button>`).join("")}</div>
        <ul class="lgmini" aria-label="進度條圖例">${SEGS.map(x=>`<li><i class="${x.k==="na"?"na":x.k==="undec"?"undec":""}" style="${x.k.startsWith("s")?`background:var(--${x.k})`:""}"></i>${x.label}</li>`).join("")}</ul>
        <div class="samples" id="sampleCards">${samplesOf(sampleInd).map(d=>{const p=SAMPLES[d.id],st=sampleStats(p);return `<article class="scard ${d.id===S.activeId?"active":""}">
          <span class="stage">${esc(d.stage)}</span><h4>${esc(d.name)}</h4><p>${esc(d.desc)}</p>
          ${stackBar(st.t,93)}
          <div class="nums"><span><b>${st.impl}%</b>已實施</span><span><b>${st.undec}</b>未決定</span><span><b>${st.evid}</b>已驗證</span></div>
          <div class="actions" style="display:flex;gap:8px"><button class="btn ${d.id===S.activeId?"":"primary"}" data-home-open="${d.id}">${d.id===S.activeId?"繼續預覽":"預覽"}</button>${d.id===S.activeId?`<button class="btn" data-end-preview>結束預覽</button>`:""}</div>
        </article>`}).join("")}</div>
      </div>
      <div id="pp-create" role="tabpanel" aria-labelledby="pk-create" ${pick==="create"?"":"hidden"}>
      <p class="note" style="margin:0 0 12px">一個專案代表一家公司或一次稽核。建立後會進入總覽，依「下一步建議」逐步完成，修改會自動儲存。</p>
      <form id="homeForm" class="cform">
        <label>專案名稱<input id="hName" required placeholder="例如：2027 年度 ISMS 驗證"></label>
        <label>組織名稱<input id="hOrg" placeholder="選填"></label>
        <label class="wide">驗證範圍<input id="hScope" placeholder="選填，例如：台北總部資訊機房與核心系統"></label>
        <details class="wide fopt"><summary>產業與業務特性<span class="note">選填，用來標示建議優先關注的控制措施</span><span class="fcount" id="hCount"></span></summary>
          <div style="display:grid;gap:10px;margin-top:10px">
            <label style="max-width:320px">產業<select id="hInd">${industryOptions("")}</select></label>
            <div class="fchips">${featureChips([],"hF")}</div>
            <span class="note" style="font-size:12px">選產業會帶入常見特性，可再自行增減。只會標示建議重點，不會替你判定適用性。</span>
          </div></details>
        <fieldset class="wide"><legend>附錄 A 起始狀態</legend>
          <label class="radio"><input type="radio" name="hStart" value="blank" checked><span>全部未決定<small>逐項判定是否適用，適合第一次導入</small></span></label>
          <label class="radio"><input type="radio" name="hStart" value="all"><span>預設全部適用<small>再挑出要排除的項目並寫理由</small></span></label>
        </fieldset>
        <div class="wide actions"><button class="btn primary">建立專案</button></div>
      </form>
      </div>
      <div id="pp-import" role="tabpanel" aria-labelledby="pk-import" ${pick==="import"?"":"hidden"}>
        <p class="note" style="margin:0 0 12px">匯入後會建立新專案，並列出欄位對應與連動檢查結果。欄位名稱不同也能辨識，例如「是否適用」「選擇理由」「實施狀態」。</p>
        <div class="sbtns"><button class="btn primary" id="hXlsx">從 Excel 匯入（SoA、風險評鑑表）</button><button class="btn" id="hImport">匯入專案檔（JSON）</button></div>
        <p class="note" style="margin:12px 0 0">還沒有自己的格式？可下載<a href="${TPL_BASE}isms-soa-risk-template.xlsx" download>空白範本</a>或<a href="${TPL_BASE}isms-soa-risk-example.xlsx" download>填寫範例</a>，填好後再匯入。</p>
      </div>
      </div>
      <p class="guidehint" style="margin:10px 0 0"><span>不確定怎麼用？<a href="guide/" target="_blank" rel="noopener">看使用指南</a>（18 頁，可依頁次瀏覽；也有 <a href="${GUIDE_URL}" target="_blank" rel="noopener">PDF</a>）</span><span class="ghsep" aria-hidden="true">｜</span><span>只需要文件？<a href="#" data-goto="docs">下載 ${nDocs} 份文件範本</a>直接編輯</span></p>
    </section>
  </div>`;
  const v=$("#view-home");
  $("#homeForm").addEventListener("submit",e=>{e.preventDefault();
    const p=newProject($("#hName").value.trim(),$("#hOrg").value.trim(),$("#hScope").value.trim(),v.querySelector('input[name="hStart"]:checked').value,$("#hInd").value,readFeatures(v,"hF"));
    tab="overview";render();window.scrollTo(0,0);toast("已建立專案："+p.name+"，可依總覽的下一步建議開始")});
  $("#hImport").addEventListener("click",()=>$("#importFile").click());
  $("#hXlsx").addEventListener("click",()=>$("#xlsxFile").click());
  v.querySelectorAll("[data-hpick]").forEach(b=>b.addEventListener("click",()=>{homePick=b.dataset.hpick;
    v.querySelectorAll("[data-hpick]").forEach(x=>{const on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-selected",on)});
    ["look","create","import"].forEach(k=>$("#pp-"+k).hidden=k!==homePick);
    if(homePick==="create")$("#hName").focus({preventScroll:true})}));
  wireIndustry(v,"hInd","hF","hCount");
  v.querySelectorAll("[data-home-open]").forEach(b=>b.addEventListener("click",()=>openProject(b.dataset.homeOpen)));
  v.querySelectorAll("[data-end-preview]").forEach(b=>b.addEventListener("click",endPreview));
  $("#indSeg").addEventListener("click",e=>{const b=e.target.closest("[data-sind]");if(!b)return;setSampleInd(b.dataset.sind)});
  // 建立表單選了產業時，範例也切到同一個產業
  $("#hInd").addEventListener("change",e=>{if(SAMPLE_COMPANIES[e.target.value]){setSampleInd(e.target.value,true)}});
}
function setSampleInd(ind,quiet){
  if(!SAMPLE_COMPANIES[ind]||ind===sampleInd)return;
  sampleInd=ind;
  const keep={name:$("#hName").value,org:$("#hOrg").value,scope:$("#hScope").value,ind:$("#hInd").value,f:readFeatures($("#view-home"),"hF"),
    start:($("#view-home").querySelector('input[name="hStart"]:checked')||{}).value,open:$(".fopt")&&$(".fopt").open,y:window.scrollY};
  renderHome();renderProjSel();
  // 保留使用者已經填寫的建立表單內容
  $("#hName").value=keep.name;$("#hOrg").value=keep.org;$("#hScope").value=keep.scope;$("#hInd").value=keep.ind;
  $("#view-home").querySelectorAll('input[name="hF"]').forEach(x=>x.checked=keep.f.includes(x.value));
  const r=$("#view-home").querySelector(`input[name="hStart"][value="${keep.start}"]`);if(r)r.checked=true;
  if(keep.open)$(".fopt").open=true;
  const cb=$("#view-home").querySelector('input[name="hF"]');if(cb)cb.dispatchEvent(new Event("change"));   // 只更新「會標示幾項」的計數
  window.scrollTo(0,keep.y);
  if(quiet)toast("下方範例已切換為「"+INDUSTRY_MAP[ind].label+"」");
}
function counts(){
  const vs=ANNEX.map(c=>ctl(c.code));
  const app=vs.filter(v=>v.app==="Y");
  return {total:93,app:app.length,na:vs.filter(v=>v.app==="N").length,undec:vs.filter(v=>v.app==="").length,
    impl:app.filter(v=>v.status>=2).length,evid:app.filter(v=>v.status===3).length,building:app.filter(v=>v.status===1).length,none:app.filter(v=>v.status===0).length};
}
/* ---------- chart helpers ---------- */
const SEGS=[
  {k:"s3",label:"已驗證",fill:"var(--s3)"},{k:"s2",label:"已實施",fill:"var(--s2)"},
  {k:"s1",label:"部分實施",fill:"var(--s1)"},{k:"s0",label:"未開始",fill:"var(--s0)"},
  {k:"undec",label:"未決定",fill:"var(--surface2)",dash:true},{k:"na",label:"不適用",fill:"url(#hatch)"}
];
function bucket(v){return v.app==="N"?"na":v.app===""?"undec":"s"+v.status}
function tally(list){const t={s0:0,s1:0,s2:0,s3:0,undec:0,na:0};list.forEach(c=>t[bucket(ctl(c.code))]++);return t}
const HATCH=`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--surface)"/><rect width="3" height="6" fill="var(--na)"/></pattern></defs>`;
function polar(cx,cy,r,deg){const a=(deg-90)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)]}
function arc(cx,cy,r0,r1,a0,a1){
  const big=a1-a0>180?1:0;
  const [x0,y0]=polar(cx,cy,r1,a0),[x1,y1]=polar(cx,cy,r1,a1),[x2,y2]=polar(cx,cy,r0,a1),[x3,y3]=polar(cx,cy,r0,a0);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r1} ${r1} 0 ${big} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r0} ${r0} 0 ${big} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
}
function donut(t,total,centerBig,centerSmall){
  let a=0; const paths=SEGS.filter(s=>t[s.k]>0).map(s=>{
    const span=t[s.k]/total*360; const a0=a,a1=a+span; a=a1;
    const d=span>=359.99?arc(100,100,62,90,0,359.99):arc(100,100,62,90,a0,a1);
    return `<path d="${d}" fill="${s.fill}" stroke="var(--surface)" stroke-width="2" ${s.dash?'stroke-dasharray="3 3" style="stroke:var(--muted)"':""} data-tip="${s.label}：${t[s.k]} 項（${Math.round(t[s.k]/total*100)}%）・點擊查看" data-lseg="${s.k}" data-lscope="all" tabindex="0" role="button" aria-label="${s.label} ${t[s.k]} 項"></path>`}).join("");
  return `<svg viewBox="0 0 200 200" class="donut" role="img" aria-label="附錄 A 狀態分布">${HATCH}${paths}
    <text x="100" y="98" text-anchor="middle" class="big">${centerBig}</text>
    <text x="100" y="120" text-anchor="middle" class="small">${centerSmall}</text></svg>`;
}
function stackBar(t,total,scope){
  const sc=scope?` data-lscope="${esc(scope)}" tabindex="0" role="button"`:"";
  return `<div class="stack ${scope?"live":""}">${SEGS.filter(s=>t[s.k]>0).map(s=>`<span class="${s.k==="na"?"na":s.k==="undec"?"undec":""}" style="flex:${t[s.k]};${s.k.startsWith("s")?`background:var(--${s.k})`:""}" data-tip="${s.label}：${t[s.k]} 項${scope?"・點擊查看":""}"${scope?` data-lseg="${s.k}"`:""}${sc}></span>`).join("")}</div>`;
}
function legendHTML(t){
  return `<ul class="lg">${SEGS.map(s=>`<li ${t&&!t[s.k]?`class="zero"`:`data-lseg="${s.k}" data-lscope="all" tabindex="0" role="button" data-tip="點擊查看「${s.label}」的項目"`}><i class="${s.k==="na"?"na":s.k==="undec"?"undec":""}" style="${s.k.startsWith("s")?`background:var(--${s.k})`:""}"></i>${s.label}<b>${t?t[s.k]:""}</b></li>`).join("")}</ul>`;
}
function pdcaRing(){
  const ph=[["P","規劃"],["D","執行"],["C","檢查"],["A","改善"]];
  let svg="", all=0, done=0;
  ph.forEach(([k,n],i)=>{
    const l=CLAUSES.filter(x=>x.phase===k), d=l.filter(x=>cls(x.code).status>=2).length; all+=l.length; done+=d;
    const a0=i*90+3, a1=i*90+87, ap=a0+(a1-a0)*(d/l.length);
    svg+=`<path d="${arc(140,140,64,84,a0,a1)}" fill="var(--s0)" data-tip="${k} ${n}：${d}/${l.length} 條完成・點擊查看" data-lphase="${k}" tabindex="0" role="button" aria-label="${n} 階段條款"></path>`;
    if(d>0) svg+=`<path d="${arc(140,140,64,84,a0,ap)}" fill="var(--s3)" pointer-events="none"></path>`;
    const [hx,hy]=polar(140,140,74,a1+1.5);
    svg+=`<path d="M0 -6 L6 0 L0 6 Z" transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${a1+1.5})" fill="var(--muted)" pointer-events="none"></path>`;
    const mid=i*90+45, [lx,ly]=polar(140,140,110,mid), anchor=mid<180?"start":"end";
    svg+=`<text x="${lx.toFixed(1)}" y="${(ly-4).toFixed(1)}" text-anchor="${anchor}" class="ph">${k} ${n}</text>
      <text x="${lx.toFixed(1)}" y="${(ly+13).toFixed(1)}" text-anchor="${anchor}" class="small">${d}/${l.length} 條</text>`;
  });
  return `<svg viewBox="0 0 280 280" class="ring" role="img" aria-label="PDCA 各階段完成度">${svg}
    <text x="140" y="138" text-anchor="middle" class="big">${Math.round(done/all*100)}%</text>
    <text x="140" y="158" text-anchor="middle" class="small">條款 4–10 完成</text></svg>`;
}

function focusPanel(p){
  const fs=projFeatures(p), ind=INDUSTRY_MAP[p.industry||""];
  if(!fs.length&&!p.industry&&!Object.keys(FM).length) return `<div class="panel fpanel"><h3>產業建議重點</h3><p class="note" style="margin:0 0 10px">選擇產業與業務特性後，會在附錄 A 用紫色底線標出建議優先關注的控制措施，並列出相關法規提示。也可以在附錄 A 點 ☆ 自行標示重點。只做標示，不會改變你的判定。</p><button class="btn" data-goto="projects" data-anchor="indBox">設定產業與業務特性</button></div>`;
  const nOn=(p.focusOn||[]).filter(c=>FM[c]).length,nOff=(p.focusOff||[]).length;
  const codes=Object.keys(FM).sort((a,b)=>ANNEX.findIndex(x=>x.code===a)-ANNEX.findIndex(x=>x.code===b));
  const list=codes.map(c=>ANNEX_MAP[c]);const tt=tally(list);
  const pending=list.filter(c=>{const v=ctl(c.code);return v.app===""||(v.app==="Y"&&v.status<2)});
  const laws=lawsFor(p);
  return `<div class="panel fpanel">
    <div class="secthead"><h3>產業建議重點</h3><span class="note">${ind&&ind.id?esc(ind.label)+"・":""}${fs.map(f=>esc(FEATURE_MAP[f].label)).join("、")}</span><button class="btn" data-goto="projects" data-anchor="indBox" style="margin-left:auto">調整產業與特性 →</button></div>
    <div class="fgrid">
      <div>
        ${nOn||nOff?`<div class="note" style="margin:0 0 10px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center">已自行調整：加入 ${nOn} 項、取消 ${nOff} 項<button class="chip" data-freset>恢復預設建議</button></div>`:""}
        <div class="blab"><span>建議重點 ${codes.length} 項</span><span class="mono">${tt.s2+tt.s3}/${codes.length} 已實施</span></div>
        ${stackBar(tt,codes.length,"focus")}
        <h3 style="margin-top:16px">尚未完成的重點（${pending.length}）</h3>
        ${pending.length?`<div style="display:flex;flex-wrap:wrap;gap:6px">${pending.slice(0,12).map(c=>refChip(c.code)).join("")}${pending.length>12?`<button class="chip" data-goto="annex" data-focusfilter="1">查看全部</button>`:""}</div>`:`<p class="note">建議重點都已實施。</p>`}
        <p class="note" style="margin-top:14px">建議依業務特性產生，只供參考。可在附錄 A 或項目詳情點 ★／☆ 自行加入或取消重點；適用性仍須依風險評鑑結果決定。</p>
      </div>
      <div><h3>相關法規與標準</h3>
        ${laws.length?`<div class="laws">${laws.map(l=>`<div class="law"><h4>${esc(l.name)}<small>${esc(l.kind)}</small></h4><p>${esc(l.note)}</p>
          <ul>${l.todo.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>
          <div class="refs">${l.codes.map(refChip).join("")}<a href="${l.link}" target="_blank" rel="noopener">查看原文 ↗</a></div></div>`).join("")}</div>
          <p class="note" style="margin-top:10px">法規摘要整理於${RULES_DATE}，修法後內容可能變動，請以官方公告為準。</p>`
        :`<p class="note">目前勾選的特性沒有對應的法規提示。</p>`}
      </div>
    </div></div>`;
}
document.addEventListener("click",e=>{const g=e.target.closest("[data-goto]");if(!g)return;if(g.tagName==="A")e.preventDefault();
  if(g.dataset.focusfilter){filt.status="focus";filt.theme="all";delete $("#view-annex").dataset.built}
  if(g.dataset.gofilter){filt.status=g.dataset.gofilter;filt.theme="all";filt.q="";delete $("#view-annex").dataset.built}
  if(g.dataset.openx==="ident")riskView.stage="ident";
  if(g.dataset.actf)actFilter=g.dataset.actf;
  if(g.dataset.riskf){riskView.due=g.dataset.riskf;riskView.stage=null;riskView.cell=null}
  tab=g.dataset.goto;render();window.scrollTo(0,0);
  if(g.dataset.anchor){const a=document.getElementById(g.dataset.anchor);if(a){a.scrollIntoView({block:"start"});flashPanel(a)}}
  if(g.dataset.riskf){const d=document.querySelector("#view-risks .duebar");if(d)d.scrollIntoView({block:"start"})}
  if(g.dataset.openx==="criteria")openCriteriaDrawer()});
/* ---------- 下一步建議（總覽上方）與導入路線圖 ---------- */
let nextAll=false;
/* 跳到頁面中的某個區塊時短暫標亮，並把游標放到第一個要填的欄位，讓人知道要做什麼 */
function flashPanel(el){el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),2600);
  const f=el.querySelector(".need");if(f)f.focus({preventScroll:true})}
function stepBtn(x,primary,label){return `<button class="btn ${primary?"primary":""}" data-goto="${x.tab}"${x.filter?` data-gofilter="${x.filter}"`:""}${x.open?` data-openx="${x.open}"`:""}${x.anchor?` data-anchor="${x.anchor}"`:""}${x.actf?` data-actf="${x.actf}"`:""}${x.riskf?` data-riskf="${x.riskf}"`:""}>${esc(label||(x.cta||"前往")+" →")}</button>`}
/* 按鈕上顯示要前往的分頁，點之前就知道會離開總覽 */
const TAB_LABEL={home:"首頁",overview:"總覽",search:"案例搜尋",risks:"風險評鑑",annex:"附錄 A",clauses:"條款 4–10",audit:"稽核準備",improve:"改善追蹤",docs:"文件範本",projects:"專案管理"};
let roadSel=null;   // 步驟圖示中選取的步驟（null = 目前步驟）
/* 步驟明細的待辦：依原因分組（例如「未判定適用性」「計畫逾期」），組名對應上方的摘要，讓人看出這些項目就是這一步缺的 */
function stepItemsHTML(items,iattr,more){
  const groups=[];items.forEach(x=>{const key=String(x.note||"待處理").replace(/\s*\d+\s*天$/,"");let g=groups.find(g=>g.key===key);if(!g)groups.push(g={key,hot:false,list:[]});g.list.push(x);g.hot=g.hot||!!x.hot});
  const MAX=6;
  return `<div class="sigroups">${groups.map(g=>`<div class="sigrp${g.hot?" hot":""}"><div class="sigh"><b>${esc(g.key)}</b><span class="note">${g.list.length} 項</span></div>
    <div class="tlinks">${g.list.slice(0,MAX).map(x=>`<button type="button" class="tlink ${x.hot?"bad":"warn"}" ${iattr(x)}>${esc(x.label)}${x.hot&&x.note!==g.key?`<span>${esc(x.note)}</span>`:""}</button>`).join("")}
    ${g.list.length>MAX?`<button type="button" class="simore" data-goto="${more.tab}"${more.filter?` data-gofilter="${more.filter}"`:""}${more.actf?` data-actf="${more.actf}"`:""}${more.riskf?` data-riskf="${more.riskf}"`:""}>還有 ${g.list.length-MAX} 項 →</button>`:""}</div></div>`).join("")}</div>`;
}
function nextCard(p){
  const list=nextSteps(p),road=roadmapSteps(p),done=road.filter(s=>s.done).length,curStep=road.find(s=>s.current);
  const sel=road.find(s=>s.n===roadSel)||curStep||road[road.length-1];
  const shown=nextAll?list:list.slice(0,3);
  const rel=sel.done?[]:list.filter(x=>sel.keys.includes(x.key));
  const it=sel.done?{items:[]}:roadmapItems(p,sel.n),items=it.items,more=it.more;
  const go=more&&items.length?{...sel,tab:more.tab,filter:more.filter,actf:more.actf,riskf:more.riskf}:sel;
  const iattr=x=>x.kind==="risk"?`data-risk="${esc(x.id)}"`:x.kind==="act"?`data-act="${esc(x.id)}"`:`data-open="${esc(x.id)}"`;
  const state=st=>st.done?"已完成":st.current?"目前步驟":"未完成";
  return `<section class="nextcard" aria-label="導入進度與下一步建議">
    <div class="secthead"><h3>導入進度</h3><span class="note">${done}／${road.length} 步完成。圓點下方是該步驟還沒完成的項目數，點圓點可查看明細</span></div>
    <ol class="stepper">${road.map(st=>`<li class="${st.done?"done":""}${st.current?" current":""}${st===sel?" sel":""}">
      <button type="button" data-road="${st.n}" aria-pressed="${st===sel}" aria-label="步驟 ${st.n} ${esc(st.title)}：${state(st)}${st.badge?"，"+esc(st.badge):""}" title="${esc(st.detail)}">
      <span class="sdot" aria-hidden="true">${st.done?"✓":st.n}</span><span class="slab">${esc(st.short)}</span>${st.badge?`<span class="sbadge${st.hot?" hot":""}" aria-hidden="true">${esc(st.badge)}</span>`:""}</button></li>`).join("")}</ol>
    <div class="sdetail" aria-live="polite">
      <div class="sdhead"><b>步驟 ${sel.n}　${esc(sel.title)}</b><span class="mono rcl">${esc(sel.clause)}</span><span class="rstate ${sel.done?"ok":sel.current?"warn":""}">${state(sel)}</span></div>
      <span class="rdetail">${esc(sel.detail)}</span>
      ${rel.length&&!items.length?`<ul class="rnext">${rel.map(x=>`<li>${esc(x.title)}</li>`).join("")}</ul>`:""}
      ${items.length?stepItemsHTML(items,iattr,more):""}
      <div class="sdfoot">${stepBtn(go,!sel.done,(sel.done?"查看":"前往")+(sel.go||TAB_LABEL[go.tab]||"")+" →")}${items.length?`<span class="note">或點上面的項目直接處理</span>`:""}</div>
    </div>
    <div class="secthead" style="margin-top:18px"><h3>下一步建議</h3><span class="note">依專案目前的資料自動產生，處理完會換下一項</span></div>
    ${list.length?`<ol class="nextlist">${shown.map((x,k)=>`<li class="${x.sev}${k===0?" first":""}"><span class="nnum">${k+1}</span>
      <span class="ntext"><b>${esc(x.title)}</b><span>${esc(x.desc)}</span></span>${stepBtn(x,k===0)}</li>`).join("")}</ol>
      ${list.length>3?`<button class="chip" id="nextMore" aria-expanded="${nextAll}">${nextAll?"收合":`查看全部 ${list.length} 項建議`}</button>`:""}`
    :`<p class="note" style="margin:0">目前沒有待辦。記得定期匯出專案檔備份；明年可以在「專案管理」建立新年度。</p>`}
    <details class="ckinfo"><summary>進度怎麼判斷</summary><p class="note" style="margin:6px 0 0">範圍與產業特性已填寫、風險準則已確認、風險都已評估、附錄 A 都已判定且與風險一致、文件狀態改為「已核准」、適用項目都已實施、條款 4–10 都已實施、內部稽核後的改善事項都已結案。順序可以交錯進行；這只是進度提示，是否符合標準仍以稽核判斷為準。</p></details>
  </section>`;
}
document.addEventListener("click",e=>{
  if(e.target.closest("#nextMore")){nextAll=!nextAll;render();return}
  const r=e.target.closest("[data-road]");if(r){roadSel=+r.dataset.road;renderOverview();const b=document.querySelector(`[data-road="${roadSel}"]`);if(b)b.focus()}});
function renderOverview(){
  const c=counts(), p=cur();
  const pct=c.app?Math.round(c.impl/c.app*100):0;
  const tAll=tally(ANNEX);
  const themeBars=THEMES.map(t=>{const list=ANNEX.filter(x=>x.theme===t.id);const tt=tally(list);const apl=list.length-tt.na-tt.undec;
    return `<div class="brow"><div class="blab"><span>A.${t.id} ${t.name}</span><span class="mono">${apl?`${tt.s2+tt.s3}/${apl}`:tt.undec?`未決定 ${tt.undec}`:`${tt.s2+tt.s3}/${apl}`}</span></div>${stackBar(tt,list.length,"theme:"+t.id)}</div>`}).join("");
  // owners
  const om={};
  const coN={};
  ANNEX.forEach(x=>{const v=ctl(x.code);if(v.app!=="Y")return;const o=v.owner.trim()||"未指派";(om[o]=om[o]||[]).push(x);coList(v).forEach(n=>coN[n]=(coN[n]||0)+1)});
  const owners=Object.entries(om).sort((a,b)=>(a[0]==="未指派")-(b[0]==="未指派")||b[1].length-a[1].length).slice(0,7);
  const omax=Math.max(1,...owners.map(o=>o[1].length));
  const ownerBars=owners.map(([o,list])=>{const tt=tally(list);
    return `<div class="brow"><div class="blab"><span>${esc(o)}</span><span class="mono">${list.length} 項${coN[o]?`<button class="cobtn" data-colist="${esc(o)}" data-tip="列出協辦的控制措施">＋協辦 ${coN[o]}</button>`:""}</span></div><div style="width:${Math.max(8,list.length/omax*100)}%">${stackBar(tt,list.length,"owner:"+o)}</div></div>`}).join("");
  const rows=THEMES.map(t=>{
    const list=ANNEX.filter(x=>x.theme===t.id);
    return `<div class="heat-row"><div class="lab"><span>A.${t.id}　${t.name}（${list.length} 項）</span></div><div class="cells">${
      list.map(x=>{const v=ctl(x.code);const k=v.app==="N"?"na":v.app===""?"undec":"";
        return `<button class="cell ${k} ${x.isNew?"new":""} ${FM[x.code]?"focus":""} ${v.app==="Y"&&v.status===3?"lvl3":""} ${v.app==="Y"?"st"+v.status:""}" style="background:${v.app==="Y"?lvlColor(v.status):""}" data-open="${x.code}" data-tip="${x.code} ${esc(x.name)}｜${v.app==="N"?"不適用":v.app===""?"未決定":STATUS[v.status].label}${FM[x.code]?"｜建議重點":""}" aria-label="${x.code} ${esc(x.name)}">${x.code.split(".")[2]}</button>`}).join("")}</div></div>`}).join("");
  $("#view-overview").innerHTML=`
    <h2>${esc(p.name)}</h2>
    <p class="lede">${p.scope?`驗證範圍：${esc(p.scope)}。`:""}附錄 A 共 93 項控制措施的適用與執行狀況。滑過圖表可看數字，點熱圖方格可查看說明並更新狀態。</p>
    ${kpiCards(p,c,pct)}
    <section class="panel ovstrip" aria-label="整體狀況">
      <div class="osbar"><div class="blab"><span>整體狀態</span><span class="mono">點色塊可查看項目</span></div>${stackBar(tAll,93,"all")}
        <div class="oslg">${SEGS.map(sg=>`<span ${tAll[sg.k]?`data-lseg="${sg.k}" data-lscope="all" role="button" tabindex="0"`:`class="zero"`}><i class="${sg.k==="na"?"na":sg.k==="undec"?"undec":""}" style="${sg.k.startsWith("s")?`background:var(--${sg.k})`:""}"></i>${sg.label} <b>${tAll[sg.k]}</b></span>`).join("")}</div></div>
      <div class="osth"><div class="blab osthh"><span>各主題進度</span><span class="mono">已實施／適用</span></div>${themeBars}</div>
    </section>
    ${nextCard(p)}
    <div class="grid2 ovgrid" style="margin-top:18px">
      <div class="panel">
        <h3>附錄 A 覆蓋熱圖</h3>
        ${rows}
        <div class="legend">
          ${STATUS.map(s=>`<span><i style="background:${lvlColor(s.v)}"></i>${s.label}</span>`).join("")}
          <span><i class="na"></i>不適用</span><span><i class="undec"></i>未決定</span>
          <span><i style="background:var(--seal);border-radius:50%;width:6px;height:6px"></i>2022 新增</span>
          ${Object.keys(FM).length?`<span><i style="background:transparent;box-shadow:inset 0 -3px 0 var(--focus)"></i>產業建議重點</span>`:""}
        </div>
      </div>
      <div style="display:grid;gap:18px;align-content:start">
        <div class="panel"><div class="secthead"><h3>負責人工作量</h3><button class="chip" data-goto="projects" data-anchor="pplPanel" style="margin-left:auto">管理名單</button></div>${ownerBars||`<p class="note">尚未指派負責人。</p>`}</div>
      </div>
    </div>
    ${focusPanel(p)}`;
}
/* tooltip */
(function(){
  const tip=document.createElement("div");tip.className="tip";tip.hidden=true;document.body.appendChild(tip);
  const show=(el,x,y)=>{tip.textContent=el.dataset.tip;tip.hidden=false;
    const w=tip.offsetWidth,h=tip.offsetHeight;let L=x+12,T=y-h-10;
    if(L+w>innerWidth-8)L=x-w-12; if(T<8)T=y+14; tip.style.left=L+"px";tip.style.top=T+"px"};
  document.addEventListener("pointermove",e=>{const el=e.target.closest&&e.target.closest("[data-tip]");if(el)show(el,e.clientX,e.clientY);else tip.hidden=true});
  document.addEventListener("pointerleave",()=>tip.hidden=true);
  document.addEventListener("focusin",e=>{const el=e.target.closest("[data-tip]");if(el){const r=el.getBoundingClientRect();show(el,r.left+r.width/2,r.top)}});
  document.addEventListener("focusout",()=>tip.hidden=true);
})();

const HINTS=["員工離職","勒索軟體","駭客攻擊","廠商遠端維護","筆電遺失","備份","AI 工具","個資外洩","寄錯人","A.8.13"];
function renderSearch(){
  const v=$("#view-search");
  if(!v.dataset.built){
    v.innerHTML=`<h2>案例搜尋</h2><p class="lede">輸入日常工作或發生的狀況，例如「同事離職」「中毒」「廠商要連進來」，系統會比對 ${CASES.length} 個內建案例並列出相關條款。也可以直接輸入條款編號。</p>
      <form class="searchbox" id="sForm"><input id="sInput" type="search" placeholder="描述一個情境或關鍵字…" autocomplete="off"><button class="btn primary">搜尋</button></form>
      <div class="hints">試試：${HINTS.map(h=>`<button class="chip" data-hint="${esc(h)}">${esc(h)}</button>`).join("")}</div>
      <div id="sCustom"></div>
      <div id="sResult"></div>`;
    v.dataset.built="1";
    $("#sForm").addEventListener("submit",e=>{e.preventDefault();searchQ=$("#sInput").value;renderSearchResult()});
    $("#sInput").addEventListener("input",e=>{searchQ=e.target.value;renderSearchResult()});
    v.addEventListener("click",e=>{const h=e.target.closest("[data-hint]");if(h){$("#sInput").value=h.dataset.hint;searchQ=h.dataset.hint;renderSearchResult()}
      const n=e.target.closest("[data-newcase]");if(n){openCaseDrawer(null)}
      const ed=e.target.closest("[data-editcase]");if(ed){openCaseDrawer(ed.dataset.editcase)}
      const lb=e.target.closest("[data-caselib]");if(lb){lb.dataset.caselib==="out"?exportCases():importCases()}});
    if(!searchQ){searchQ="員工離職";$("#sInput").value=searchQ}
  }
  renderSearchResult();
}
function customCases(){const p=cur();if(!p)return [];if(!Array.isArray(p.cases))p.cases=[];return p.cases}
function renderCustomBar(){
  const el=$("#sCustom");if(!el)return;const p=cur(),list=customCases();
  el.innerHTML=`<div class="cbar">${p?`<button class="btn" data-newcase>＋ 新增自訂案例</button>
    ${list.length?`<span class="saved">本專案的自訂案例（${list.length}）：</span>${list.slice(0,12).map(c=>`<button class="chip custom" data-hint="${esc(c.t)}">${esc(c.t)}</button>`).join("")}${list.length>12?`<span class="saved">…</span>`:""}`
      :`<span class="saved">自訂案例是組織自己的情境範本（例如公司特有的系統或流程），搜尋時會一起比對，新增風險時也能挑選；實際的風險評估仍記在風險評鑑。</span>`}`
    :`<span class="saved">開啟或建立專案後，可以新增組織自己的情境案例。</span>`}
    ${p?`<span class="cblib">${list.length?`<button class="btn" data-caselib="out" data-tip="存成案例庫檔案，可匯入其他專案重複使用">匯出案例庫</button>`:""}${p.archived||p.sample?"":`<button class="btn" data-caselib="in" data-tip="從案例庫檔案或其他專案的專案檔加入自訂案例，標題相同的會略過">匯入案例庫</button>`}</span>`:""}</div>`;
}
function exportCases(){
  const p=cur(),list=customCases();if(!p||!list.length)return;
  const name=(p.org||p.name||"專案").replace(/[\\/:*?"<>|]+/g,"_").slice(0,40);
  saveFile(`自訂案例庫_${name}_${list.length}個.json`,JSON.stringify(exportCaseLib(list),null,2),"application/json");
}
function importCases(){
  const p=cur();if(!p||p.archived||p.sample)return;
  const inp=document.createElement("input");inp.type="file";inp.accept=".json,application/json";
  inp.addEventListener("change",()=>{const f=inp.files[0];if(!f)return;
    if(f.size>MAX_IMPORT_BYTES){toast("檔案超過 5 MB");return}
    const rd=new FileReader();
    rd.onload=()=>{let r;
      try{r=mergeCaseLib(p,JSON.parse(rd.result))}catch(err){toast("無法匯入："+(err&&err.message&&/[\u4e00-\u9fff]/.test(err.message)?err.message:"請選擇案例庫或本工具的專案檔"));return}
      if(r.added)touchRisk();renderSearchResult();
      toast(`已加入 ${r.added} 個案例`+(r.dup?`，${r.dup} 個標題重複略過`:"")+(r.bad?`，${r.bad} 個格式不符略過`:"")+(r.full?`，${r.full} 個超過上限 ${CASE_LIB_MAX} 個`:""))};
    rd.readAsText(f)});
  inp.click();
}
function renderSearchResult(){
  renderCustomBar();
  const box=$("#sResult"); const q=searchQ.trim();
  if(!q){box.innerHTML=`<div class="empty">輸入關鍵字開始搜尋。</div>`;return}
  const r=search(q,customCases());
  if(!r.cases.length&&!r.direct.length){box.innerHTML=`<div class="empty">找不到「${esc(q)}」相關的案例。換個說法試試，例如用動作描述「帳號沒關」或設備名稱「防火牆」。${cur()?`<div style="margin-top:10px"><button class="btn" data-newcase>把這個情境新增為自訂案例</button></div>`:""}</div>`;return}
  box.innerHTML=`<div class="grid2">
    <div><h3>相關案例（${r.cases.length}）</h3><div class="cases">${r.cases.map(x=>`
      <article class="case ${x.c.custom?"custom":""}"><h4>${x.c.custom?`<span class="ctag2">自訂</span>`:""}${esc(x.c.t)}</h4>${x.c.s?`<p>${esc(x.c.s)}</p>`:""}
      <div class="refs">${x.c.r.map(refChip).join("")}</div>
      ${x.c.w?`<div class="rec"><b>為什麼</b>${esc(x.c.w)}</div>`:""}
      ${x.c.e?`<div class="rec"><b>應留紀錄</b>${esc(x.c.e)}</div>`:""}
      ${x.hit.length?`<div class="rec saved">符合關鍵字：${x.hit.map(esc).join("、")}</div>`:""}
      ${cur()?`<div class="caseact"><button class="btn" data-newrisk="${x.c.custom?x.c.id:CASES.indexOf(x.c)}">＋ 加入風險登錄表</button>${x.c.custom?`<button class="btn" data-editcase="${x.c.id}">編輯</button>`:""}</div>`:""}
      </article>`).join("")||`<div class="empty">沒有相符案例，可參考右側直接相符的條款。</div>`}</div></div>
    <div style="display:grid;gap:18px;align-content:start">
      ${r.refs.length?`<div class="panel"><h3>建議對應條款</h3><ul class="rank">${r.refs.map(x=>`<li>${refChip(x.code)}<span class="w">${x.pct}%</span></li>`).join("")}</ul><p class="note" style="margin:12px 0 0">依相符案例的關聯程度排序，圓點顏色為本專案目前狀態。</p></div>`:""}
      ${r.direct.length?`<div class="panel"><h3>名稱或編號直接相符</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${r.direct.map(refChip).join("")}</div></div>`:""}
    </div></div>`;
}
function renderAnnex(){
  const v=$("#view-annex");
  if(!v.dataset.built){
    v.innerHTML=`<h2>附錄 A 逐項確認</h2><p class="lede">逐項決定是否適用、填寫理由與執行狀態。內容會自動儲存，可隨時匯出為適用性聲明（SoA）Excel。</p>
      <details class="panel lcwrap" ${lcOpen?"open":""} id="lcWrap"><summary><b>依產品／服務生命週期檢視</b><span class="note">從需求到退休，每個階段該注意哪些控制措施。階段依 ISO/IEC 24748 的生命週期概念整理，與控制措施的對應為本工具歸納，非標準規定；與附錄 A.8.25「安全開發生命週期」最直接相關。點階段可篩選下方清單</span></summary><div id="lcStrip"></div></details>
      <div class="filters">
        <div class="seg" id="themeSeg"><button data-th="all" aria-pressed="true">全部</button>${THEMES.map(t=>`<button data-th="${t.id}" aria-pressed="false">A.${t.id} ${t.name}</button>`).join("")}</div>
        <select id="stFilter" aria-label="狀態篩選"><option value="all">所有狀態</option>${recentApplied().size?`<option value="recent">本次從連動檢查設為適用（${recentApplied().size}）</option>`:""}<option value="undec">未決定適用性</option><option value="notimpl">適用但未實施</option><option value="N">不適用</option>${STATUS.map(s=>`<option value="${s.v}">${s.label}</option>`).join("")}<option value="new">2022 新增</option><option value="noreason">不適用但未填理由</option><option value="noevid">已驗證但未填證據位置</option><option value="noevany">已實施但未填證據位置</option><option value="verissue">已驗證但未記錄確認人或自我確認</option><option value="focus">產業建議重點</option><option value="nacand">可能不適用候選</option><option value="risk">有風險引用</option><option value="riskissue">風險連動待確認</option></select>
        <input id="qFilter" class="grow" type="search" placeholder="篩選編號、名稱或負責人">
        <button class="btn primary" id="xlsBtn" data-tip="正式文件格式，8 欄＋公式統計，可直接提供稽核">匯出稽核用 SoA</button><button class="btn" id="xlsFull" data-tip="含產業建議、關聯風險、風險登錄表、連動檢查等工作資訊">匯出工作底稿</button>
      </div>
      <div class="table-wrap"><table style="min-width:960px"><thead><tr><th>編號</th><th>控制措施</th><th style="width:112px">適用性</th><th style="min-width:220px">納入／排除理由</th><th style="width:136px">執行狀態</th><th style="width:140px">負責人</th><th style="min-width:170px">證據位置</th></tr></thead><tbody id="annexBody"></tbody></table></div>
      <div class="filters" style="margin-top:8px"><span class="count" id="annexCount"></span></div>`;
    v.dataset.built="1";
    $("#themeSeg").addEventListener("click",e=>{const b=e.target.closest("[data-th]");if(!b)return;filt.theme=b.dataset.th;
      $("#themeSeg").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));renderAnnexRows()});
    $("#stFilter").addEventListener("change",e=>{filt.status=e.target.value;renderAnnexRows()});
    $("#lcWrap").addEventListener("toggle",e=>{lcOpen=e.target.open});
    $("#lcStrip").addEventListener("click",e=>{const b=e.target.closest("[data-lc]");if(!b)return;filt.lc=filt.lc===b.dataset.lc?"":b.dataset.lc;renderAnnexRows()});
    $("#qFilter").addEventListener("input",e=>{filt.q=e.target.value;renderAnnexRows()});
    $("#xlsBtn").addEventListener("click",()=>exportExcel("audit"));$("#xlsFull").addEventListener("click",()=>exportExcel());
    $("#annexBody").addEventListener("change",onAnnexEdit);
    $("#annexBody").addEventListener("input",e=>{if(e.target.matches("input,textarea"))onAnnexEdit(e)});
  }
  const sf=$("#stFilter");if(sf)sf.value=filt.status;
  renderAnnexRows();
}
function annexRow(c){
  const v=ctl(c.code);
  return `<tr data-code="${c.code}" class="${v.app==="N"?"isna":""} ${FM[c.code]?"focus":""}">
    <td class="code keep"><button data-open="${c.code}">${c.code}</button></td>
    <td class="name keep"><button class="fstar ${FM[c.code]?"on":""}" data-ftoggle="${c.code}" aria-pressed="${!!FM[c.code]}" aria-label="${FM[c.code]?"取消重點":"標為重點"}：${c.code}" data-tip="${FM[c.code]?"取消重點標示":"標為重點"}">${FM[c.code]?"★":"☆"}</button><span class="${FM[c.code]?"fname":""}">${esc(c.name)}</span>${c.isNew?'<span class="tag">2022 新增</span>':""}${FM[c.code]?`<span class="ftag" data-tip="${esc(FM[c.code].map(f=>FEATURE_MAP[f].label).join("、"))}">建議重點</span>`:""}${NAC[c.code]&&!v.app?`<span class="ctag" data-tip="${esc(NAC[c.code])}">可能不適用</span>`:""}${RBC[c.code]?`<span class="rtag ${v.app==="N"?"bad":""}" data-tip="${esc(RBC[c.code].map(id=>{const r=riskById(id);return id+" "+(r&&r.title||"")}).join("、"))}${v.app==="N"?"｜被風險引用卻判為不適用":""}">風險 ${RBC[c.code].length}</span>`:""}<div class="saved">${esc(c.desc)}</div></td>
    <td class="keep"><select data-f="app" aria-label="${c.code} 適用性">${APP.map(a=>`<option value="${a.v}" ${a.v===v.app?"selected":""}>${a.label}</option>`).join("")}</select></td>
    <td class="keep"><textarea rows="1" data-f="reason" data-reason="${c.code}" title="${esc(v.reason)}" autocomplete="off" class="${missingReason(v)?"warn":""}" aria-invalid="${missingReason(v)}" placeholder="${v.app==="N"?"選擇排除理由（必填）":"選擇或輸入理由"}" aria-label="${c.code} 理由" ${missingReason(v)?'data-tip="不適用的項目需要排除理由，稽核時會檢查"':""}>${esc(v.reason)}</textarea></td>
    <td><select data-f="status" class="stsel" style="border-left-color:${lvlColor(v.status)}" ${v.app==="N"?"disabled":""} aria-label="${c.code} 狀態">${STATUS.map(s=>`<option value="${s.v}" ${s.v===v.status?"selected":""}>${s.label}</option>`).join("")}</select></td>
    <td><input data-f="owner" data-owner autocomplete="off" value="${esc(v.owner)}" placeholder="選擇或輸入" ${v.app==="N"?"disabled":""} aria-label="${c.code} 負責人"></td>
    <td><input data-f="evidence" title="${esc(v.evidence)}" value="${esc(v.evidence)}" placeholder="${esc(c.ev.split("、")[0])}" ${v.app==="N"?"disabled":""} aria-label="${c.code} 證據"></td></tr>`;
}
let lcOpen=false;   // 附錄 A 的主要工作是逐項判定，生命週期檢視預設收合
function renderLcStrip(){
  const el=$("#lcStrip");if(!el)return;
  const box=(x,k)=>{const vs=x.codes.map(c=>ctl(c)),app=vs.filter(v=>v.app==="Y"),done=app.filter(v=>v.status>=2).length,und=vs.filter(v=>!v.app).length;
    const sel=filt.lc===x.id;
    return `${k?`<span class="lcarr" aria-hidden="true">→</span>`:""}<button class="lcbox ${sel?"sel":""}" data-lc="${x.id}" aria-pressed="${sel}" data-tip="${esc(x.desc)}">
      <span class="lcn"><i>${k+1}</i>${esc(x.name)}</span><span class="lcen">${esc(x.en)}</span>
      <span class="lcbar"><span style="width:${app.length?Math.round(done/app.length*100):0}%"></span></span>
      <span class="lcv">${app.length?`已實施 ${done}／${app.length}`:`${x.codes.length} 項`}${und?`・未判定 ${und}`:""}</span></button>`};
  el.innerHTML=`<div class="lcin"><span class="lcsrc">利害關係者<br>與 ICT 需求</span><span class="lcarr" aria-hidden="true">→</span>${LIFECYCLE.map(box).join("")}</div>
    <div class="lcnote"><span>查證確證未通過時，回到設計開發修正。</span>${filt.lc?`<span>篩選：${esc(LIFECYCLE_MAP[filt.lc].name)}－${esc(LIFECYCLE_MAP[filt.lc].desc)}</span><button class="chip" data-lc="${filt.lc}">清除篩選</button>`:""}</div>`;
}
function renderAnnexRows(){
  renderLcStrip();
  const q=norm(filt.q);
  const list=ANNEX.filter(c=>{const v=ctl(c.code);
    if(filt.theme!=="all"&&c.theme!==filt.theme)return false;
    if(filt.lc&&LIFECYCLE_MAP[filt.lc]&&!LIFECYCLE_MAP[filt.lc].codes.includes(c.code))return false;
    if(filt.status==="undec"&&v.app!=="")return false;
    if(filt.status==="notimpl"&&!(v.app==="Y"&&v.status<2))return false;
    if(filt.status==="N"&&v.app!=="N")return false;
    if(filt.status==="new"&&!c.isNew)return false;
    if(filt.status==="focus"&&!FM[c.code])return false;
    if(filt.status==="noreason"&&!missingReason(v))return false;
    if(filt.status==="noevid"&&!(v.app==="Y"&&v.status===3&&!String(v.evidence||"").trim()))return false;
    if(filt.status==="verissue"&&!(v.app==="Y"&&v.status===3&&(!String(v.verifier||"").trim()||selfVerified(v))))return false;
    if(filt.status==="noevany"&&!(v.app==="Y"&&v.status>=2&&!String(v.evidence||"").trim()))return false;
    if(filt.status==="nacand"&&!NAC[c.code])return false;
    if(filt.status==="recent"&&!recentApplied().has(c.code))return false;
    if(filt.status==="risk"&&!RBC[c.code])return false;
    if(filt.status==="riskissue"&&!(RBC[c.code]&&v.app!=="Y"))return false;
    if(/^\d$/.test(filt.status)&&(v.app!=="Y"||v.status!==+filt.status))return false;
    if(q&&!norm(c.code+" "+c.name+" "+c.desc+" "+v.owner).includes(q))return false;
    return true});
  requestAnimationFrame(()=>document.querySelectorAll("#annexBody textarea[data-reason]").forEach(fitReason));
  const filtered=filt.theme!=="all"||filt.status!=="all"||filt.q||filt.lc;
  $("#annexBody").innerHTML=list.map(annexRow).join("")||`<tr><td colspan="7"><div class="empty tblempty"><p style="margin:0 0 12px">沒有符合篩選條件的控制措施。${filtered&&undecN()&&filt.status!=="undec"?`還有 ${undecN()} 項未決定適用性，可以先判定適用性。`:""}</p>${filtered?`<div class="emptyacts"><button class="btn primary" id="annexClear">清除篩選，顯示全部 93 項</button></div>`:""}</div></td></tr>`;
  const ac=$("#annexClear");if(ac)ac.addEventListener("click",()=>{Object.assign(filt,{theme:"all",status:"all",q:"",lc:""});delete $("#view-annex").dataset.built;render()});
  $("#annexCount").textContent=`顯示 ${list.length} / 93 項`;
}
/* 理由欄自動換行並依內容調整高度，長理由不會被截斷 */
function fitReason(el){el.style.height="auto";const h=el.scrollHeight+2,max=98;el.style.height=Math.min(h,max)+"px";el.style.overflowY=h>max?"auto":"hidden";if(el===pickFor)placePicker()}   /* 最多約 4 行，再多就在欄內捲動，避免版面被撐開 */
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.defaultPrevented&&e.target.matches&&e.target.matches("textarea[data-reason]"))e.preventDefault()});
window.addEventListener("resize",()=>{if(tab==="annex")document.querySelectorAll("#annexBody textarea[data-reason]").forEach(fitReason)});
function onAnnexEdit(e){
  const el=e.target, tr=el.closest("tr[data-code]"); if(!tr||!el.dataset.f)return;
  const code=tr.dataset.code, f=el.dataset.f;
  if(f==="reason"&&/\n/.test(el.value))el.value=el.value.replace(/\s*\n\s*/g," ");   // 理由維持單行文字，只是顯示時換行
  if(!setField(code,f,el.value))return;
  if(f==="app"||f==="status"){const nr=document.createElement("tbody");nr.innerHTML=annexRow(ANNEX_MAP[code]);const row=nr.firstElementChild;tr.replaceWith(row);const ta=row.querySelector("textarea[data-reason]");if(ta)fitReason(ta)}
  else if(f==="reason"){const miss=missingReason(ctl(code));el.classList.toggle("warn",miss);el.setAttribute("aria-invalid",miss);fitReason(el)}
}
/* 條款依 PDCA 分組的完成情形：圓環點各階段可列出該階段的條款 */
function clPdcaHTML(){
  const ph=[["P","規劃","4、5、6 章：範圍、領導、風險與目標"],["D","執行","7、8 章：資源、能力、文件與運作"],["C","檢查","9 章：監督量測、內部稽核、管理審查"],["A","改善","10 章：持續改善與矯正措施"]];
  return `<div class="clring">${pdcaRing()}</div><div><h3 style="margin-top:0">PDCA 循環</h3><p class="note" style="margin:0 0 8px">管理系統條款依規劃、執行、檢查、改善分組。點圓環的階段可列出該階段的條款。</p>
    <ul class="clph">${ph.map(([k,n,d])=>{const l=CLAUSES.filter(x=>x.phase===k),dn=l.filter(x=>cls(x.code).status>=2).length;return `<li><b>${k} ${n}</b><span class="mono">${dn}/${l.length}</span><span class="note">${d}</span></li>`}).join("")}</ul></div>`}
function renderClauses(){
  const groups=[["4","組織前後環境"],["5","領導"],["6","規劃"],["7","支援"],["8","運作"],["9","績效評估"],["10","改善"]];
  $("#view-clauses").innerHTML=`<h2>管理系統條款 4–10</h2><p class="lede">本文條款不能排除，全部都要符合。逐條追蹤執行狀態與證據，驗證稽核時最先檢查的就是這些文件與紀錄。</p>
  <div class="panel clpdca" id="clPdca">${clPdcaHTML()}</div>
  <div class="table-wrap"><table style="min-width:900px;table-layout:fixed"><thead><tr><th style="width:64px">條款</th><th>名稱與說明</th><th style="width:60px">PDCA</th><th style="width:118px">執行狀態</th><th style="width:140px">負責人</th><th style="width:240px">證據位置</th></tr></thead><tbody id="clBody">
  ${groups.map(([ch,n])=>`<tr><td colspan="6" style="background:var(--surface2);font-weight:700;font-size:13px">第 ${ch} 章　${n}</td></tr>`+
    CLAUSES.filter(c=>c.code.split(".")[0]===ch).map(c=>{const v=cls(c.code);return `<tr data-cl="${c.code}">
    <td class="code"><button data-open="${c.code}">${c.code}</button></td>
    <td class="name">${esc(c.name)}<div class="saved" style="white-space:normal">${esc(c.desc)}</div></td>
    <td class="mono">${c.phase}</td>
    <td><select data-f="status" class="stsel" style="border-left-color:${lvlColor(v.status)}" aria-label="${c.code} 狀態">${STATUS.map(s=>`<option value="${s.v}" ${s.v===v.status?"selected":""}>${s.label}</option>`).join("")}</select></td>
    <td><input data-f="owner" data-owner autocomplete="off" value="${esc(v.owner)}" placeholder="選擇或輸入" aria-label="${c.code} 負責人"></td>
    <td><textarea data-f="evidence" class="evta" rows="1" placeholder="${esc(c.ev)}" title="${esc(v.evidence||c.ev)}" aria-label="${c.code} 證據">${esc(v.evidence)}</textarea></td></tr>`}).join("")).join("")}
  </tbody></table></div>`;
  const body=$("#clBody");
  const h=e=>{const el=e.target,tr=el.closest("tr[data-cl]");if(!tr||!el.dataset.f)return;
    if(setField(tr.dataset.cl,el.dataset.f,el.value)&&el.dataset.f==="status"){el.style.borderLeftColor=lvlColor(cls(tr.dataset.cl).status);const pd=$("#clPdca");if(pd)pd.innerHTML=clPdcaHTML()}};
  body.addEventListener("change",h);body.addEventListener("input",e=>{if(e.target.matches("input,textarea"))h(e);if(e.target.matches(".evta")){fitEv(e.target,true);e.target.title=e.target.value||e.target.placeholder}});
  /* 證據位置：平常只顯示一行，點進去展開成多行顯示完整內容，離開後收回 */
  body.addEventListener("focusin",e=>{if(e.target.matches(".evta"))fitEv(e.target,true)});
  body.addEventListener("focusout",e=>{if(e.target.matches(".evta"))fitEv(e.target,false)});
  body.addEventListener("keydown",e=>{if(e.target.matches(".evta")&&e.key==="Enter"&&!e.isComposing){e.preventDefault();e.target.blur()}});
}
function fitEv(el,open){el.style.height="";if(!open){el.scrollTop=0;return}const max=150,h=el.scrollHeight+2;if(h>el.offsetHeight)el.style.height=Math.min(h,max)+"px";el.style.overflowY=h>max?"auto":"hidden"}
function goNew(){homePick="create";tab="home";render();const n=$("#hName");if(n){n.focus({preventScroll:true});$("#pk-create").scrollIntoView({block:"start"})}}
function resetBuilt(){["annex"].forEach(v=>delete $("#view-"+v).dataset.built)}
$("#xlsxFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)importExcelFile(f)});
/* 核准要填的欄位：狀態不是「已核准」時，標出還沒填的核准人、核准日期與狀態 */
/* ================= 變更、復原與修改紀錄 ================= */
const TEXT_FIELDS=new Set(["reason","impl","owner","evidence"]);
function fmtStamp(t){return new Date(t).toLocaleString("zh-TW",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false})}
function logChange(code,f,from,to){
  const p=cur();if(!p||from===to)return;
  if(!p.sample){p.changesSinceBackup=(p.changesSinceBackup||0)+1;if(p.changesSinceBackup%5===0)renderBackupBanner()}
  p.log=p.log||[];const last=p.log[p.log.length-1],now=Date.now();
  // 連續輸入文字時合併成一筆
  if(last&&last.c===code&&last.f===f&&TEXT_FIELDS.has(f)&&now-last.t<60000){last.to=to;last.t=now;if(last.from===last.to)p.log.pop();return}
  p.log.push({t:now,c:code,f,from,to});
  if(p.log.length>3000)p.log.splice(0,p.log.length-3000);
}
function setField(code,f,val,opts={}){
  const isA=!!ANNEX_MAP[code];const v=isA?ctl(code):cls(code);
  if(f==="status")val=+val;
  const from=v[f];if(from===val)return false;
  v[f]=val;logChange(code,f,from,val);saveSoon();
  if(!opts.silent&&(f==="app"||f==="status"))
    undoToast(`${code} ${FIELD_LABEL[f]}：${fmtVal(f,from)} → ${fmtVal(f,val)}`,()=>{setField(code,f,from,{silent:true});rerenderAfterUndo(code)});
  return true;
}
let undoEl=null,undoTimer=null;
function undoToast(msg,fn,extra){
  if(undoEl)undoEl.remove();clearTimeout(undoTimer);
  const t=document.createElement("div");t.className="toast utoast";t.setAttribute("role","status");
  t.innerHTML=`<span></span>${extra?`<button type="button" class="ux"></button>`:""}<button type="button" class="uu">復原</button>`;t.firstChild.textContent=msg;
  t.querySelector(".uu").addEventListener("click",()=>{clearTimeout(undoTimer);t.remove();undoEl=null;fn();toast("已復原")});
  if(extra){const x=t.querySelector(".ux");x.textContent=extra.label;x.addEventListener("click",()=>{clearTimeout(undoTimer);t.remove();undoEl=null;extra.fn()})}
  document.body.appendChild(t);undoEl=t;
  undoTimer=setTimeout(()=>{t.remove();if(undoEl===t)undoEl=null},extra?10000:6000);
}
function rerenderAfterUndo(code){
  const host=$("#drawerHost");
  if(host.innerHTML){ if(host.querySelector("#dStatus"))openDrawer(code,!!lastList); else if(lastList)openList(lastList); }
  if(tab==="annex")renderAnnexRows();else if(tab==="clauses")renderClauses();else if(tab==="overview")renderOverview();
}
function historyHTML(entries,withCode){
  if(!entries.length)return `<p class="note">還沒有修改紀錄。</p>`;
  return `<ol class="hist">${entries.map(e=>`<li><time>${fmtStamp(e.t)}</time>${withCode?`<button class="hcode mono" data-open="${e.c}">${ANNEX_MAP[e.c]?e.c:"第 "+e.c+" 條"}</button>`:""}<span>${esc(FIELD_LABEL[e.f]||e.f)}：<s>${esc(fmtVal(e.f,e.from))}</s> → <b>${esc(fmtVal(e.f,e.to))}</b></span></li>`).join("")}</ol>`;
}


/* ================= 負責人名單 ================= */
function people(p){
  if(!p)return [];
  if(!Array.isArray(p.people)){ // 舊專案：從已填的負責人整理出名單
    const set=new Set();Object.values(p.controls||{}).concat(Object.values(p.clauses||{})).forEach(v=>{const o=String(v.owner||"").trim();if(o)set.add(o)});
    p.people=[...set];
  }
  return p.people;
}
function refreshOwnerList(){const dl=$("#ownerList");if(dl)dl.innerHTML=people(cur()).map(n=>`<option value="${esc(n)}"></option>`).join("")}
function addPerson(name,quiet){
  const p=cur();name=String(name||"").trim();if(!p||!name)return false;
  const ps=people(p);if(ps.includes(name))return false;
  ps.push(name);save();refreshOwnerList();
  if(!quiet)toast(`已將「${name}」加入負責人名單`);
  return true;
}
function assignedTo(name){
  const out=[];
  ANNEX.forEach(c=>{const v=ctl(c.code);if(v.owner.trim()===name)out.push(c.code)});
  CLAUSES.forEach(c=>{const v=cls(c.code);if(String(v.owner).trim()===name)out.push(c.code)});
  return out;
}
function renamePerson(oldN,newN){
  const p=cur();newN=String(newN||"").trim();if(!p||!newN||newN===oldN)return;
  assignedTo(oldN).forEach(code=>setField(code,"owner",newN,{silent:true}));
  [...ANNEX.map(c=>c.code),...CLAUSES.map(c=>c.code)].forEach(code=>{const v=ANNEX_MAP[code]?ctl(code):cls(code),l=coList(v);if(l.includes(oldN))setField(code,"co",normCo(l.map(x=>x===oldN?newN:x),v.owner),{silent:true})});
  const ps=people(p);p.people=ps.includes(newN)?ps.filter(n=>n!==oldN):ps.map(n=>n===oldN?newN:n);
  save();refreshOwnerList();toast(`已將「${oldN}」改為「${newN}」`);
}
function removePerson(name){
  const p=cur();if(!p)return;
  const codes=assignedTo(name);codes.forEach(code=>setField(code,"owner","",{silent:true}));
  [...ANNEX.map(c=>c.code),...CLAUSES.map(c=>c.code)].forEach(code=>{const v=ANNEX_MAP[code]?ctl(code):cls(code),l=coList(v);if(l.includes(name))setField(code,"co",normCo(l.filter(x=>x!==name),v.owner),{silent:true})});
  p.people=people(p).filter(n=>n!==name);save();refreshOwnerList();
  toast(codes.length?`已刪除「${name}」，${codes.length} 項改為未指派`:`已刪除「${name}」`);
}
// 在任何負責人欄位輸入完成後，新名字自動加入名單
document.addEventListener("change",e=>{const el=e.target;if(el.matches&&el.matches("[data-owner]"))addPerson(el.value)});
let personEdit=null,personDel=null;
function peoplePanel(p){
  const ps=people(p);
  const rows=ps.map(n=>{const k=assignedTo(n).length;
    if(personEdit===n)return `<li><input id="pplRename" value="${esc(n)}" aria-label="新名稱" style="flex:1 1 160px"><button class="btn primary" data-ppl="rsave" data-name="${esc(n)}">儲存</button><button class="btn" data-ppl="cancel">取消</button></li>`;
    if(personDel===n)return `<li><span class="pn">${esc(n)}</span><span class="saved">${k?`${k} 項會改為未指派`:"沒有指派任何項目"}</span><button class="btn danger" data-ppl="del2" data-name="${esc(n)}">確認刪除</button><button class="btn" data-ppl="cancel">取消</button></li>`;
    return `<li><span class="pn">${esc(n)}</span><button class="chip" data-ppl="show" data-name="${esc(n)}" ${k?"":"disabled"}>${k} 項</button><span class="pacts"><button class="btn" data-ppl="rename" data-name="${esc(n)}">重新命名</button><button class="btn" data-ppl="del" data-name="${esc(n)}">刪除</button></span></li>`}).join("");
  return `<div class="panel" style="margin-top:18px" id="pplPanel"><div class="secthead"><h3>負責人名單</h3><span class="note">在附錄 A、條款與詳情中輸入負責人時可直接選用。改名會同步更新所有已指派的項目。</span></div>
    ${ps.length?`<ul class="ppl">${rows}</ul>`:`<p class="note">名單是空的。新增後，負責人欄位就能直接選擇。</p>`}
    <form class="form" id="pplAdd"><input id="pplNew" placeholder="例如：資訊部 王經理" aria-label="新增負責人" style="flex:1 1 200px"><button class="btn primary">新增負責人</button></form></div>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-ppl]");if(!b)return;
  const a=b.dataset.ppl,n=b.dataset.name;
  if(a==="rename"){personEdit=n;personDel=null}
  if(a==="del"){personDel=n;personEdit=null}
  if(a==="cancel"){personEdit=personDel=null}
  if(a==="rsave"){const v=$("#pplRename").value.trim();if(!v){toast("名稱不能空白");return}renamePerson(n,v);personEdit=null}
  if(a==="del2"){removePerson(n);personDel=null}
  if(a==="show"){openList({scope:"owner:"+n});return}
  renderProjects();
  if(a==="rename"){const i=$("#pplRename");if(i){i.focus();i.select()}}
});
document.addEventListener("submit",e=>{if(e.target.id!=="pplAdd")return;e.preventDefault();
  const v=$("#pplNew").value.trim();if(!v)return;
  if(!addPerson(v,true)){toast(`「${v}」已在名單中`);return}
  toast(`已新增「${v}」`);renderProjects();const i=$("#pplNew");if(i)i.focus()});
document.addEventListener("keydown",e=>{if(e.target.id==="pplRename"){
  if(e.key==="Enter"){e.preventDefault();document.querySelector('[data-ppl="rsave"]').click()}
  if(e.key==="Escape"){e.stopPropagation();personEdit=null;renderProjects()}}});


/* 下拉選單：負責人（單選）與納入／排除理由（可複選）。點進欄位顯示完整選項，打字時才過濾 */
const picker=document.createElement("div");picker.className="opick";picker.hidden=true;picker.setAttribute("role","listbox");document.body.appendChild(picker);
let pickFor=null,pickIdx=-1,pickItems=[],pickKind="";
const SEP="；";
function customReasons(){const p=cur();if(!p)return [];if(!Array.isArray(p.reasons))p.reasons=[];return p.reasons}
function placePicker(){if(!pickFor)return;const r=pickFor.getBoundingClientRect();
  const w=Math.max(r.width,pickKind==="reason"?320:220),left=Math.min(r.left,innerWidth-w-8);
  picker.style.width=Math.min(w,innerWidth-16)+"px";picker.style.left=Math.max(8,left)+"px";
  const below=innerHeight-r.bottom;picker.style.maxHeight=Math.max(160,Math.min(340,(below>220?below:r.top)-16))+"px";
  if(below>220||below>r.top){picker.style.top=(r.bottom+4)+"px";picker.style.bottom=""}else{picker.style.top="";picker.style.bottom=(innerHeight-r.top+4)+"px"}}
function ownerItems(el,q){
  const ps=people(cur()),cur0=el.value.trim(),items=[];
  (q?ps.filter(n=>n.toLowerCase().includes(q)):ps).forEach(n=>items.push({v:n,label:n,on:n===cur0}));
  if(q&&!ps.some(n=>n.toLowerCase()===q))items.push({v:el.value.trim(),label:`＋ 新增「${el.value.trim()}」`,add:true});
  if(cur0)items.push({v:"",label:"清除負責人",clear:true});
  return items;
}
function reasonItems(el,q){
  const code=el.dataset.reason,v=ctl(code),chosen=splitReasons(el.value),items=[];
  const has=x=>chosen.includes(x),match=x=>!q||x.toLowerCase().includes(q);
  const group=(title,list,extra={})=>{const l=list.filter(match);if(!l.length)return;items.push({head:title});l.forEach(x=>items.push({v:x,label:x,on:has(x),...extra}))};
  if(v.app!=="N")group("納入理由",REASONS_IN);
  if(v.app!=="Y"){
    const sug=NAC[code]?[code==="A.8.30"?"組織沒有委外開發活動":"組織沒有自行開發系統或程式"]:[];
    if(sug.length)group("依業務特性的建議",sug);
    group("排除理由",REASONS_OUT);
  }
  group("我的常用理由",customReasons(),{custom:true});
  const known=new Set([...REASONS_IN,...REASONS_OUT,...customReasons()]);
  const last=chosen[chosen.length-1];
  if(q&&last&&!known.has(last))items.push({v:last,label:`＋ 存為常用理由「${last}」`,save:true});
  if(chosen.length)items.push({v:"",label:"清除理由",clear:true});
  return items;
}
function showPicker(el,filterText){
  pickFor=el;pickKind=el.matches("[data-reason]")?"reason":"owner";
  let q=(filterText||"").trim();
  if(pickKind==="reason"){const parts=splitReasons(filterText);q=parts.length?parts[parts.length-1]:"";if(!filterText)q=""}
  q=q.toLowerCase();
  pickItems=pickKind==="reason"?reasonItems(el,q):ownerItems(el,q);
  if(pickIdx<0||pickIdx>=pickItems.length||pickItems[pickIdx].head)pickIdx=pickItems.findIndex(i=>i.on);
  picker.innerHTML=pickItems.length?pickItems.map((it,i)=>it.head?`<div class="oh">${esc(it.head)}</div>`:
    `<div class="oi ${it.on?"on":""} ${it.clear?"clr":""} ${it.add||it.save?"add":""} ${i===pickIdx?"hl":""}" role="option" aria-selected="${!!it.on}" data-i="${i}">
      <span class="pck">${pickKind==="reason"&&!it.clear&&!it.save?(it.on?"☑":"☐"):(it.on?"✓":"")}</span><span class="ol">${esc(it.label)}</span>${it.custom?`<button class="odel" data-odel="${esc(it.v)}" aria-label="從常用理由移除" title="從常用理由移除">×</button>`:""}</div>`).join("")
    :`<div class="oempty">${pickKind==="owner"?"名單是空的，直接輸入名字即可新增":"沒有符合的理由，直接輸入即可"}</div>`;
  if(pickKind==="reason")picker.insertAdjacentHTML("afterbegin",`<div class="ohint">可複選，選取的理由會以「；」分隔</div>`);
  picker.hidden=false;placePicker();
  const hl=picker.querySelector(".hl");if(hl)hl.scrollIntoView({block:"nearest"});
}
function hidePicker(){picker.hidden=true;pickFor=null;pickIdx=-1}
function commitValue(el,val){el.value=val;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
function pickAt(i){
  const it=pickItems[i],el=pickFor;if(!it||it.head||!el)return;
  if(pickKind==="owner"){commitValue(el,it.v);hidePicker();return}
  if(it.clear){commitValue(el,"");showPicker(el,"");return}
  let chosen=splitReasons(el.value);
  const known=new Set([...REASONS_IN,...REASONS_OUT,...customReasons()]);
  if(it.save){const list=customReasons();if(!list.includes(it.v)){list.push(it.v);save()}toast(`已存為常用理由`);commitValue(el,chosen.join(SEP));pickIdx=i;showPicker(el,"");return}
  // 打字到一半的文字若不是已知理由，選取選項時以選項取代
  const last=chosen[chosen.length-1];if(last&&!known.has(last)&&last!==it.v&&it.v.toLowerCase().includes(last.toLowerCase()))chosen.pop();
  chosen=chosen.includes(it.v)?chosen.filter(x=>x!==it.v):[...chosen,it.v];
  commitValue(el,chosen.join(SEP));pickIdx=i;showPicker(el,"");
}
picker.addEventListener("mousedown",e=>e.preventDefault());
picker.addEventListener("click",e=>{
  const d=e.target.closest("[data-odel]");
  if(d){e.stopPropagation();const p=cur();p.reasons=customReasons().filter(x=>x!==d.dataset.odel);save();toast("已從常用理由移除");if(pickFor)showPicker(pickFor,"");return}
  const o=e.target.closest("[data-i]");if(o)pickAt(+o.dataset.i)});
const PICKABLE="[data-owner],[data-reason]";
document.addEventListener("focusin",e=>{const el=e.target;if(el.matches&&el.matches(PICKABLE)&&!el.disabled){pickIdx=-1;showPicker(el,"")}});
document.addEventListener("click",e=>{const el=e.target;if(el.matches&&el.matches(PICKABLE)&&!el.disabled&&picker.hidden)showPicker(el,"")});
document.addEventListener("input",e=>{if(e.target===pickFor&&e.isTrusted){pickIdx=-1;showPicker(pickFor,pickFor.value)}});
document.addEventListener("focusout",e=>{if(e.target===pickFor)setTimeout(()=>{if(document.activeElement!==pickFor)hidePicker()},120)});
document.addEventListener("keydown",e=>{
  if(!pickFor||e.target!==pickFor||picker.hidden){if(pickFor&&e.target===pickFor&&e.key==="ArrowDown"){showPicker(pickFor,"");e.preventDefault()}return}
  const sel=pickItems.map((it,i)=>it.head?-1:i).filter(i=>i>=0);
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!sel.length)return;
    let k=sel.indexOf(pickIdx);k=k<0?(e.key==="ArrowDown"?0:sel.length-1):(k+(e.key==="ArrowDown"?1:-1)+sel.length)%sel.length;pickIdx=sel[k];
    picker.querySelectorAll(".oi").forEach(o=>o.classList.toggle("hl",+o.dataset.i===pickIdx));
    const hl=picker.querySelector(".hl");if(hl)hl.scrollIntoView({block:"nearest"})}
  else if(e.key==="Enter"&&pickIdx>=0){e.preventDefault();pickAt(pickIdx)}
  else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();hidePicker()}
},true);
window.addEventListener("scroll",()=>{if(pickFor)placePicker()},true);
window.addEventListener("resize",()=>{if(pickFor)placePicker()});

/* ================= 圖表點擊清單 ================= */
let lastList=null;
const SEG_LABEL=Object.fromEntries(SEGS.map(s=>[s.k,s.label]));
const SEG_FILTER={s0:"0",s1:"1",s2:"2",s3:"3",undec:"undec",na:"N"};
function listItems(scope,seg){
  let base=ANNEX, title="全部控制措施", f={theme:"all",status:SEG_FILTER[seg]||"all",q:""};
  if(scope.startsWith("theme:")){const t=THEMES.find(x=>x.id===scope.slice(6));base=ANNEX.filter(c=>c.theme===t.id);title=`A.${t.id} ${t.name}`;f.theme=t.id}
  else if(scope.startsWith("owner:")){const o=scope.slice(6);base=ANNEX.filter(c=>{const v=ctl(c.code);return v.app==="Y"&&(v.owner.trim()||"未指派")===o});title=o;f=o==="未指派"?null:{...f,q:o}}
  else if(scope==="focus"){base=ANNEX.filter(c=>FM[c.code]);title="產業建議重點";f=null}
  const items=seg?base.filter(c=>bucket(ctl(c.code))===seg):base;
  return {items,title:title+(seg?`・${SEG_LABEL[seg]}`:""),filter:f};
}
const undecN=()=>ANNEX.filter(c=>!ctl(c.code).app).length;
function emptyListMsg(seg){
  const n=undecN(),lab=seg?`「${SEG_LABEL[seg]}」的`:"";
  return `目前沒有${lab}控制措施。`+(n&&seg!=="undec"?`<br>還有 ${n} 項未決定適用性，判定為適用並更新執行狀態後，這裡就會列出。`:"");
}
function openList(spec){
  lastList=spec;
  let items,title,filter,seg=spec.seg,isClause=false;const isCo=!!spec.co;
  if(isCo){items=ANNEX.filter(c=>{const v=ctl(c.code);return v.app==="Y"&&coList(v).includes(spec.co)});title=spec.co+"・協辦的控制措施";filter=null}
  else if(spec.phase){const names={P:"規劃 Plan",D:"執行 Do",C:"檢查 Check",A:"改善 Act"};
    items=CLAUSES.filter(c=>c.phase===spec.phase);title="PDCA・"+names[spec.phase];filter=null;isClause=true}
  else ({items,title,filter}=listItems(spec.scope,seg));
  const row=c=>{const v=isClause?cls(c.code):ctl(c.code);const b=isClause?"s"+v.status:bucket(v);
    const lab=isClause?STATUS[v.status].label:(SEG_LABEL[b]);
    return `<button class="lrow ${(spec.seen||[]).includes(c.code)?"seen":""}" data-lopen="${c.code}"><span class="dot ${b==="na"?"na":b==="undec"?"undec":""}" style="${b.startsWith("s")?`background:var(--${b})`:""}"></span>
      <span class="mono">${isClause?"第 "+c.code+" 條":c.code}</span><span class="ln ${FM[c.code]?"fname":""}">${esc(c.name)}</span>
      <span class="lmeta">${isCo?"主責："+esc(v.owner||"未指定"):esc(v.owner||"")}${v.owner||isCo?"・":""}${lab}</span></button>`};
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button class="btn x" data-close>關閉</button>
    <div class="code">${isClause?"管理系統條款":"附錄 A"}・${items.length} 項</div>
    <h2>${esc(title)}</h2>
    ${isClause?"":`<p class="note">${isCo?"這個單位協助執行、但不是主責的控制措施。":""}點任一項可查看詳情並更新狀態。</p>`}
    ${spec.from&&!items.some(c=>c.code===spec.from)?`<p class="lgone" hidden>剛才查看的 <span class="mono">${esc(spec.from)}</span> 狀態已更新，不在這個清單了。</p>`:""}
    ${items.length?`<div class="llist">${items.map(row).join("")}</div>`:`<div class="empty">${emptyListMsg(seg)}</div>`}
    <div class="form" style="margin-top:16px">
      ${filter&&items.length?`<button class="btn primary" id="lGo">在附錄 A 中篩選這些項目</button>`:""}
      ${!items.length&&!isClause&&undecN()?`<button class="btn primary" id="lGoUndec">前往附錄 A 判定適用性 →</button>`:""}
      ${isClause?`<button class="btn primary" id="lGoCl">前往條款 4–10</button>`:""}
    </div></aside>`;
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{lastList=null;closeDrawer()}));
  host.querySelectorAll("[data-lopen]").forEach(b=>b.addEventListener("click",()=>{const a=host.querySelector("aside.drawer");
    spec.from=b.dataset.lopen;spec.scroll=a?a.scrollTop:0;spec.seen=[...new Set([...(spec.seen||[]),b.dataset.lopen])];openDrawer(b.dataset.lopen,true)}));

  const go=$("#lGo");if(go)go.addEventListener("click",()=>{Object.assign(filt,filter);lastList=null;$("#drawerHost").innerHTML="";delete $("#view-annex").dataset.built;tab="annex";render();window.scrollTo(0,0)});
  const gu=$("#lGoUndec");if(gu)gu.addEventListener("click",()=>{Object.assign(filt,{theme:"all",status:"undec",q:""});lastList=null;$("#drawerHost").innerHTML="";delete $("#view-annex").dataset.built;tab="annex";render();window.scrollTo(0,0)});
  const gc=$("#lGoCl");if(gc)gc.addEventListener("click",()=>{lastList=null;$("#drawerHost").innerHTML="";tab="clauses";render();window.scrollTo(0,0)});
  host.querySelector(".x").focus({preventScroll:true});
  // 從詳細頁返回：回到原本的捲動位置，標出剛才看的那一項
  if(spec.from){const a=host.querySelector("aside.drawer"),r=host.querySelector(`[data-lopen="${CSS.escape(spec.from)}"]`);
    if(a)a.scrollTop=spec.scroll||0;
    if(r){r.classList.add("lcur");if(a){const ar=a.getBoundingClientRect(),rr=r.getBoundingClientRect();if(rr.top<ar.top+60||rr.bottom>ar.bottom-20)r.scrollIntoView({block:"center"})}flashPanel(r)}
    else{const gone=host.querySelector(".lgone");if(gone)gone.hidden=false}}
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-colist]");if(b){e.preventDefault();e.stopPropagation();openList({co:b.dataset.colist})}},true);
function chartHit(e){
  const el=e.target.closest&&e.target.closest("[data-lseg],[data-lphase]");if(!el||!el.closest("#view-overview,#view-clauses"))return false;
  if(el.dataset.lphase)openList({phase:el.dataset.lphase});else openList({scope:el.dataset.lscope||"all",seg:el.dataset.lseg});
  return true;
}
document.addEventListener("click",e=>{chartHit(e)});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&chartHit(e))e.preventDefault()});

/* ================= DRAWER ================= */
/* 開啟詳情時，在畫面上標出被點的方格或按鈕（浮在遮罩之上、側欄之下），讓人知道看的是哪一項 */
function markPicked(code){
  document.querySelectorAll(".picked").forEach(el=>el.classList.remove("picked"));
  const view=document.getElementById("view-"+tab);if(!view)return;
  view.querySelectorAll(`[data-open="${CSS.escape(code)}"]`).forEach(el=>el.classList.add("picked"));
}
/* 從詳細頁點到另一項（例如相關案例的「也對應到」）時記下來處，讓使用者可以返回；重新整理同一項時保留 */
let drawerTrail=[],drawerCode=null,riskDrawerId=null;
/* 目前開著的詳細頁（控制措施／條款或風險），跳到另一項前記下來，返回時恢復展開的案例與捲動位置 */
function drawerHere(){const d=document.querySelector("#drawerHost .drawer");if(!d)return null;
  if($("#dStatus")&&drawerCode)return {kind:"ctl",id:drawerCode,open:[...d.querySelectorAll('[data-casetoggle][aria-expanded="true"]')].map(b=>b.dataset.casetoggle),scroll:d.scrollTop};
  if($("#rTitle")&&riskDrawerId)return {kind:"risk",id:riskDrawerId,open:[],scroll:d.scrollTop};
  return null}
function pushTrail(){const h=drawerHere();if(!h)return false;drawerTrail.push(h);if(drawerTrail.length>10)drawerTrail.shift();return true}
function trailBackHTML(){if(!drawerTrail.length)return "";const p=drawerTrail[drawerTrail.length-1];
  const name=p.kind==="risk"?((riskById(p.id)||{}).title||""):((ANNEX_MAP[p.id]||CLAUSE_MAP[p.id]||{}).name||"");
  return `<button class="btn" id="dTrail" style="margin-bottom:10px">← 返回 ${esc(p.id)} ${esc(name)}</button>`}
function trailBack(){const p=drawerTrail.pop();if(!p)return;
  if(p.kind==="risk")openRiskDrawer(p.id,true);else openDrawer(p.id,!!lastList,true);
  const host=$("#drawerHost");
  p.open.forEach(i=>{const b=host.querySelector(`[data-casetoggle="${i}"]`),body=$("#rc"+i);if(b&&body){body.hidden=false;b.setAttribute("aria-expanded","true")}});
  const d=host.querySelector(".drawer");if(d)d.scrollTop=p.scroll}
document.addEventListener("click",e=>{if(e.target.closest("#dTrail")){e.preventDefault();trailBack()}});
function openDrawer(code,fromList,trail){
  if(!fromList)lastList=null;
  if(!trail&&(code!==drawerCode||!$("#drawerHost").innerHTML))drawerTrail=[];
  drawerCode=code;riskDrawerId=null;
  const isA=!!ANNEX_MAP[code]; const c=isA?ANNEX_MAP[code]:CLAUSE_MAP[code]; if(!c)return;
  const v=isA?ctl(code):cls(code);
  const rel=[...CASES,...customCases()].filter(x=>x.r.includes(code));
  markPicked(code);
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(c.name)}">
    <button class="btn x" data-close>關閉</button>
    ${drawerTrail.length?trailBackHTML():lastList?`<button class="btn" id="dBack" style="margin-bottom:10px">← 返回清單</button>`:""}
    <div class="code">${isA?code:"第 "+code+" 條"}${isA&&c.isNew?' <span class="tag">2022 新增</span>':""}</div>
    <h2>${esc(c.name)}</h2>
    <p class="lede" style="margin-bottom:6px">${esc(c.desc)}</p>
    <p class="note"><b>常見證據：</b>${esc(c.ev)}</p>
    ${isA?`<div style="margin:10px 0"><button class="btn" data-ftoggle="${code}" style="${FM[code]?"border-color:var(--focus);color:var(--focus)":""}">${FM[code]?"★ 取消重點標示":"☆ 標為重點"}</button></div>`:""}
    ${isA&&!FM[code]&&(cur()&&(cur().focusOff||[]).includes(code))?`<p class="note">這一項原本是系統建議的重點，已被你取消。</p>`:""}
    ${isA&&FM[code]?`<div class="why"><b>建議重點</b>：依目前專案的設定<ul>${FM[code].map(f=>`<li>${esc(FEATURE_MAP[f].label)}：${esc(FEATURE_MAP[f].why)}</li>`).join("")}</ul></div>`:""}
    ${isA&&NAC[code]?`<div class="why" style="background:var(--surface2)"><b style="color:var(--muted)">可能不適用</b>：${esc(NAC[code])}。是否排除仍須依風險評鑑決定。</div>`:""}
    ${isA?riskLinkHTML(code,v):""}
    ${isA?`<div id="dTrace">${traceHTML(traceChain(cur(),"ctl",code))}</div>`:""}
    <dl>
      ${isA?`<div><dt>適用性</dt><dd><select id="dApp">${APP.map(a=>`<option value="${a.v}" ${a.v===v.app?"selected":""}>${a.label}</option>`).join("")}</select></dd></div>
      <div><dt>納入／排除理由</dt><dd><input id="dReason" data-reason="${code}" autocomplete="off" placeholder="選擇或輸入理由，可複選" value="${esc(v.reason)}" class="${missingReason(v)?"warn":""}" aria-describedby="dReasonHint"><small id="dReasonHint" class="warnhint" ${missingReason(v)?"":"hidden"}>不適用的項目需要填寫排除理由，SoA 稽核時會檢查。</small></dd></div>
      <div><dt>實施方式</dt><dd><textarea id="dImpl" rows="2" placeholder="如何落實，例如依哪份程序、由誰執行">${esc(v.impl||"")}</textarea><button type="button" class="linkbtn pmlink" data-cprompt="${code}">AI 提示詞：撰寫實施方式與證據清單</button></dd></div>`:""}
      <div><dt>執行狀態</dt><dd><select id="dStatus">${STATUS.map(s=>`<option value="${s.v}" ${s.v===v.status?"selected":""}>${s.label}</option>`).join("")}</select></dd></div>
      <div><dt>負責人</dt><dd><input id="dOwner" data-owner autocomplete="off" value="${esc(v.owner)}" placeholder="從名單選擇或輸入新名字"></dd></div>
      <div><dt>協辦單位</dt><dd><input id="dCo" autocomplete="off" list="ownerList" value="${esc(v.co||"")}" placeholder="跨單位執行時填寫，多個用「、」分隔，例如：人資處、總務課"></dd></div>
      <div id="dVerRow" ${v.status===3?"":"hidden"}><dt>確認人／確認日期</dt><dd><div class="r2x"><input id="dVer" data-owner autocomplete="off" value="${esc(v.verifier||"")}" placeholder="確認證據的人，最好不是負責人" aria-label="確認人"><input id="dVerAt" value="${esc(v.verifiedAt||"")}" placeholder="例如 2026-10-30" aria-label="確認日期"></div><small id="dVerHint" class="saved"></small></dd></div>
      <div><dt>證據位置</dt><dd><input id="dEv" value="${esc(v.evidence)}" placeholder="例如：\\\\fileserver\\ISMS\\${esc(code)}"></dd></div>
    </dl>
    ${relatedDocsHTML(code)}
    <h3>修改紀錄</h3>
    <div id="dHist">${historyHTML(((cur()&&cur().log)||[]).filter(e=>e.c===code).slice(-10).reverse(),false)}</div>
    <h3 style="margin-top:18px">相關案例（${rel.length}）</h3>
    <div class="relcases">${rel.map((x,i)=>{const b=caseBrief(x,code);return `<div class="relc"><button class="relh" data-casetoggle="${i}" aria-expanded="false" aria-controls="rc${i}"><span class="chev" aria-hidden="true">▸</span>${b.custom?`<span class="ctag2">自訂</span>`:""}${esc(b.t)}</button>
      <div class="relbody" id="rc${i}" hidden>${b.s?`<p>${esc(b.s)}</p>`:""}${b.w?`<div class="rec"><b>為什麼</b>${esc(b.w)}</div>`:""}${b.e?`<div class="rec"><b>應留紀錄</b>${esc(b.e)}</div>`:""}
        ${b.others.length?`<div class="rec"><b>也對應到</b><div class="refs">${b.others.map(refChip).join("")}</div></div>`:""}
        <button class="linkbtn" data-casego="${esc(b.t)}">在案例搜尋中查看 →</button></div></div>`}).join("")||`<p class="note">目前沒有內建案例對應到這一項。</p>`}</div>
  </aside>`;
  const FIELDS={dApp:"app",dReason:"reason",dImpl:"impl",dStatus:"status",dOwner:"owner",dEv:"evidence",dVer:"verifier",dVerAt:"verifiedAt",dCo:"co"};
  /* 已驗證時記錄確認人與日期；確認人和負責人相同時提醒，稽核會視為自我確認 */
  const syncVer=()=>{const row=$("#dVerRow");if(!row)return;row.hidden=v.status!==3;
    if(v.status===3&&!v.verifiedAt){v.verifiedAt=todayStr();const d=$("#dVerAt");if(d)d.value=v.verifiedAt;saveSoon()}
    const h=$("#dVerHint");if(h){const self=selfVerified(v);h.textContent=!String(v.verifier||"").trim()?"沒有記錄確認人時，稽核準備會列為觀察":self?"確認人與負責人相同，稽核會視為自我確認，建議由其他人確認":"";h.classList.toggle("warn",self)}};
  const refreshHist=()=>{const h=$("#dHist");if(h)h.innerHTML=historyHTML(((cur()&&cur().log)||[]).filter(e=>e.c===code).slice(-10).reverse(),false)};
  const syncWarn=()=>{const r=$("#dReason");if(!r)return;const miss=missingReason(v);r.classList.toggle("warn",miss);$("#dReasonHint").hidden=!miss};
  Object.entries(FIELDS).forEach(([id,f])=>{const el=$("#"+id);if(!el)return;
    const fn=()=>{if(f==="co"){const n=normCo(el.value,v.owner);el.value=n;coList({co:n}).forEach(x=>addPerson(x,true))}
      if(setField(code,f,f==="verifier"?el.value.trim():f==="co"?normCo(el.value,v.owner):el.value)){syncWarn();syncVer();refreshHist();const t=$("#dTrace");if(t)t.innerHTML=traceHTML(traceChain(cur(),"ctl",code))}};
    el.addEventListener(el.tagName==="SELECT"||id==="dCo"?"change":"input",fn)});
  syncVer();
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{lastList=null;closeDrawer()}));
  const back=$("#dBack");if(back)back.addEventListener("click",()=>{renderOverviewQuiet();openList(lastList)});
  host.querySelectorAll("[data-casetoggle]").forEach(b=>b.addEventListener("click",()=>{const body=$("#rc"+b.dataset.casetoggle);const open=body.hidden;body.hidden=!open;b.setAttribute("aria-expanded",String(open))}));
  host.querySelectorAll("[data-casego]").forEach(b=>b.addEventListener("click",()=>{closeDrawer();searchQ=b.dataset.casego;tab="search";
    const si=$("#sInput"); if(si) si.value=searchQ; render(); if($("#sInput")) $("#sInput").value=searchQ;}));
  host.querySelector(".x").focus();
}
/* 追蹤鏈：稽核員從這一項往下追的路線，斷掉的地方標紅；點連結開啟相關的風險、控制措施或改善事項（可返回） */
const traceOpen={ctl:true,risk:false};   // 控制措施的鏈短，預設展開；風險頁欄位多，預設收合只看摘要
const TRACE_ST={ok:"✓",warn:"待補強",bad:"斷掉",idle:""};
function traceHTML(ch){
  const open=traceOpen[ch&&ch.kind];
  if(!ch)return "";
  const sum=ch.broken?`<span class="ag nc">斷在「${esc(ch.broken)}」</span>`:ch.warn?`<span class="ag obs">${ch.warn} 處待補強</span>`:`<span class="ag ok">✓ 完整</span>`;
  const lk=l=>`<button class="tlink ${l.state}" ${l.kind==="risk"?`data-risk="${esc(l.id)}"`:l.kind==="act"?`data-act="${esc(l.id)}"`:`data-open="${esc(l.id)}"`}>${esc(l.label)}${l.note?`<span>${esc(l.note)}</span>`:""}</button>`;
  return `<details class="trace" data-kind="${ch.kind}" ${open?"open":""}><summary><b>追蹤鏈</b><span class="note">稽核員會這樣往下追</span>${sum}</summary>
    <ol class="tchain">${ch.nodes.map(n=>`<li class="${n.state}"><span class="tdot" aria-hidden="true"></span><div class="tbody">
      <div class="th"><b>${esc(n.label)}</b>${n.clause?`<span class="mono rcl">${esc(n.clause)}</span>`:""}${TRACE_ST[n.state]?`<span class="tst">${TRACE_ST[n.state]}</span>`:""}</div>
      <div class="tt">${esc(n.text)}</div>${n.links&&n.links.length?`<div class="tlinks">${n.links.map(lk).join("")}</div>`:""}</div></li>`).join("")}</ol></details>`;
}
document.addEventListener("click",e=>{const s=e.target.closest(".trace>summary");if(s)traceOpen[s.parentElement.dataset.kind]=!s.parentElement.open});
function riskLinkHTML(code,v){
  const ids=RBC[code]||[];
  if(!ids.length)return String(v.reason||"").includes(RISK_REASON)?`<div class="why" style="background:var(--surface2)"><b style="color:var(--muted)">風險評鑑</b>：納入理由是風險評鑑結果，但目前沒有風險引用這一項。可到「風險評鑑」把它加進對應的風險。</div>`:"";
  return `<div class="why rlink ${v.app==="N"?"bad":""}"><b>處理以下風險</b>${v.app==="N"?"（但目前判為不適用，請確認）":v.app===""?"（SoA 尚未判定）":""}
    <div class="rel" style="margin-top:6px">${ids.map(id=>{const r=riskById(id);return `<button data-risk="${id}"><span class="mono">${id}</span> ${esc(r&&r.title||"")} ${r?lvlBadge(inherentScore(r)):""}</button>`}).join("")}</div>
    ${v.app===""?`<button class="btn" data-apply="${code}" style="margin-top:8px">設為適用，理由填「${RISK_REASON}」</button>`:""}</div>`;
}
function renderOverviewQuiet(){if(tab==="overview")renderOverview()}
function closeDrawer(){$("#drawerHost").innerHTML="";drawerTrail=[];drawerCode=null;riskDrawerId=null;if(tab!=="search")render();else renderSearchResult()}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#drawerHost").innerHTML)closeDrawer()});
document.addEventListener("click",e=>{const o=e.target.closest("[data-open]");if(!o)return;e.preventDefault();
  if(o.closest(".drawer")&&o.dataset.open!==drawerCode&&pushTrail())openDrawer(o.dataset.open,!!lastList,true);
  else openDrawer(o.dataset.open)});

/* ================= 深淺色切換 =================
   第一次跟隨系統設定；按下後記住選擇（只存在這個瀏覽器，存取失敗時仍可切換） */
const THEME_KEY="isms-mapper-theme";
const sysDark=()=>matchMedia("(prefers-color-scheme: dark)").matches;
function currentTheme(){const t=document.documentElement.dataset.theme;return t||(sysDark()?"dark":"light")}
function applyTheme(t){
  if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;
  const dark=currentTheme()==="dark",b=$("#themeBtn");
  if(b){b.innerHTML=`<span aria-hidden="true">${dark?"☀":"☾"}</span><span class="tlabel">${dark?"淺色":"深色"}</span>`;
    b.setAttribute("aria-label",dark?"切換為淺色模式":"切換為深色模式");b.setAttribute("aria-pressed",String(dark))}
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",dark?"#16211f":"#0e5a6b");
}
(function(){let t=null;try{t=localStorage.getItem(THEME_KEY)}catch(e){}
  applyTheme(t==="dark"||t==="light"?t:null);
  $("#themeBtn").addEventListener("click",()=>{const n=currentTheme()==="dark"?"light":"dark";applyTheme(n);try{localStorage.setItem(THEME_KEY,n)}catch(e){}});
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{if(!document.documentElement.dataset.theme)applyTheme(null)});
})();
/* 自訂案例的新增與編輯 */
function openCaseDrawer(id){
  const p=cur();if(!p)return;
  const old=id?customCases().find(c=>c.id===id):null;
  const draft=old?{...old,k:old.k.join("、"),r:old.r.join("、")}:{t:searchQ.trim()&&!search(searchQ,customCases()).cases.length?searchQ.trim():"",s:"",k:"",r:"",w:"",e:""};
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="自訂案例">
    <button class="btn x" data-close>關閉</button>
    <div class="code">${old?old.id+"　":""}自訂案例</div><h2>${old?"編輯自訂案例":"新增自訂案例"}</h2>
    <p class="note">只存在這個專案，匯出專案檔時會一起帶走。</p>
    <dl>
      <div><dt>情境標題（必填）</dt><dd><input id="cT" maxlength="80" value="${esc(draft.t)}" placeholder="例如：產線電腦插入來路不明的 USB"></dd></div>
      <div><dt>情境描述</dt><dd><textarea id="cS" rows="2" maxlength="300" placeholder="發生了什麼事">${esc(draft.s)}</textarea></dd></div>
      <div><dt>搜尋關鍵字</dt><dd><input id="cK" value="${esc(draft.k)}" placeholder="以「、」分隔，例如：產線、USB、病毒"></dd></div>
      <div><dt>對應條款與控制措施（必填）</dt><dd><input id="cR" value="${esc(draft.r)}" placeholder="例如：A.8.7、A.7.10、6.1.2"><div id="cRchk" class="saved" style="margin-top:4px"></div><div id="cSugg"></div></dd></div>
      <div><dt>為什麼對應這些條款</dt><dd><textarea id="cW" rows="2" maxlength="300">${esc(draft.w)}</textarea></dd></div>
      <div><dt>應留紀錄</dt><dd><input id="cE" maxlength="300" value="${esc(draft.e)}" placeholder="例如：媒體使用申請、端點管控報表"></dd></div>
    </dl>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="cSave">${old?"儲存":"新增"}</button><button class="btn" data-close>取消</button>${old?`<button class="btn danger" id="cDel" style="margin-left:auto">刪除</button>`:""}</div>
  </aside>`;
  const chk=()=>{const codes=parseRefCodes($("#cR").value);
    $("#cRchk").innerHTML=codes.length?"已辨識："+codes.map(c=>`<span class="mono">${c}</span> ${esc((ANNEX_MAP[c]||CLAUSE_MAP[c]).name)}`).join("、"):"尚未辨識到有效的編號";
    const sug=search([$("#cT").value,$("#cS").value,$("#cK").value].join(" ")).refs.map(x=>x.code).filter(c=>!codes.includes(c)).slice(0,6);
    $("#cSugg").innerHTML=sug.length?`<div class="saved" style="margin:6px 0 4px">依描述建議：</div><div class="hints" style="margin:0">${sug.map(c=>`<button class="chip" data-addref="${c}">＋ ${c} ${esc((ANNEX_MAP[c]||CLAUSE_MAP[c]).name)}</button>`).join("")}</div>`:"";
    $("#cSave").disabled=!$("#cT").value.trim()||!codes.length};
  ["cT","cS","cK","cR"].forEach(i=>$("#"+i).addEventListener("input",chk));
  $("#cSugg").addEventListener("click",e=>{const b=e.target.closest("[data-addref]");if(!b)return;const v=$("#cR").value.trim();$("#cR").value=(v?v+"、":"")+b.dataset.addref;chk()});
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{host.innerHTML="";renderSearchResult()}));
  $("#cSave").addEventListener("click",()=>{
    const c=sanitizeCase({id:old?old.id:nextCaseId(p),t:$("#cT").value,s:$("#cS").value,k:splitKeywords($("#cK").value),r:parseRefCodes($("#cR").value),w:$("#cW").value,e:$("#cE").value});
    if(!c||!c.r.length)return;
    if(!c.k.length)c.k=[c.t];
    const list=customCases(),i=list.findIndex(x=>x.id===c.id);if(i>=0)list[i]=c;else list.push(c);
    touchRisk();host.innerHTML="";searchQ=c.k[0];const si=$("#sInput");if(si)si.value=searchQ;renderSearchResult();toast(old?"已更新自訂案例":"已新增自訂案例："+c.t)});
  const del=$("#cDel");if(del)del.addEventListener("click",()=>{const list=customCases(),i=list.findIndex(x=>x.id===old.id);if(i<0)return;
    list.splice(i,1);touchRisk();host.innerHTML="";renderSearchResult();
    undoToast("已刪除自訂案例："+old.t,()=>{list.splice(i,0,old);touchRisk();renderSearchResult()})});
  chk();$("#cT").focus();
}
/* ================= INIT ================= */
$("#tabs").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;
  if(!cur()&&NEEDS_PROJECT.has(b.dataset.tab)){toast("請先建立專案，或從首頁開啟一個範例");return}
  // 換分頁時關掉右側詳細頁（寬螢幕沒有遮罩，詳細頁不會擋住選單）
  if($("#drawerHost").innerHTML){$("#drawerHost").innerHTML="";drawerTrail=[];drawerCode=null;riskDrawerId=null;lastList=null}
  tab=b.dataset.tab;render();window.scrollTo(0,0)});
$("#projSel").addEventListener("change",e=>{if(e.target.value)openProject(e.target.value,tab==="home"?"overview":tab)});
$("#newBtn").addEventListener("click",goNew);
tab="home";
try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){storeOK=false}
render();

/* 側欄的待辦數字：逾期的風險處理計畫、稽核準備可能不符合、逾期的改善事項 */
function updateNavBadges(){
  const p=cur(),now=Date.now();
  const set=(k,n,why,soft)=>{const el=document.querySelector(`[data-badge="${k}"]`);if(!el)return;el.hidden=!n;el.textContent=n?String(n):"";el.classList.toggle("soft",!!soft);
    const b=el.closest("button");if(b)b.setAttribute("aria-label",b.querySelector(".tl").textContent+(n?`，${n} ${why}`:""))};
  if(!p){["risks","annex","clauses","audit","improve"].forEach(k=>set(k,0));return}
  // 附錄 A：未決定適用性＋適用但還沒實施；條款 4–10：還沒實施的條款
  set("annex",ANNEX.filter(c=>{const v=(p.controls||{})[c.code]||{};return !v.app||(v.app==="Y"&&(v.status||0)<2)}).length,"項待判定或待實施",true);
  set("clauses",CLAUSES.filter(c=>(((p.clauses||{})[c.code]||{}).status||0)<2).length,"條待實施",true);
  set("risks",(p.risks||[]).filter(r=>{const d=planDue(r,now);return d&&d.state==="late"}).length,"項處理計畫逾期");
  // 還沒有適用的控制措施時，稽核準備幾乎每項都會是可能不符合，不顯示數字以免干擾
  const hasApp=ANNEX.some(c=>((p.controls||{})[c.code]||{}).app==="Y");
  set("audit",hasApp?auditReadiness(p,now).flatMap(x=>x.items).filter(x=>x.grade==="nc").length:0,"項可能不符合");
  set("improve",(p.actions||[]).filter(x=>actionOverdue(x,now)).length,"項改善事項逾期");
}
/* 圖示窄欄：手動收合（記在這台瀏覽器），或在筆電寬度打開右側詳細頁時暫時收合 */
(function(){const host=$("#drawerHost"),tog=$("#sideTog"),B=document.body;if(!host||!tog)return;
  const KEYC="isms-side-collapsed",mqTmp=matchMedia("(min-width:961px) and (max-width:1599px)"),mqDesk=matchMedia("(min-width:961px)");
  let collapsed=false;try{collapsed=localStorage.getItem(KEYC)==="1"}catch(e){}
  // 記下展開時標誌列的高度，收合時沿用，圖示才不會往上移
  const sb=document.querySelector(".sbrand");const keepH=()=>{if(sb&&!B.classList.contains("rail"))B.style.setProperty("--sbrand-h",sb.offsetHeight+"px")};keepH();
  const upd=()=>{keepH();const drawer=!!host.querySelector(".drawer"),tmp=drawer&&!collapsed&&mqTmp.matches;
    B.classList.toggle("drawer-open",drawer);B.classList.toggle("side-collapsed",collapsed);
    B.classList.toggle("rail-tmp",tmp);const rail=mqDesk.matches&&(collapsed||tmp);B.classList.toggle("rail",rail);
    tog.setAttribute("aria-expanded",String(!collapsed));const t=collapsed?"展開選單":"收合選單";tog.setAttribute("aria-label",t);tog.querySelector(".stl").textContent=t;if(collapsed)tog.dataset.tip=t;else delete tog.dataset.tip;
    // 窄欄只剩圖示時，滑過顯示名稱
    document.querySelectorAll("#tabs button[data-tab]").forEach(b=>{if(rail)b.dataset.tip=b.querySelector(".tl").textContent;else delete b.dataset.tip});
    dock()};
  // 超寬螢幕：內容右邊還放得下詳細頁時，詳細頁直接接在內容右側（不加暗色遮罩，內容仍可操作），視線不用橫跨整個螢幕
  const main=document.querySelector("main"),DW=460,GAP=20;
  const dock=()=>{const drawer=!!host.querySelector(".drawer");let ok=false,left=0;
    if(drawer&&mqDesk.matches&&main){const r=main.getBoundingClientRect(),pr=parseFloat(getComputedStyle(main).paddingRight)||0;
      left=Math.round(r.right-pr+GAP);ok=innerWidth-left>=DW+12}
    B.classList.toggle("dock",ok);if(ok)B.style.setProperty("--dock-l",left+"px");else B.style.removeProperty("--dock-l")};
  addEventListener("resize",dock);
  // 收合／展開有 0.2 秒的動畫，動畫結束後再算一次版面，避免詳細頁停在舊位置蓋住內容
  B.addEventListener("transitionend",e=>{if(e.target===B&&e.propertyName==="padding-left")dock()});
  tog.addEventListener("click",()=>requestAnimationFrame(dock));
  tog.addEventListener("click",()=>{const tp=document.querySelector(".tip");if(tp)tp.hidden=true;B.classList.add("notrans");requestAnimationFrame(()=>requestAnimationFrame(()=>B.classList.remove("notrans")));collapsed=!collapsed;try{localStorage.setItem(KEYC,collapsed?"1":"0")}catch(e){}upd()});
  new MutationObserver(upd).observe(host,{childList:true});
  (mqTmp.addEventListener?mqTmp.addEventListener("change",upd):mqTmp.addListener(upd));
  upd();
})();
/* 點左上角標誌回到首頁（收合按鈕本身除外） */
document.querySelectorAll(".sbrand,.mbrand").forEach(el=>{
  const go=e=>{if(e.target.closest("button"))return;const h=document.querySelector('#tabs [data-tab="home"]');if(h)h.click()};
  el.addEventListener("click",go);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go(e)}})});
/* 平板與手機：上方列的選單鈕開關側欄 */
(function(){const btn=$("#menuBtn"),scrim=$("#sideScrim");if(!btn)return;
  const setOpen=o=>{document.body.classList.toggle("sideopen",o);btn.setAttribute("aria-expanded",o);scrim.hidden=!o;if(o){const sel=$("#tabs [aria-selected=\"true\"]");if(sel)sel.focus({preventScroll:true})}};
  btn.addEventListener("click",()=>setOpen(!document.body.classList.contains("sideopen")));
  scrim.addEventListener("click",()=>setOpen(false));
  $("#tabs").addEventListener("click",e=>{if(e.target.closest("[data-tab]"))setOpen(false)});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("sideopen")){setOpen(false);btn.focus()}});
})();
/* 分頁列：還能往右捲時右側淡出，捲到底就取消 */
(function(){const t=document.getElementById("tabs");if(!t)return;
  const upd=()=>t.classList.toggle("atend",t.scrollLeft+t.clientWidth>=t.scrollWidth-4);
  t.addEventListener("scroll",upd,{passive:true});window.addEventListener("resize",upd);upd();
  // 目前分頁在畫面外時捲進來
  t.addEventListener("click",()=>setTimeout(()=>{const b=t.querySelector('[aria-selected="true"]');if(b)b.scrollIntoView({block:"nearest",inline:"nearest"});upd()},0));
})();
document.addEventListener("input",e=>{const el=e.target;if(el.matches&&el.matches("[data-reason],input[data-f=evidence]"))el.title=el.value});
