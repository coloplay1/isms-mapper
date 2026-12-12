/* ISMS 條款對照台：文件範本、產生文件、下載全部與 AI 提示詞
   以一般 <script> 載入（非 ES module），頂層宣告與其他檔共用全域範圍，載入順序見 index.html。 */
"use strict";

/* ================= 文件範本 ================= */
const docHref=d=>TPL_BASE+d.file;
const docDl=d=>`${d.id} ${d.name}.${d.fmt}`;
function docLink(d,label){return d.status==="planned"?`<span class="saved">規劃中</span>`:`<a class="dl" href="${docHref(d)}" download="${esc(docDl(d))}">${label||(d.fmt==="docx"?"Word":"Excel")}</a>`}
let docFilter="all";
function renderDocs(){
  const ready=DOCS.filter(d=>d.status!=="planned"),planned=DOCS.length-ready.length;
  const p=cur(),need=d=>docNeed(p,d);
  const show=d=>docFilter==="all"||(docFilter==="req"&&d.mandatory)||(docFilter==="mine"&&p&&["req","need"].includes(need(d).level))||docFilter===d.layer;
  const cnt=k=>p?ready.filter(d=>need(d).level===k).length:0;
  const needLine=d=>{const n=need(d);if(!n)return "";
    const rs=n.risks.slice(0,2).map(r=>`<button class="ref" data-risk="${esc(r.id)}" data-tip="${esc(r.title)}"><span class="mono">${esc(r.id)}</span> ${esc(r.title)}</button>`).join("")+(n.risks.length>2?`<span class="note">等 ${n.risks.length} 項</span>`:"");
    return `<div class="dneed ${n.level}"><span class="dnlab">建立依據</span><span>${esc(n.why)}${n.risks.length?"；風險評鑑引用：":""}</span>${rs}</div>`};
  const refs=d=>[...d.clauses,...d.controls].map(c=>`<button class="rc" data-open="${c}" data-tip="${c} ${esc((CLAUSE_MAP[c]||ANNEX_MAP[c]||{}).name||"")}">${c}</button>`).join("");
  $("#view-docs").innerHTML=`<h2>ISMS 文件範本</h2>
  <p class="lede">依五層架構整理的通用範本，涵蓋條款 4–10 要求保存的文件化資訊；黃色【】是要依組織修改的地方。範本自行撰寫、不含標準原文，以 <a href="https://github.com/coloplay1/isms-mapper/blob/main/templates/LICENSE.md" target="_blank" rel="noopener">CC BY 4.0</a> 釋出。</p>
  <div class="dways"><span><b>⬇ 下載空白範本</b>直接編輯使用</span><span><b>✎ 自動帶入</b>公司名稱與專案資料填進 Word</span><span><b>✦ AI 提示詞</b>交給你自己的 AI 服務撰寫草稿</span><span class="note">每份文件按「產生文件」，或用「下載全部」一次處理；資料不會送出</span></div>
  <div class="filters">
    <button class="btn primary" id="docKit">⬇ 下載全部（ZIP）</button>
    <div class="seg" id="docSeg">${[["all","全部"],...(p?[["mine","本專案需要"]]:[]),["req","標準要求的文件"],...DOC_LAYERS.map(l=>[l.id,l.id+" "+l.name])].map(([k,t])=>`<button data-df="${k}" aria-pressed="${docFilter===k}">${t}</button>`).join("")}</div>
    <span class="count">已提供 ${ready.length} 份${planned?`，規劃中 ${planned} 份`:""}</span>
  </div>
  ${p?`<div class="callout dsum"><b>依「${esc(p.name)}」判斷</b>：本專案需要 <b>${cnt("req")+cnt("need")}</b> 份（標準要求 ${cnt("req")}、依適用的控制措施 ${cnt("need")}）${cnt("undec")?`；${cnt("undec")} 份要等附錄 A 判定後才知道`:""}${cnt("none")?`；${cnt("none")} 份對應的控制措施都不適用，可能不需要`:""}${cnt("opt")?`；${cnt("opt")} 份為選用`:""}。每份範本下方會說明建立依據，改了附錄 A 或風險，判斷會跟著更新。</div>`:""}
  ${docFilter==="all"||docFilter==="req"?`<div class="panel" style="margin-bottom:18px"><div class="secthead"><h3>條款 4–10 要求保存的文件化資訊</h3><span class="note">驗證稽核一定會查的文件。點條款編號可查看說明。</span></div>
    <div class="table-wrap" style="border:0"><table class="dreq"><thead><tr><th style="width:70px">條款</th><th>要求保存的內容</th><th>對應範本</th></tr></thead><tbody>
    ${DOC_REQUIREMENTS.map(r=>`<tr><td class="code"><button data-open="${r.code}">${r.code}</button></td><td>${esc(r.req)}</td><td><div class="dchips">${r.docs.map(id=>{const d=DOC_MAP[id];return `<a class="dchip" href="${docHref(d)}" data-dgen="${d.id}" data-tip="${esc(d.name)}：下載範本、產生文件或 AI 提示詞"><span class="mono">${d.id}</span> ${esc(d.name)}</a>`}).join("")}</div></td></tr>`).join("")}
    </tbody></table></div></div>`:""}
  ${DOC_LAYERS.map(l=>{const list=DOCS.filter(d=>d.layer===l.id&&show(d));if(!list.length)return "";
    return `<section class="dlayer"><div class="secthead"><h3>${l.id}　${esc(l.name)}</h3><span class="note">${esc(l.desc)}</span></div>
    <div class="dlist">${list.map(d=>`<article class="ditem ${d.status==="planned"?"planned":""}">
      <div class="dhead"><span class="mono">${d.id}</span><b>${esc(d.name)}</b>${p?`<span class="dtag ${need(d).level}">${need(d).label}</span>`:d.mandatory?`<span class="dtag">標準要求</span>`:""}${d.tool?`<span class="dtag tool">可匯入工具檢查</span>`:""}<span class="dfmt">${d.fmt==="docx"?"Word":"Excel"}</span></div>
      <p>${esc(d.desc)}</p>${needLine(d)}
      <div class="dfoot"><div class="rcodes">${refs(d)}</div><div class="dbtns">${d.status!=="planned"?`<button class="dl ghost" data-dgen="${d.id}" data-tip="填入公司資料下載 Word，或產生給 AI 的提示詞">產生文件</button>`:""}${d.example?`<a class="dl ghost" href="${TPL_BASE+d.example}" download="${esc(d.id+" "+d.name+"_填寫範例."+d.fmt)}">填寫範例</a>`:""}${docLink(d,d.status==="planned"?"":"下載")}</div></div>
    </article>`).join("")}</div></section>`}).join("")}
  <p class="note" style="margin-top:18px">範本以虛構公司「北辰精密製造」撰寫填寫範例；正式使用前請依組織實際情況修改，並經權責主管核准。法規內容整理於 ${RULES_DATE}，請以主管機關公告為準。</p>`;
  $("#docSeg").addEventListener("click",e=>{const b=e.target.closest("[data-df]");if(!b)return;docFilter=b.dataset.df;renderDocs()});
  $("#docKit").addEventListener("click",openDocKit);
  $("#view-docs").querySelectorAll("[data-dgen]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();openDocGen(b.dataset.dgen)}));
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-cprompt]");if(b){e.preventDefault();openPrompt({kind:"ctl",id:b.dataset.cprompt})}});
/* 下載填好本專案資料的 Word 範本：在瀏覽器中讀取範本、替換、打包，資料不會送出 */
async function downloadFilledDoc(d,btn,proj){
  const p=proj||cur();if(!p||!d)return;
  if(location.protocol==="file:"){toast("從本機檔案開啟時無法自動讀取範本，請改用網頁版或本機 HTTP 伺服器");return}
  if(typeof DecompressionStream==="undefined"){toast("這個瀏覽器不支援，請改用最新版 Chrome、Edge、Firefox 或 Safari");return}
  const old=btn&&btn.textContent;if(btn){btn.disabled=true;btn.textContent="產生中…"}
  try{
    const res=await fetch(docHref(d),{cache:"no-cache"});if(!res.ok)throw new Error("讀取範本失敗");
    const isX=d.fmt==="xlsx",{bytes}=isX?await fillXlsx(await res.arrayBuffer(),p,d):await fillDocx(await res.arrayBuffer(),p,d);
    const who=safeName(p.org||p.name||"本專案").slice(0,30);
    const mime=isX?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    await saveFile(`${d.id} ${d.name}_${who}.${d.fmt}`,new Blob([bytes],{type:mime}),mime);
    if(!p.org)setTimeout(()=>toast("沒有填組織名稱，【公司名稱】維持原樣"),2400);
  }catch(e){toast("無法產生："+(e&&e.message||"請稍後再試"))}
  finally{if(btn){btn.disabled=false;btn.textContent=old}}
}
/* 產生文件：固定的輸入欄位（有專案時預先帶入），可下載填好的 Word 或複製 AI 提示詞；沒有專案也能用 */
const DOCGEN={org:"",scope:"",industry:"",notes:""};
function openDocGen(id){
  const d=DOC_MAP[id];if(!d)return;const p=cur();
  const v=p?{org:p.org||"",scope:p.scope||"",industry:p.industry||"",notes:DOCGEN[id+":notes"]||""}:{org:DOCGEN.org,scope:DOCGEN.scope,industry:DOCGEN.industry,notes:DOCGEN[id+":notes"]||""};
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="產生文件">
    <button class="btn x" data-close>關閉</button>
    <div class="code">${esc(d.id)}・產生文件</div><h2>${esc(d.name)}</h2>
    <p class="note">${p?`已帶入專案「${esc(p.name)}」的基本資料，並會附上相關控制措施與風險；這裡的修改只用在這份文件，不會改到專案。`:`沒有開啟專案也可以使用：填入基本資料後產生。開啟或建立專案，還能自動附上相關的控制措施與風險。`}</p>
    <div class="dgform">
      <div class="dgreset"><button type="button" class="linkbtn" id="gReset">${p?"重置為專案資料":"清除填寫內容"}</button></div>
      <label>組織名稱<input id="gOrg" value="${esc(v.org)}" placeholder="例如：晨光科技股份有限公司" autocomplete="organization"></label>
      <label>驗證範圍<input id="gScope" value="${esc(v.scope)}" placeholder="例如：台北總部資訊機房與核心營運系統"></label>
      <label>產業<select id="gInd">${INDUSTRIES.map(x=>`<option value="${x.id}" ${x.id===v.industry?"selected":""}>${esc(x.label)}</option>`).join("")}</select></label>
      <label>補充說明（選填）<textarea id="gNotes" rows="4" placeholder="目前的做法、使用的系統或公司規定，例如：帳號由 AD 管理、每季由主管複審權限、離職當天停用">${esc(v.notes)}</textarea></label>
    </div>
    <div class="dgact">
      ${d.fmt==="docx"?`<div><b>下載 Word</b><span class="note">範本的【公司名稱】換成上面的組織名稱，文末附上本次資料供撰寫參考</span><div class="dgprev" id="gPrev"></div><div class="form"><button class="btn primary" id="gWord">下載填好的 Word</button><a class="btn" href="${docHref(d)}" download="${esc(docDl(d))}">下載空白範本</a></div></div>`:
        `<div><b>下載 Excel</b><span class="note">每張工作表的標題前加上組織名稱，列印頁首放組織名稱與文件編號；日期、單位等【】由組織填寫${d.example?"。也有虛構公司的填寫範例":""}</span><div class="dgprev" id="gPrevX"></div><div class="form"><button class="btn primary" id="gWord">下載帶入組織名稱的 Excel</button><a class="btn" href="${docHref(d)}" download="${esc(docDl(d))}">下載空白範本</a>${d.example?`<a class="btn" href="${TPL_BASE+d.example}" download="${esc(d.id+" "+d.name+"_填寫範例."+d.fmt)}">下載填寫範例</a>`:""}</div></div>`}
      <div><b>AI 提示詞</b><span class="note">貼到你自己使用的 AI 服務（ChatGPT、Claude、Copilot 等）產生草稿</span>
        <label class="pmanon"><input type="checkbox" id="pmAnon" ${promptAnon?"checked":""}> 去識別化：公司名稱改成「本公司」，負責人只保留單位</label>
        <textarea id="pmText" class="pmtext" readonly rows="10"></textarea>
        <div class="form" style="margin-top:8px"><button class="btn" id="pmCopy">複製提示詞</button><span class="saved" id="pmLen"></span></div></div>
    </div>
    <p class="note" style="margin-top:10px"><b>工具不會把任何資料送出。</b>貼到 AI 服務前請確認公司規定；AI 產生的內容要經權責人員審閱後才能發行。</p>
  </aside>`;
  const proj=()=>docInputProject(p,{org:$("#gOrg").value,scope:$("#gScope").value,industry:$("#gInd").value,notes:$("#gNotes").value});
  const isFile=location.protocol==="file:";
  const fileNote="目前從本機檔案開啟，瀏覽器限制無法自動讀取範本；請改用網頁版或本機 HTTP 伺服器，或先下載空白範本（AI 提示詞仍可使用）。";
  let phN=null;
  let prevOpen=false;
  const prev=()=>{const ex=$("#gPrevX");if(ex){const org=$("#gOrg").value.trim();ex.innerHTML=`<div class="dgline ${isFile||!org?"warn":""}">${isFile?fileNote:org?`工作表標題會變成「${esc(org)}｜…」，頁首左邊「${esc(org)}」、右邊「${esc(d.id+" "+d.name)}」`:"沒有填組織名稱，會下載原樣的範本"}</div>`}
    const el=$("#gPrev");if(!el)return;const od=el.querySelector("details");if(od)prevOpen=od.open;const q=proj(),c=docContext(q,d),org=q.org;
    const PH="<b>【公司名稱】</b>";
    const phLine=isFile?fileNote:phN===null?`${PH}計算中…`:!phN?`範本中沒有${PH}`:org?`範本中 ${phN} 處${PH}會換成「${esc(org)}」`:`範本中有 ${phN} 處${PH}，沒有填組織名稱，會維持原樣`;
    const tb=(h,rows)=>rows.length?`<table class="dgtb"><thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.slice(0,8).map(r=>`<tr>${r.map(x=>`<td>${esc(x||"—")}</td>`).join("")}</tr>`).join("")}</tbody></table>${rows.length>8?`<p class="note">另有 ${rows.length-8} 項</p>`:""}`:"";
    el.innerHTML=`<div class="dgline ${isFile||!org?"warn":""}">${phLine}</div>
      <details ${prevOpen?"open":""}><summary>文末附錄會放：基本資料${c.controls.length?`、${c.controls.length} 項控制措施`:""}${c.clauses.length?`、${c.clauses.length} 條條款`:""}${c.risks.length?`、${c.risks.length} 項風險`:""}${q.notes?"、補充說明":""}</summary>
      ${tb(["項目","內容"],[["組織",org||"（未填）"],["驗證範圍",q.scope||"（未填）"],["產業與業務特性",[c.industry,...c.features].filter(Boolean).join("、")||"（未選）"],...(q.notes?[["補充說明",q.notes]]:[])])}
      ${tb(["編號","名稱","適用性／狀態","負責人"],c.controls.map(v=>[v.code,v.name,[v.app,v.status].filter(Boolean).join("・"),v.owner]))}
      ${tb(["條款","名稱","狀態"],c.clauses.map(v=>[v.code,v.name,v.status]))}
      ${tb(["編號","風險","固有","殘餘"],c.risks.map(r=>[r.id,r.title,r.inherent,r.residual]))}</details>`};
  if(d.fmt==="docx"&&typeof DecompressionStream!=="undefined"&&!isFile)fetch(docHref(d)).then(r=>r.arrayBuffer()).then(b=>countPlaceholder(b,"【公司名稱】")).then(n=>{phN=n;prev()}).catch(()=>{phN=0;prev()});
  const ta=$("#pmText"),fill=()=>{ta.value=docPrompt(proj(),d,{anon:promptAnon,notes:$("#gNotes").value});$("#pmLen").textContent=`約 ${ta.value.length} 字`;prev()};
  const keep=()=>{if(!p){DOCGEN.org=$("#gOrg").value;DOCGEN.scope=$("#gScope").value;DOCGEN.industry=$("#gInd").value}DOCGEN[id+":notes"]=$("#gNotes").value};
  ["gOrg","gScope","gInd","gNotes"].forEach(k=>$("#"+k).addEventListener("input",()=>{keep();fill()}));
  $("#pmAnon").addEventListener("change",e=>{promptAnon=e.target.checked;fill()});
  $("#gReset").addEventListener("click",()=>{$("#gOrg").value=p?p.org||"":"";$("#gScope").value=p?p.scope||"":"";$("#gInd").value=p?p.industry||"":"";$("#gNotes").value="";keep();fill();$("#gOrg").focus();toast(p?"已重置為專案資料":"已清除填寫內容")});
  $("#pmCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(ta.value);toast("已複製提示詞")}catch(e){ta.focus();ta.select();toast("請按 Ctrl+C 複製選取的文字")}});
  const gw=$("#gWord");if(gw)gw.addEventListener("click",e=>downloadFilledDoc(d,e.currentTarget,proj()));
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  fill();$("#gOrg").focus();
}
/* 下載全部：空白範本包，或把所有 Word 範本帶入資料後一次打包 */
function openDocKit(){
  const p=cur(),v=p?{org:p.org||"",scope:p.scope||"",industry:p.industry||""}:{org:DOCGEN.org,scope:DOCGEN.scope,industry:DOCGEN.industry};
  const nW=DOCS.filter(d=>d.fmt==="docx"&&d.status!=="planned").length,nAll=DOCS.filter(d=>d.status!=="planned").length;
  const isFile=location.protocol==="file:";
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="下載全部範本">
    <button class="btn x" data-close>關閉</button>
    <div class="code">文件範本・下載全部</div><h2>ISMS 文件範本包</h2>
    <div class="dgact">
      <div><b>空白範本包</b><span class="note">${nAll} 份範本原樣打包，依五層架構分資料夾</span><div class="form"><a class="btn" href="${TPL_BASE}isms-document-kit.zip" download="ISMS文件範本包.zip">下載空白範本包</a></div></div>
      <div><b>帶入資料後打包</b><span class="note">${nW} 份 Word 範本的【公司名稱】換成下面的組織名稱，每份文末附上相關資料${p?"（含本專案的控制措施與風險）":""}；Excel 範本的標題與頁首加上組織名稱</span>
        ${isFile?`<div class="dgprev"><div class="dgline warn">目前從本機檔案開啟，瀏覽器限制無法自動讀取範本包；請改用網頁版或本機 HTTP 伺服器，或直接下載上方空白範本包。</div></div>`:""}
        <div class="dgform">
          <div class="dgreset"><button type="button" class="linkbtn" id="kReset">${p?"重置為專案資料":"清除填寫內容"}</button></div>
          <label>組織名稱<input id="kOrg" value="${esc(v.org)}" placeholder="例如：晨光科技股份有限公司"></label>
          <label>驗證範圍<input id="kScope" value="${esc(v.scope)}" placeholder="例如：台北總部資訊機房與核心營運系統"></label>
          <label>產業<select id="kInd">${INDUSTRIES.map(x=>`<option value="${x.id}" ${x.id===v.industry?"selected":""}>${esc(x.label)}</option>`).join("")}</select></label>
        </div>
        <div class="form"><button class="btn primary" id="kGo">下載帶入資料的範本包</button></div></div>
    </div>
    <p class="note" style="margin-top:10px">全部在瀏覽器裡完成，資料不會送出。要 AI 提示詞時，請在個別文件按「產生文件」。</p>
  </aside>`;
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  $("#kGo").addEventListener("click",async e=>{
    const btn=e.currentTarget,old=btn.textContent,org=$("#kOrg").value.trim();
    if(!org){toast("請先填組織名稱");$("#kOrg").focus();return}
    if(!p){DOCGEN.org=org;DOCGEN.scope=$("#kScope").value;DOCGEN.industry=$("#kInd").value}
    if(location.protocol==="file:"){toast("從本機檔案開啟時無法自動讀取範本，請改用網頁版或本機 HTTP 伺服器");return}
    if(typeof DecompressionStream==="undefined"){toast("這個瀏覽器不支援，請改用最新版 Chrome、Edge、Firefox 或 Safari");return}
    btn.disabled=true;btn.textContent="產生中…";
    try{const res=await fetch(TPL_BASE+"isms-document-kit.zip",{cache:"no-cache"});if(!res.ok)throw new Error("讀取範本包失敗");
      const {bytes,filled}=await fillKit(await res.arrayBuffer(),docInputProject(p,{org,scope:$("#kScope").value,industry:$("#kInd").value}));
      await saveFile(`ISMS文件範本包_${safeName(org).slice(0,30)}.zip`,new Blob([bytes],{type:"application/zip"}),"application/zip");
      setTimeout(()=>toast(`已帶入 ${filled} 份範本`),2300);
    }catch(err){toast("無法產生："+(err&&err.message||"請稍後再試"))}
    finally{btn.disabled=false;btn.textContent=old}});
  $("#kReset").addEventListener("click",()=>{$("#kOrg").value=p?p.org||"":"";$("#kScope").value=p?p.scope||"":"";$("#kInd").value=p?p.industry||"":"";if(!p){DOCGEN.org=DOCGEN.scope=DOCGEN.industry=""}$("#kOrg").focus();toast(p?"已重置為專案資料":"已清除填寫內容")});
  $("#kOrg").focus();
}
/* AI 提示詞：預覽、可去識別化，按鈕複製；工具本身不呼叫任何 AI 服務 */
let promptAnon=false;
function openPrompt(spec){
  const p=cur();if(!p)return;
  const build=()=>spec.kind==="doc"?docPrompt(p,DOC_MAP[spec.id],{anon:promptAnon}):controlPrompt(p,spec.id,{anon:promptAnon});
  const title=spec.kind==="doc"?`${spec.id} ${DOC_MAP[spec.id].name}`:`${spec.id} ${(ANNEX_MAP[spec.id]||{}).name||""} 的實施說明`;
  const host=$("#drawerHost");
  host.innerHTML=`<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="AI 提示詞">
    <button class="btn x" data-close>關閉</button>
    <div class="code">AI 提示詞</div><h2>${esc(title)}</h2>
    <p class="note">工具已把這個專案的相關資料整理成提示詞。複製後貼到你自己使用的 AI 服務（例如 ChatGPT、Claude、Copilot），產生草稿後再依實際情況修改。<b>工具本身不會把任何資料送出。</b></p>
    <label class="pmanon"><input type="checkbox" id="pmAnon" ${promptAnon?"checked":""}> 去識別化：公司名稱改成「本公司」，負責人只保留單位</label>
    <textarea id="pmText" class="pmtext" readonly rows="18"></textarea>
    <div class="form" style="margin-top:12px"><button class="btn primary" id="pmCopy">複製提示詞</button><span class="saved" id="pmLen"></span></div>
    <p class="note" style="margin-top:10px">貼上前請確認公司規定是否允許把這些內容提供給外部 AI 服務；AI 產生的內容要經過權責人員審閱後才能發行。</p>
  </aside>`;
  const ta=$("#pmText"),fill=()=>{ta.value=build();$("#pmLen").textContent=`約 ${ta.value.length} 字`};fill();
  $("#pmAnon").addEventListener("change",e=>{promptAnon=e.target.checked;fill()});
  $("#pmCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(ta.value);toast("已複製提示詞")}catch(e){ta.focus();ta.select();toast("請按 Ctrl+C 複製選取的文字")}});
  host.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeDrawer));
  host.querySelector(".x").focus();
}
/* 控制措施或條款詳細頁中的相關文件 */
function relatedDocsHTML(code){
  const list=DOCS.filter(d=>d.clauses.includes(code)||d.controls.includes(code));
  const req=DOC_REQUIREMENTS.find(r=>r.code===code);
  if(!list.length&&!req)return "";
  return `<h3 style="margin-top:18px">相關文件範本</h3>
    ${req?`<p class="note" style="margin:0 0 8px"><b>本條款要求保存：</b>${esc(req.req)}</p>`:""}
    <div class="rel">${list.map(d=>d.status==="planned"?`<span class="drel planned"><span class="mono">${d.id}</span> ${esc(d.name)}（規劃中）</span>`:
      `<a class="drel" href="${docHref(d)}" download="${esc(docDl(d))}"><span class="mono">${d.id}</span> ${esc(d.name)} <span class="saved">${d.fmt==="docx"?"Word":"Excel"}</span></a>`).join("")}</div>`;
}
