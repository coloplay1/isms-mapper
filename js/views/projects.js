/* ISMS 條款對照台：專案管理、文件管制、年度循環與年度比較
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

let pendingDelete=null;
function renderProjects(){
  const list=Object.values(S.projects).sort((a,b)=>b.updated-a.updated);
  const p=cur();
  const ind=p?`<div class="panel" id="indBox" style="scroll-margin-top:120px"><h3>產業與業務特性</h3>
      <p class="note" style="margin:0 0 10px">用來標示附錄 A 的建議重點與相關法規，只做標示，不會改變判定。</p>
      <label class="lbl">產業<select id="pInd">${industryOptions(p.industry||"")}</select></label>
      <div class="fchips" style="margin-top:10px">${featureChips(projFeatures(p),"pF")}</div>
      <div class="form" style="align-items:center"><button class="btn primary" id="indSave">套用</button><span class="fcount" id="pCount"></span></div>
      ${p.sample?`<p class="note" style="margin:8px 0 0">範例中的調整不會儲存。</p>`:""}
    </div>`:"";
  const store=p&&!p.sample?`<div class="panel" id="storePanel"><h3>備份與儲存狀態</h3>
    <ul class="kvlist">
      <li><span>上次匯出專案檔</span><b>${p.lastBackupAt?fmtDate(p.lastBackupAt)+" "+fmtTime(new Date(p.lastBackupAt)):"從未"}</b></li>
      <li><span>之後的修改筆數</span><b>${p.changesSinceBackup||0}</b></li>
      <li><span>瀏覽器持久儲存</span><b id="persistVal">檢查中</b></li>
      <li><span>本工具資料大小</span><b id="usageVal">檢查中</b></li>
    </ul>
    <p class="note" style="margin:10px 0 0">修改超過 ${BACKUP_CHANGES} 筆或距上次備份超過 ${BACKUP_DAYS} 天時，頁面上方會提醒備份。清除瀏覽資料會刪除本工具的資料，請定期匯出專案檔。</p>
  </div>`:"";
  $("#view-projects").innerHTML=`<h2>專案管理</h2><p class="lede">切換與設定專案、建立新年度、匯出與備份。資料自動儲存在這個瀏覽器，換電腦或清除瀏覽資料前請先匯出專案檔。</p>
  <div class="grid2 pgrid"><div class="pcol">
    <div class="panel"><div class="secthead"><h3>我的專案</h3><button class="btn" id="pNew" style="margin-left:auto">＋ 新專案</button><button class="btn" id="jsonIn">匯入專案檔</button><button class="btn" id="xlsxIn">從 Excel 匯入</button></div>
      ${list.length?projRows(list,"projects"):`<div class="pempty">還沒有自己的專案。可以建立新專案，或匯入之前匯出的專案檔、填好的 SoA／風險評鑑 Excel。</div>`}
    </div>
    ${!p?"":p.sample?`<div class="panel"><h3>目前專案：${esc(p.name)}</h3><p class="note">這是範例專案，不能重新命名或匯出專案檔。想保留內容，請先複製成自己的專案。</p>
      <div class="form"><button class="btn primary" id="pCopy">以此範例建立我的專案</button><button class="btn" id="xls2">匯出稽核用 SoA</button><button class="btn" id="xlsFull2">匯出工作底稿</button></div></div>`:
    `<div class="panel"><h3>目前專案</h3>
      <div class="pform">
        <label class="lbl">專案名稱<span class="form" style="margin:0"><input id="renameIn" value="${esc(p.name)}" ${p.archived?"disabled":""}><button class="btn" id="renameBtn" ${p.archived?"disabled":""}>重新命名</button></span></label>
        <label class="lbl">驗證範圍<span class="form" style="margin:0"><input id="scopeIn" ${p.archived?"disabled":""} value="${esc(p.scope||"")}" placeholder="例如：總部資訊系統與客服中心"><button class="btn" id="scopeBtn" ${p.archived?"disabled":""}>更新範圍</button></span></label>
      </div>
      <div class="form"><button class="btn primary" id="xls2">匯出稽核用 SoA</button><button class="btn" id="xlsFull2">匯出工作底稿</button><button class="btn" id="jsonOut">匯出專案檔（JSON）</button>${p.archived?"":`<button class="btn" data-arch="1" data-tip="年度結束、驗證完成後封存，保留當時的完整狀態">封存為唯讀</button>`}</div>
      <p class="note" style="margin:10px 0 0"><b>稽核用 SoA</b>：正式文件格式（主題、編號、名稱、適用性、理由代碼、執行狀態、實施方式／排除理由、證據位置），統計用公式計算，可直接提供稽核。<b>工作底稿</b>：另含產業建議、關聯風險、風險登錄表、風險評鑑準則、連動檢查、改善追蹤、條款 4–10 檢核、統計摘要與修改紀錄，供內部追蹤。專案檔可在其他電腦匯入繼續編輯。</p>
    </div>`}
  </div>
  <div class="pcol">
    ${p?cycleBox(p):""}
    ${store}
  </div></div>
  ${p&&compareOpen?comparePanel(p):""}
  ${p?`<div class="grid2e">${ind}${docPanel(p)}</div>`:""}
  ${p?peoplePanel(p):""}
  ${p?`<div class="panel" style="margin-top:18px"><div class="secthead"><h3>最近修改</h3><span class="note">共 ${(p.log||[]).length} 筆，顯示最近 30 筆。完整紀錄會一併匯出到 Excel。</span></div>
    ${historyHTML((p.log||[]).slice(-30).reverse(),true)}</div>`:""}`;
  const v=$("#view-projects");
  const on=(id,fn)=>{const el=$("#"+id);if(el)el.addEventListener("click",fn)};
  on("pNew",()=>goNew());
  on("xlsxIn",()=>$("#xlsxFile").click());
  const dp=$("#docForm");if(dp)dp.addEventListener("input",e=>{const k=e.target.dataset.doc;if(!k)return;const p=cur();
    p.doc=sanitizeDoc({...(p.doc||{}),[k]:e.target.value});if(!p.sample){p.changesSinceBackup=(p.changesSinceBackup||0)+1}saveSoon();
    const d=p.doc,need=docNeedKeys(d);dp.querySelectorAll("[data-doc]").forEach(el=>el.classList.toggle("need",need.includes(el.dataset.doc)));
    const h=$("#docHint");if(h){h.textContent=docHint(d);h.classList.toggle("ok",!need.length)}
    const sv=$("#docSaved");if(sv&&!p.sample)sv.textContent="已自動儲存 "+new Date().toTimeString().slice(0,5)});
  if($("#storePanel")){ensurePersist().then(()=>{const el=$("#persistVal");if(el)el.textContent={yes:"已啟用",no:"未啟用（瀏覽器未同意）",unknown:"此瀏覽器不支援"}[persistState]});
    storageInfo().then(i=>{const el=$("#usageVal");if(el)el.textContent=`約 ${i.local} KB（瀏覽器上限通常約 5 MB）`})}
  if($("#indBox")){wireIndustry(v,"pInd","pF","pCount");
    on("indSave",()=>{const p=cur();p.industry=$("#pInd").value;p.features=readFeatures(v,"pF");save();resetBuilt();refreshFocus();toast("已套用：建議重點 "+Object.keys(FM).length+" 項")})}
  on("pCopy",()=>{copying=true;tab="overview";render();window.scrollTo(0,0)});
  on("renameBtn",()=>{const n=$("#renameIn").value.trim();if(n){cur().name=n;save();render();toast("已重新命名")}});
  on("scopeBtn",()=>{cur().scope=$("#scopeIn").value.trim();save();toast("已更新驗證範圍")});
  on("xls2",()=>exportExcel("audit"));on("xlsFull2",()=>exportExcel());
  on("cyNew",openRolloverDrawer);
  on("cyCmp",()=>{compareOpen=!compareOpen;renderProjects();if(compareOpen){const el=$("#cmpPanel");if(el)el.scrollIntoView({block:"start"})}});
  on("cmpClose",()=>{compareOpen=false;renderProjects()});
  on("cmpXls",exportComparison);
  const cs=$("#cmpBase");if(cs)cs.addEventListener("change",()=>{cmpBase=cs.value;renderProjects();$("#cmpBase").focus()});
  on("jsonOut",exportJSON);
  on("jsonIn",()=>$("#importFile").click());
}
/* ---------- 年度循環 ---------- */
let compareOpen=false,cmpBase="baseline";
function compareBases(p){
  const out=[];
  if(p.baseline)out.push({id:"baseline",label:`${p.baseline.label}（建立新年度時保存）`,base:p.baseline});
  Object.values(S.projects).filter(x=>x.id!==p.id).sort((a,b)=>b.updated-a.updated)
    .forEach(x=>out.push({id:x.id,label:`${x.name}${x.period?"｜"+x.period:""}`,base:{...x,label:x.period||x.name}}));
  return out;
}
function cycleBox(p){
  const can=compareBases(p).length>0;
  return `<div class="panel" id="cycBox" style="display:grid;gap:8px">
    <h3 style="margin:0">年度循環</h3>
    ${p.period||p.baseline?`<p class="note" style="margin:0">${p.period?"本專案："+esc(p.period):""}${p.period&&p.baseline?"｜":""}${p.baseline?`比較基準：${esc(p.baseline.label)}（${fmtDate(p.baseline.at)} 保存）`:""}</p>`:""}
    <p class="note" style="margin:0">每年重新評估風險、更新 SoA、準備管理審查時，可以從這個專案建立新年度，再和去年比較差異。</p>
    <div class="form" style="margin-top:0"><button class="btn" id="cyNew">建立新年度</button><button class="btn" id="cyCmp" ${can?"":`disabled data-tip="需要去年的快照或另一個專案"`} aria-expanded="${compareOpen}">${compareOpen?"收合比較":"與去年比較"}</button></div>
  </div>`;
}
function openRolloverDrawer(){
  const p=cur();if(!p)return;
  const np=nextPeriod(p,new Date());
  const nRisk=(p.risks||[]).filter(r=>inherentScore(r)).length;
  const nVer=Object.values(p.controls||{}).filter(v=>v.status===3).length+Object.values(p.clauses||{}).filter(v=>v.status===3).length;
  const nAct=(p.actions||[]).filter(a=>a.status!==ACTION_CLOSED).length;
  const d=sanitizeDoc(p.doc);
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="建立新年度">
    <button class="btn x" data-close>關閉</button>
    <div class="code">條款 6.1、9.3</div><h2>建立新年度</h2>
    <p class="lede">以「${esc(p.name)}」為基礎複製一份新專案，原專案保持不變。新專案會保存去年的快照，之後可以直接比較兩年的差異。</p>
    <dl>
      <div><dt>新專案名稱</dt><dd><input id="roName" value="${esc(np.name)}" maxlength="120"></dd></div>
      <div><dt>新年度標示</dt><dd><input id="roPer" value="${esc(np.period)}" maxlength="20"></dd></div>
      <div><dt>去年標示</dt><dd><input id="roPrev" value="${esc(np.prevLabel)}" maxlength="20"></dd></div>
    </dl>
    <h3>會自動處理</h3>
    <ul class="rolist">
      <li>保留適用性、納入或排除理由、實施方式、負責人與風險內容</li>
      <li>${nVer?`<b>${nVer}</b> 項「已驗證」改為「已實施」，`:"「已驗證」改為「已實施」，"}提醒今年重新收集證據</li>
      <li>${nRisk?`<b>${nRisk}</b> 項風險`:"風險"}保留去年分數作為起點，標示「待重新評估」；擁有者核准需重新取得</li>
      <li>文件版次 ${esc(d.ver||"（未填）")} → ${esc(bumpVersion(d.ver)||"（未填）")}，日期與核准日期清空，狀態改回「草案」</li>
      <li>${nAct?`<b>${nAct}</b> 項`:""}未結案的改善事項帶入新年度繼續追蹤，已確認有效的留在去年的紀錄</li>
      <li>修改紀錄從新年度開始重新記錄</li>
      <li>去年的專案會封存為唯讀，保留當時的完整狀態；需要修正時可在專案管理解除封存</li>
    </ul>
    <div style="display:flex;gap:8px;margin-top:18px"><button class="btn primary" id="roGo">建立</button><button class="btn" data-close>取消</button></div>
  </aside>`;
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  $("#roGo").addEventListener("click",()=>{
    const {project:np2,summary:sm}=rolloverProject(p,{name:$("#roName").value.trim()||np.name,period:$("#roPer").value.trim(),prevLabel:$("#roPrev").value.trim()});
    if(S.projects[p.id]){S.projects[p.id].archived=true;delete RO_COPY[p.id]}   // 去年的專案封存為唯讀，避免誤改
    S.projects[np2.id]=np2;S.activeId=np2.id;copying=false;cmpBase="baseline";compareOpen=false;
    $("#drawerHost").innerHTML="";save();resetBuilt();tab="overview";render();window.scrollTo(0,0);ensurePersist();
    toast(`已建立「${np2.name}」：${sm.downgraded+sm.clauses} 項改回已實施、${sm.reassess} 項風險待重新評估${sm.carried?`、${sm.carried} 項改善事項帶入`:""}`);
  });
  $("#roName").focus();
}
function currentBase(p){
  const list=compareBases(p);
  return list.find(x=>x.id===cmpBase)||list[0]||null;
}
function cmpTable(head,rows,empty){
  return rows.length?`<div class="table-wrap"><table class="cmptable"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,k)=>`<td${k===0?' class="code"':""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:`<p class="note">${empty}</p>`;
}
function comparePanel(p){
  const list=compareBases(p),b=currentBase(p);if(!b)return "";
  const d=compareProjects(b.base,p),ps=d.planStats;
  const sign=n=>n>0?`<span class="up">+${n}</span>`:n<0?`<span class="down">${n}</span>`:`<span class="saved">0</span>`;
  const code=c=>`<button class="ref mono" data-open="${c}">${c}</button>`;
  const rid=r=>(p.risks||[]).some(x=>x.id===r)?`<button class="ref mono" data-risk="${r}">${r}</button>`:`<span class="mono">${r}</span>`;
  const ca=id=>(p.actions||[]).some(x=>x.id===id)?`<button class="ref mono" data-act="${id}">${id}</button>`:`<span class="mono">${id}</span>`;
  const blk=(title,n,body)=>`<details class="cmpblk" ${n&&n<=12?"open":""}><summary><b>${title}</b><span class="count">${n} 項</span></summary>${body}</details>`;
  const res={"已完成":"ok","進行中":"","逾期未完成":"warn","狀態未填":"","風險已移除":""};
  const st=[...d.statusUp.map(x=>[code(x.code),esc(x.name),x.from,x.to,`<span class="up">進步</span>`]),
    ...d.statusDown.map(x=>[code(x.code),esc(x.name),x.from,x.to,x.from==="已驗證"&&x.to==="已實施"?`<span class="saved">待重新驗證</span>`:`<span class="down">退步</span>`])];
  const rk=[...d.added.map(r=>[rid(r.id),"新增",esc(r.title),"—",lvlBadge(inherentScore(r))]),
    ...d.removed.map(r=>[rid(r.id),"移除",esc(r.title),lvlBadge(inherentScore(r)),"—"]),
    ...d.changed.map(x=>[rid(x.id),x.dir==="up"?`<span class="down">分數上升</span>`:`<span class="up">分數下降</span>`,esc(x.title),lvlBadge(x.from)+(x.rFrom!==x.rTo?`<div class="saved">殘餘 ${x.rFrom||"—"}</div>`:""),lvlBadge(x.to)+(x.rFrom!==x.rTo?`<div class="saved">殘餘 ${x.rTo||"—"}</div>`:"")])];
  return `<div class="panel" style="margin-top:18px" id="cmpPanel">
    <div class="secthead"><h3>年度比較</h3><span class="note">管理審查（9.3.2）的輸入資料：前次決議處理情形、風險評鑑結果與處理計畫狀態</span></div>
    <div class="filters">
      <label class="cmpsel">比較基準<select id="cmpBase">${list.map(x=>`<option value="${esc(x.id)}" ${x.id===b.id?"selected":""}>${esc(x.label)}</option>`).join("")}</select></label>
      <button class="btn primary" id="cmpXls" style="margin-left:auto">匯出比較 Excel</button><button class="btn" id="cmpClose">收合</button>
    </div>
    ${d.criteriaChanged?`<p class="warnhint">兩個年度的風險準則不同，等級統計以本期準則計算。</p>`:""}
    <div class="table-wrap cmpsum"><table class="cmptable sum"><thead><tr><th>項目</th><th>${esc(d.base.label)}</th><th>${esc(d.cur.label)}</th><th>增減</th></tr></thead><tbody>
      ${d.summary.map(r=>`<tr><td>${esc(r.label)}</td><td class="num">${r.from}</td><td class="num">${r.to}</td><td class="num">${sign(r.diff)}</td></tr>`).join("")}

    </tbody></table></div>
    <p class="cmpplan"><b>去年處理計畫</b>共 ${ps.total} 項：完成 ${ps.done}、進行中 ${ps.open}、<span class="${ps.overdue?"down":""}">逾期 ${ps.overdue}</span>${ps.unknown?`、狀態未填 ${ps.unknown}`:""}、風險已移除 ${ps.removed}</p>
    ${blk("前次改善事項處理情形",d.prevActions.length,cmpTable(["編號","類型","事項","負責人","結果"],d.prevActions.map(x=>[ca(x.id),esc(ACTION_TYPE_MAP[x.type].label),esc(x.title),esc(x.owner),`<span class="rstate ${{"已結案":"ok","逾期未完成":"warn"}[x.result]||""}">${esc(x.result)}</span>`]),"比較基準沒有改善事項。可在「改善追蹤」分頁登錄稽核發現與管理審查決議。"))}
    ${blk("適用性變更",d.appChanges.length,cmpTable(["編號","控制措施",d.base.label,d.cur.label,"本期理由"],d.appChanges.map(x=>[code(x.code),esc(x.name),x.from,x.to,esc(x.reason)||`<span class="warnhint" style="display:inline">未填理由</span>`]),"適用性沒有變更。"))}
    ${blk("實施狀態變化",st.length,cmpTable(["編號","控制措施",d.base.label,d.cur.label,"變化"],st,"實施狀態沒有變化。"))}
    ${blk("風險變更",rk.length,cmpTable(["編號","類型","風險",d.base.label,d.cur.label],rk,"風險沒有增刪，分數也沒有變動。"))}
    ${blk("去年處理計畫追蹤",d.plans.length,cmpTable(["編號","風險","處理計畫","預計完成","結果"],d.plans.map(x=>[rid(x.id),esc(x.title),esc(x.plan),esc(x.due),`<span class="rstate ${res[x.result]}">${x.result}</span>`]),"去年沒有需要處理的風險。"))}
    <p class="note" style="margin-top:12px">Excel 包含比較摘要、前次改善事項、適用性變更、實施狀態變化、風險變更與處理計畫追蹤，可附在管理審查會議紀錄。內外部議題變化、利害關係者回饋等其他輸入請另行準備。</p>
  </div>`;
}
function exportComparison(){
  if(typeof writeXlsxFile!=="function"){toast("Excel 元件沒有載入，請確認 vendor/write-excel-file.min.js 存在");return}
  const p=cur(),b=currentBase(p);if(!b)return;
  writeXlsxFile(buildComparisonWorkbook(p,b.base)).toBlob()
    .then(blob=>saveFile(`年度比較_${safeName(p.name)}_${new Date().toISOString().slice(0,10)}.xlsx`,blob,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
    .catch(err=>{console.error(err);toast("Excel 產生失敗："+(err&&err.message||err))});
}
const DOC_NEED=["approver","approvedAt","status"];
function docNeedKeys(d){return d.status==="已核准"?[]:DOC_NEED.filter(k=>k==="status"||!String(d[k]||"").trim())}
function docHint(d){const n=docNeedKeys(d);if(!n.length)return "已核准，核准資訊會印在匯出的 Excel 表頭。";
  const f=n.filter(k=>k!=="status").map(k=>({approver:"核准人",approvedAt:"核准日期"})[k]);
  return `要完成核准：${f.length?`填寫${f.join("、")}，並`:""}把狀態改為「已核准」。`}
function docPanel(p){
  const d=sanitizeDoc(p.doc),need=docNeedKeys(d);
  return `<div class="panel" id="docctl" style="margin-top:18px;scroll-margin-top:120px"><div class="secthead"><h3>文件管制資訊</h3><span class="note">會印在匯出 Excel 每個工作表的表頭（條款 7.5）。正式送審前請填寫並完成簽核。</span><span class="saved" id="docSaved" style="margin-left:auto">${p.sample?"範例不會儲存":"輸入後自動儲存"}</span></div>
    <p class="dochint ${need.length?"":"ok"}" id="docHint">${esc(docHint(d))}</p>
    <div id="docForm" class="docgrid">
      ${DOC_FIELDS.map(([k,l])=>`<label>${l}<input data-doc="${k}" value="${esc(d[k])}" ${k==="date"||k==="approvedAt"?'placeholder="例如 2026/10/25"':""} class="${need.includes(k)?"need":""}"></label>`).join("")}
      <label>狀態<select data-doc="status" class="${need.includes("status")?"need":""}">${DOC_STATUS.map(x=>`<option ${x===d.status?"selected":""}>${x}</option>`).join("")}</select></label>
    </div>${p.sample?`<p class="note" style="margin:8px 0 0">範例中的修改不會儲存。</p>`:""}</div>`;
}
document.getElementById("importFile").addEventListener("change",e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  if(f.size>MAX_IMPORT_BYTES){toast("檔案超過 5 MB，不像是本工具匯出的專案檔");return}
  const rd=new FileReader();
  rd.onload=()=>{try{
      const d=JSON.parse(rd.result);
      if(isObj(d)&&d.app&&d.app!=="isms-mapper")throw new Error("不是本工具的檔案");
      const p=sanitizeProject(isObj(d)&&d.project?d.project:d);
      S.projects[p.id]=p;S.activeId=p.id;save();resetBuilt();tab="overview";render();toast("已匯入："+p.name)}
    catch(err){toast("檔案格式不正確，請選擇本工具匯出的專案檔")}};
  rd.readAsText(f);
});



