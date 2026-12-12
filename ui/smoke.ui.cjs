/* 畫面冒煙測試：用瀏覽器實際開啟工具，切過每個分頁、每家範例公司與主要的詳細頁，
   確認沒有 JavaScript 錯誤、CSP 違規，手機寬度下頁面沒有左右捲動。
   執行：npm run test:ui（需要 playwright 與 Chromium） */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = process.env.APP_ROOT || path.join(__dirname, "..");
const TABS = ["home", "overview", "risks", "annex", "clauses", "audit", "improve", "search", "docs", "projects"];
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".pdf": "application/pdf", ".webmanifest": "application/manifest+json" };

let server, base, browser;

test.before(async () => {
  server = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    if (f.endsWith("/")) f += "index.html";
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
      r.end(d);
    });
  });
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => { await browser?.close(); server?.close(); });

/* 開一個新頁面，收集頁面錯誤與 console 錯誤（CSP 違規也會出現在 console） */
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  const pg = await ctx.newPage();
  const errors = [];
  pg.on("pageerror", e => errors.push("pageerror: " + e.message));
  pg.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await pg.goto(base);
  await pg.waitForSelector("#view-home");
  return { pg, ctx, errors };
}

test("首次開啟：首頁顯示、沒有錯誤", async () => {
  const { pg, ctx, errors } = await open();
  assert.ok(await pg.locator("#view-home").isVisible());
  assert.ok(await pg.locator('[data-hpick="create"]').count() > 0, "首頁有「開始導入」");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("新專案：建立後切過每個分頁，空白狀態的按鈕可用", async () => {
  const { pg, ctx, errors } = await open();
  await pg.click('[data-hpick="create"]');
  await pg.fill("#hName", "冒煙測試");
  await pg.fill("#hScope", "總部");
  await pg.click("#homeForm button.primary");
  await pg.waitForFunction(() => tab === "overview");
  for (const t of TABS) {
    await pg.click(`nav [data-tab="${t}"]`);
    const v = pg.locator(`#view-${t}`);
    assert.ok(await v.isVisible(), `${t} 分頁有顯示`);
    assert.ok((await v.innerText()).trim().length > 0, `${t} 分頁有內容`);
  }
  await pg.click('nav [data-tab="risks"]');
  await pg.click("#rNew2");
  assert.equal(await pg.locator("#drawerHost aside").count(), 1, "新增風險開啟挑選視窗");
  await pg.keyboard.press("Escape");
  await pg.evaluate(() => { $("#drawerHost").innerHTML = ""; });
  await pg.click("#rToSearch");
  assert.equal(await pg.evaluate(() => tab), "search", "前往案例搜尋");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("每家範例公司：每個分頁、稽核準備子分頁與詳細頁都能開", async () => {
  const { pg, ctx, errors } = await open();
  const ids = await pg.evaluate(() => SAMPLE_DEFS.map(d => d.id));
  assert.ok(ids.length >= 20, "範例公司數量");
  for (const id of ids) {
    const res = await pg.evaluate(({ id, TABS }) => {
      openProject(id, "overview");
      const empty = [];
      for (const t of TABS) {
        tab = t; render();
        if (!document.querySelector(`#view-${t}`).innerText.trim()) empty.push(t);
      }
      tab = "audit";
      for (const v of ["ready", "trace", "spot"]) { auditView = v; render(); }
      auditView = "ready";
      const p = cur();
      openDrawer("A.5.1");
      const ctl = !!document.querySelector("#drawerHost aside");
      $("#drawerHost").innerHTML = "";
      let risk = true;
      if ((p.risks || []).length) {
        openRiskDrawer(p.risks[0].id);
        risk = !!document.querySelector("#drawerHost aside");
        $("#drawerHost").innerHTML = "";
      }
      return { empty, ctl, risk };
    }, { id, TABS });
    assert.deepEqual(res.empty, [], `${id} 沒有空白分頁`);
    assert.ok(res.ctl, `${id} 控制措施詳細頁`);
    assert.ok(res.risk, `${id} 風險詳細頁`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("送審確認單與自訂案例庫", async () => {
  const { pg, ctx, errors } = await open();
  await pg.evaluate(() => { openProject("sample:audit", "audit"); window.print = () => { window.__printed = true; }; });
  await pg.click("#audPrint");
  assert.equal(await pg.evaluate(() => window.__printed), true, "呼叫列印");
  const sheet = await pg.evaluate(() => $("#printHost").innerText);
  assert.match(sheet, /送審確認單/);
  assert.match(sheet, /簽核/);
  await pg.evaluate(() => { tab = "search"; render(); });
  assert.equal(await pg.locator('[data-caselib="in"]').count(), 0, "範例不能匯入案例庫");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("清單點進項目再返回：回到原本位置並標出剛才查看的項目", async () => {
  const { pg, ctx, errors } = await open();
  await pg.click('[data-hpick="create"]');
  await pg.fill("#hName", "返回測試");
  await pg.click("#homeForm button.primary");
  await pg.click('.oslg [data-lseg="undec"]');
  const row = pg.locator('[data-lopen="A.5.20"]');
  await row.scrollIntoViewIfNeeded();
  const before = await pg.evaluate(() => document.querySelector("aside.drawer").scrollTop);
  await row.click();
  await pg.click("#dBack");
  assert.equal(await pg.evaluate(() => document.querySelector("aside.drawer").scrollTop), before, "捲動位置不變");
  assert.equal(await pg.locator(".lrow.lcur").getAttribute("data-lopen"), "A.5.20");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("手機：選單鈕開關側欄，點分頁後自動收起", async () => {
  const { pg, ctx, errors } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await pg.evaluate(() => openProject("sample:audit", "overview"));
  assert.equal(await pg.locator("#side").evaluate(el => el.getBoundingClientRect().right <= 0), true, "一開始側欄收在畫面外");
  await pg.click("#menuBtn");
  await pg.waitForTimeout(300);
  assert.equal(await pg.locator("#menuBtn").getAttribute("aria-expanded"), "true");
  await pg.click('#tabs [data-tab="annex"]');
  await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(() => tab), "annex");
  assert.equal(await pg.evaluate(() => document.body.classList.contains("sideopen")), false, "點分頁後收起");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("選單收合：只剩圖示、記住設定、詳細頁開關不出錯", async () => {
  const { pg, ctx, errors } = await open();
  await pg.evaluate(() => openProject("sample:audit", "overview"));
  await pg.click("#sideTog");
  await pg.waitForTimeout(300);
  assert.equal(await pg.locator(".side").evaluate(el => el.offsetWidth), 72, "收合後寬 72px");
  assert.equal(await pg.locator("#sideTog").getAttribute("aria-expanded"), "false");
  await pg.click('#tabs [data-tab="annex"]');
  assert.equal(await pg.evaluate(() => tab), "annex", "收合時仍可切換分頁");
  await pg.evaluate(() => openDrawer("A.5.15"));
  await pg.evaluate(() => { tab = "improve"; render(); });
  assert.equal(await pg.locator("#drawerHost .drawer").count(), 0, "換分頁時關閉詳細頁");
  await pg.reload();
  await pg.waitForSelector("#view-home");
  assert.equal(await pg.evaluate(() => document.body.classList.contains("side-collapsed")), true, "重新整理後維持收合");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("文件範本：有無專案都能產生 Word 與 AI 提示詞", async () => {
  const { pg, ctx, errors } = await open({ acceptDownloads: true });
  await pg.click('nav [data-tab="docs"]');
  await pg.click('[data-dgen="POL-04"]');
  await pg.fill("#gOrg", "晨光科技");
  await pg.fill("#gNotes", "帳號由 AD 管理");
  const t = await pg.inputValue("#pmText");
  assert.ok(t.includes("晨光科技") && t.includes("帳號由 AD 管理"), "沒有專案時用輸入的資料");
  await pg.click("#gReset");
  assert.equal(await pg.inputValue("#gOrg"), "", "清除填寫內容");
  assert.ok(!(await pg.inputValue("#pmText")).includes("晨光科技"));
  await pg.fill("#gOrg", "晨光科技");
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#gWord")]);
  assert.ok(fs.statSync(await dl.path()).size > 50000);
  await pg.keyboard.press("Escape");
  await pg.evaluate(() => openProject("sample:audit", "docs"));
  await pg.click('[data-dgen="POL-04"]');
  assert.equal(await pg.inputValue("#gOrg"), await pg.evaluate(() => cur().org), "有專案時預先帶入");
  await pg.check("#pmAnon");
  assert.ok(!(await pg.inputValue("#pmText")).includes(await pg.evaluate(() => cur().org)), "去識別化");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("手機寬度、深色模式：每個分頁都沒有左右捲動", async () => {
  const { pg, ctx, errors } = await open({ viewport: { width: 390, height: 844 }, colorScheme: "dark", isMobile: true, hasTouch: true });
  const wide = await pg.evaluate(TABS => {
    openProject("sample:audit", "overview");
    const bad = [];
    for (const t of TABS) {
      tab = t; render();
      const w = document.documentElement.scrollWidth;
      if (w > window.innerWidth + 1) bad.push(`${t}（${w}px）`);
    }
    return bad;
  }, TABS);
  assert.deepEqual(wide, [], "頁面寬度不超過螢幕");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("網頁版使用指南：目錄可跳頁、方向鍵翻頁，手機寬度沒有左右捲動", async () => {
  const { pg, ctx, errors } = await open();
  await pg.goto(base + "guide/#p5");
  await pg.waitForTimeout(500);
  assert.equal(await pg.locator(".page").count(), await pg.locator(".gnav-l a").count(), "每頁都在目錄");
  assert.equal(await pg.locator(".gnav-l a.cur").getAttribute("data-n"), "5", "網址頁碼跳到第 5 頁");
  await pg.keyboard.press("ArrowRight");
  assert.equal(await pg.locator(".gnav-l a.cur").getAttribute("data-n"), "6", "方向鍵下一頁");
  await pg.setViewportSize({ width: 390, height: 844 });
  await pg.waitForTimeout(200);
  await pg.selectOption("#gSel", { index: 16 });
  assert.equal(await pg.evaluate(() => location.hash), "#pD1", "下拉選單跳到第 17 頁");
  assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "手機寬度不超出");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("負責人催件、個人填報表下載與局部匯回預覽", async () => {
  const { pg, ctx, errors } = await open({ acceptDownloads: true });
  await pg.evaluate(() => openProject("sample:audit", "overview"));
  const btn = pg.locator("#view-overview [data-followup]").first();
  assert.ok(await btn.count() > 0, "總覽負責人工作量有催件按鈕");
  await btn.click();
  assert.equal(await pg.locator("#owText").count(), 1, "開啟負責人催件詳細頁");
  assert.ok((await pg.inputValue("#owText")).includes("【ISMS 資料確認與補充】"));
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#owXls")]);
  assert.ok(fs.statSync(await dl.path()).size > 2000, "下載個人填報表 Excel");
  // 局部匯回預覽、套用與復原
  const applied = await pg.evaluate(() => {
    const p = cur();
    const before = p.controls["A.5.16"].evidence || "";
    const diff = diffPartialWorkbook(p, [{ sheet: "控制措施填報", data: [["控制措施編號", "證據位置"], ["A.5.16", "2026 Q4 帳號清查表"]] }]);
    openPartialMergeDrawer(diff, "test.xlsx");
    return { n: diff.changes.length, before };
  });
  assert.equal(applied.n, 1, "偵測到 1 筆變更");
  await pg.click("#pmApply");
  assert.equal(await pg.evaluate(() => cur().controls["A.5.16"].evidence), "2026 Q4 帳號清查表");
  await pg.click(".toast .uu");
  assert.equal(await pg.evaluate(() => cur().controls["A.5.16"].evidence), applied.before, "復原回到原本的值");
  assert.deepEqual(errors, []);
  await ctx.close();
});

