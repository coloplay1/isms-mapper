/* ISMS 條款對照台：改善追蹤與改善事項詳細頁
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

/* ================= 改善追蹤 ================= */
let actFilter="open",howtoOpen=null;   /* null＝依專案決定：還沒有改善事項時展開說明，有事項後預設收合，讓清單直接出現在畫面上 */
function actions(){const p=cur();if(!p)return [];if(!Array.isArray(p.actions))p.actions=[];return p.actions}
function actionById(id){return actions().find(a=>a.id===id)}
function actStatusBadge(a){
  if(actionOverdue(a))return `<span class="rstate warn">${esc(a.status)}・逾期</span>`;
  return `<span class="astate s${ACTION_STATUS.indexOf(a.status)}">${esc(a.status)}</span>`;
}
function newAction(init){
  const p=cur();if(!p)return null;
  const a=Object.assign(blankAction(nextActionId(p)),{raised:todayStr()},init||{});
  actions().push(a);touchRisk();return a;
}
function deleteAction(id){
  const list=actions(),i=list.findIndex(a=>a.id===id);if(i<0)return;
  const [a]=list.splice(i,1);touchRisk();$("#drawerHost").innerHTML="";render();
  undoToast(`已刪除 ${a.id}${a.title?" "+a.title:""}`,()=>{list.splice(i,0,a);touchRisk();render()});
}
const IMPROVE_FLOW=[
  ["發現","內部稽核（9.2）、管理審查（9.3）、資安事件、日常監督量測，找出不符合、觀察事項與改善機會"],
  ["登錄","每一項記下來源、負責人與預計完成日，關聯到相關條款或控制措施"],
  ["處理","不符合事項先立即處置，再分析根本原因，決定矯正措施，避免再發生（10.2）"],
  ["確認","措施完成後，確認是否真的有效（例如抽查、再稽核），有效才結案"],
  ["循環","建立新年度時未結案事項自動帶入；年度比較列出前次事項處理情形，作為下次管理審查的輸入（9.3.2 a）"]
];
function renderImprove(){
  const p=cur(),list=actions(),st=actionStats(p),checks=actionChecks(p);
  const shown=list.filter(a=>actFilter==="all"||(actFilter==="open"&&a.status!==ACTION_CLOSED)||(actFilter==="late"&&actionOverdue(a))||(actFilter==="verify"&&a.status==="已完成"))
    .slice().sort((x,y)=>(x.status===ACTION_CLOSED)-(y.status===ACTION_CLOSED)||(x.due||"9999").localeCompare(y.due||"9999"));
  const issues=checks.filter(c=>c.sev!=="info");
  $("#view-improve").innerHTML=`<h2>改善追蹤</h2>
  <p class="lede">登錄內部稽核發現、管理審查決議、資安事件檢討與改善機會，追蹤到確認有效為止。這是 PDCA 的「Act」：讓問題不只被發現，也被解決，並留下持續改善（10.1）的證據。</p>
  <details class="panel howto" id="aHow" ${(howtoOpen??!list.length)?"open":""}><summary><b>這個分頁怎麼用</b><span class="note">從發現問題到結案的流程，以及和條款的對應</span></summary>
    <ol class="flow">${IMPROVE_FLOW.map(([t,d],k)=>`<li><span class="fstep">${k+1}</span><b>${t}</b><span>${d}</span></li>`).join("")}</ol>
    <div class="table-wrap" style="margin-top:12px"><table class="cmptable"><thead><tr><th style="width:130px">類型</th><th style="width:80px">條款</th><th>什麼時候用</th><th style="width:150px">需要填</th></tr></thead><tbody>
      ${ACTION_TYPES.map(t=>`<tr><td>${t.label}</td><td class="code"><button class="ref mono" data-open="${t.clause}">${t.clause}</button></td><td>${esc(t.hint)}</td><td>${esc(t.need)}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="note" style="margin:10px 0 0">稽核時常被問：「去年稽核的缺失改善了嗎？」「怎麼知道矯正措施有效？」這裡的紀錄與匯出 Excel 的「改善追蹤」工作表可以直接回答。表單範本可在「文件範本」分頁下載矯正措施單與管理審查紀錄。</p>
  </details>
  <div class="filters">
    <button class="btn primary" id="aNew">＋ 新增改善事項</button>
    <div class="seg" id="aSeg">${[["open","未結案"],["late","逾期"],["verify","待確認有效"],["all","全部"]].map(([k,t])=>`<button data-af="${k}" aria-pressed="${actFilter===k}">${t}</button>`).join("")}</div>
    <button class="btn" id="aXls" style="margin-left:auto" data-tip="含改善追蹤工作表">匯出工作底稿 Excel</button>
  </div>
  <div class="stats">
    <div class="stat"><b>${st.open}</b><span>未結案</span></div>
    <div class="stat"><b class="${st.overdue?"down":""}">${st.overdue}</b><span>逾期</span></div>
    <div class="stat"><b>${st.toVerify}</b><span>已完成待確認</span></div>
    <div class="stat"><b>${st.closed}</b><span>已確認有效</span></div>
  </div>
  ${issues.length?`<div class="panel" style="margin-bottom:18px"><h3>需要注意</h3><ul class="cklist">${issues.slice(0,8).map(c=>`<li class="ck ${c.sev}"><span class="ckmsg">${esc(c.msg)}</span><span class="ckact"><button class="btn" data-act="${c.aid}">開啟</button></span></li>`).join("")}</ul>${issues.length>8?`<p class="note">另有 ${issues.length-8} 項</p>`:""}</div>`:""}
  <div class="table-wrap"><table class="rtable"><thead><tr><th style="width:70px">編號</th><th>事項</th><th style="width:120px">類型</th><th style="width:120px">負責人</th><th style="width:100px">預計完成</th><th style="width:130px">狀態</th></tr></thead><tbody>
  ${shown.map(a=>`<tr>
    <td class="code"><button data-act="${a.id}">${a.id}</button></td>
    <td class="name"><button class="rtitle" data-act="${a.id}">${esc(a.title||"（未填寫）")}</button><div class="saved">${[a.source,a.carried?"沿用自 "+a.carried:"",(a.refs||[]).join("、")].filter(Boolean).map(esc).join("｜")}</div></td>
    <td>${esc(ACTION_TYPE_MAP[a.type].label)}</td>
    <td>${esc(a.owner)||`<span class="saved">未指定</span>`}</td>
    <td class="mono">${esc(a.due)||`<span class="saved">—</span>`}</td>
    <td>${actStatusBadge(a)}</td></tr>`).join("")||`<tr><td colspan="6"><div class="empty">${list.length?"這個篩選沒有項目。":"還沒有改善事項。內部稽核、管理審查或資安事件之後，把要處理的事項登錄在這裡。"}</div></td></tr>`}
  </tbody></table></div>`;
  const on=(id,fn)=>{const el=$("#"+id);if(el)el.addEventListener("click",fn)};
  on("aNew",()=>{const a=newAction();renderImprove();openActionDrawer(a.id)});
  on("aXls",()=>exportExcel());
  $("#aHow summary").addEventListener("click",()=>{howtoOpen=!$("#aHow").open});   /* 只記住使用者自己點的展開／收合 */
  $("#aSeg").addEventListener("click",e=>{const b=e.target.closest("[data-af]");if(!b)return;actFilter=b.dataset.af;renderImprove()});
}
document.addEventListener("click",e=>{const a=e.target.closest("[data-act]");if(a){e.preventDefault();
  if(a.closest(".drawer")&&pushTrail())openActionDrawer(a.dataset.act,true);else openActionDrawer(a.dataset.act)}});
function openActionDrawer(id,trail){
  const a=actionById(id);if(!a)return;
  const host=$("#drawerHost");
  if(!trail)drawerTrail=[];
  drawerCode=null;riskDrawerId=null;
  const draw=()=>{
    const t=ACTION_TYPE_MAP[a.type];
    host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(a.id)} 改善事項">
    <button class="btn x" data-close>關閉</button>
    ${trailBackHTML()}
    <div class="code">${a.id}　改善事項${a.carried?`<span class="saved">　沿用自 ${esc(a.carried)}</span>`:""}</div>
    <dl>
      <div><dt>類型</dt><dd><select id="aType">${ACTION_TYPES.map(x=>`<option value="${x.v}" ${x.v===a.type?"selected":""}>${x.label}（${x.clause}）</option>`).join("")}</select><div class="saved" style="margin-top:4px">${esc(t.hint)}</div></dd></div>
      <div><dt>事項描述</dt><dd><textarea id="aTitle" rows="2" placeholder="例如：抽查 5 名離職人員，2 名的 VPN 帳號未於 3 日內停用">${esc(a.title)}</textarea></dd></div>
      <div class="r2x"><div><dt>來源</dt><dd><input id="aSrc" value="${esc(a.source)}" placeholder="例如：2026 內部稽核"></dd></div>
        <div><dt>提出日期</dt><dd><input id="aRaised" value="${esc(a.raised)}" placeholder="2026-03-15"></dd></div></div>
      <div><dt>關聯條款或控制措施</dt><dd><input id="aRefs" value="${esc((a.refs||[]).join("、"))}" placeholder="例如：A.5.18、9.2"><div class="saved" id="aRefsOk" style="margin-top:4px"></div></dd></div>
    </dl>
    <h3>${t.ca?"矯正措施（10.2）":"處理"}</h3>
    <dl>
      ${t.corr?`<div><dt>立即處置</dt><dd><textarea id="aCorr" rows="2" placeholder="先把問題本身處理掉，例如：立即停用 2 個帳號">${esc(a.correction)}</textarea></dd></div>`:""}
      ${t.cause?`<div><dt>原因分析${t.ca?"":"（建議填）"}</dt><dd><textarea id="aCause" rows="2" placeholder="為什麼會發生，例如：人資離職通知未包含資訊部">${esc(a.cause)}</textarea></dd></div>`:""}
      <div><dt>${t.ca?"矯正措施":"處理措施"}</dt><dd><textarea id="aAct" rows="2" placeholder="${t.ca?"消除原因、避免再發生，例如：離職流程加入資訊部簽核，每月帳號清查":t.v==="inc"?"預防再發生，例如：全員啟用多因子驗證":"要做什麼"}">${esc(a.action)}</textarea></dd></div>
      <div class="r2x"><div><dt>負責人</dt><dd><input id="aOwner" data-owner list="ownerList" autocomplete="off" value="${esc(a.owner)}"></dd></div>
        <div><dt>預計完成</dt><dd><input id="aDue" value="${esc(a.due)}" placeholder="2026-06-30 或 2026-06"></dd></div></div>
      <div class="r2x"><div><dt>狀態</dt><dd><select id="aStat">${ACTION_STATUS.map(x=>`<option ${x===a.status?"selected":""}>${x}</option>`).join("")}</select></dd></div>
        <div><dt>完成日期</dt><dd><input id="aDone" value="${esc(a.doneAt)}" placeholder="2026-05-20"></dd></div></div>
      <div><dt>${t.ca?"有效性確認（10.2 d）":"結果確認（選填）"}</dt><dd><textarea id="aVerify" rows="2" placeholder="怎麼確認有效，例如：6 月抽查 10 名離職人員，帳號皆於當日停用">${esc(a.verify)}</textarea></dd></div>
    </dl>
    <div id="aChecks"></div>
    <div style="margin-top:18px;display:flex;gap:8px"><button class="btn danger" id="aDel">刪除這個事項</button></div>
    </aside>`;
    const refresh=()=>{const cks=actionChecks({actions:[a]});
      $("#aChecks").innerHTML=cks.length?`<ul class="cklist" style="margin-top:6px">${cks.map(c=>`<li class="ck ${c.sev}"><span class="ckmsg">${esc(c.msg.replace(a.id+(a.title?"「"+a.title+"」":""),"").trim())}</span></li>`).join("")}</ul>`:"";
      const raw=$("#aRefs").value.trim(),codes=parseRefCodes(raw);$("#aRefsOk").textContent=raw?(codes.length?"辨識為："+codes.join("、"):"沒有辨識到條款或控制措施編號"):""};
    const set=(f,v)=>{if(a[f]===v)return;a[f]=v;touchRisk();refresh()};
    const dt=v=>dueFrom(v)||"";
    [["aTitle","title"],["aSrc","source"],["aCorr","correction"],["aCause","cause"],["aAct","action"],["aOwner","owner"],["aVerify","verify"]]
      .forEach(([id,f])=>{const el=$("#"+id);if(el)el.addEventListener("input",()=>set(f,el.value))});
    [["aRaised","raised"],["aDue","due"],["aDone","doneAt"]].forEach(([id,f])=>$("#"+id).addEventListener("change",e=>{const v=dt(e.target.value);e.target.value=v||e.target.value;set(f,v)}));
    $("#aRefs").addEventListener("input",e=>set("refs",parseRefCodes(e.target.value)));
    $("#aType").addEventListener("change",e=>{set("type",e.target.value);draw()});
    $("#aStat").addEventListener("change",e=>{set("status",e.target.value);if(["已完成",ACTION_CLOSED].includes(a.status)&&!a.doneAt){a.doneAt=todayStr();$("#aDone").value=a.doneAt;touchRisk()}refresh()});
    $("#aDel").addEventListener("click",()=>deleteAction(a.id));
    host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
    refresh();
  };
  draw();
  if(!a.title)$("#aTitle").focus();else host.querySelector(".x").focus();
}

