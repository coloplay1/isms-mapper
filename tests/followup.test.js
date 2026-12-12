const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('./load.js').load();

const NOW = new Date('2026-12-12T00:00:00Z');

/* 把 write-excel-file 格式的工作表轉成 read-excel-file 格式的二維陣列，用來做往返測試 */
function toRawSheets(wb) {
  return wb.map(s => ({
    sheet: s.sheet,
    data: s.data.map(row => (row || []).map(cell => (cell && typeof cell === 'object' ? cell.value : cell)))
  }));
}

function sampleProject() {
  const p = A.blankProject('測試公司', '台北總部', 'general');
  p.org = '晨光測試公司';
  p.controls['A.5.18'] = { app: 'Y', status: 1, owner: '資訊處 周處長', impl: '帳號申請流程', evidence: '', reason: '依風險評鑑結果' };
  p.controls['A.6.3'] = { app: 'Y', status: 2, owner: '人資處 許經理', co: '資訊處 周處長', impl: '每年舉辦資安訓練', evidence: 'POL-01', reason: '依風險評鑑結果' };
  p.controls['A.6.5'] = { app: 'Y', status: 3, owner: '人資處 許經理', impl: '離職當天回收權限與資產', evidence: '2026 離職檢核表紀錄', reason: '依風險評鑑結果', checked: '2026-10-01' };
  p.controls['A.8.25'] = { app: 'N', status: 0, owner: '資訊處 周處長', reason: '無自行開發系統' };
  p.clauses['7.2'] = { status: 1, owner: '人資處 許經理', evidence: '' };
  p.risks = [
    { id: 'R-001', title: '員工離職帳號未停用', asset: 'AD', threat: '未授權存取', owner: '人資處 許經理', l: 3, i: 4, treat: 'mitigate', controls: ['A.5.18', 'A.6.5'], plan: '導入自動停用流程', due: '2026-11-01', rl: 2, ri: 3, accepted: false, status: '處理中' },
    { id: 'R-002', title: '機房斷電', asset: '機房', threat: '停電', owner: '廠務課 蔡課長', l: 2, i: 3, treat: 'accept', controls: [], plan: '', due: '', rl: 2, ri: 3, accepted: true, status: '已完成' }
  ];
  p.actions = [
    { id: 'I-001', type: 'nc', source: '2026 內部稽核', raised: '2026-10-01', title: '教育訓練缺簽到表', cause: '', correction: '', action: '', refs: ['A.6.3'], owner: '人資處 許經理', due: '2026-11-15', status: '待處理', doneAt: '', verify: '' },
    { id: 'I-002', type: 'obs', source: '2026 內部稽核', raised: '2026-09-01', title: '已結案項目', cause: '無', correction: '已補', action: '已補', refs: ['A.6.5'], owner: '人資處 許經理', due: '2026-10-01', status: '已確認有效', doneAt: '2026-09-20', verify: '已確認' }
  ];
  return p;
}

test('ownerSummary：整理單一負責人的控制措施、條款、風險、改善事項與協辦項目', () => {
  const p = sampleProject();
  const s = A.ownerSummary(p, '人資處 許經理', NOW);
  assert.equal(s.controls.length, 2, '只算適用且由該人主責的控制措施');
  assert.equal(s.counts.ctlPending, 1, 'A.6.3 證據僅寫文件編號，A.6.5 已完整');
  assert.ok(s.controls.find(c => c.code === 'A.6.3').gaps.includes('證據僅寫文件編號'));
  assert.equal(s.clauses.length, 1);
  assert.equal(s.counts.clausePending, 1);
  assert.equal(s.risks.length, 1);
  assert.ok(s.risks[0].gaps.some(g => g.includes('逾期')));
  assert.ok(s.risks[0].gaps.includes('殘餘風險待擁有者核准'));
  assert.equal(s.actions.length, 1, '已確認有效的改善事項不列待處理');
  assert.ok(s.actions[0].gaps.includes('已逾期'));
  assert.ok(s.actions[0].gaps.includes('缺原因分析'));

  // 協辦檢查：資訊處 周處長協辦 A.6.3，且不適用的 A.8.25 不算負責項目
  const s2 = A.ownerSummary(p, '資訊處 周處長', NOW);
  assert.deepEqual(s2.controls.map(c => c.code), ['A.5.18']);
  assert.deepEqual(s2.coControls.map(c => c.code), ['A.6.3']);
});

test('ownerFollowupText：依篩選範圍產生可複製的催件文字', () => {
  const p = sampleProject();
  const tPending = A.ownerFollowupText(p, '人資處 許經理', { scope: 'pending', now: NOW });
  assert.match(tPending, /人資處 許經理 您好/);
  assert.match(tPending, /A\.6\.3/);
  assert.ok(!tPending.includes('A.6.5'), '只列待補時不含已完整的 A.6.5');
  assert.match(tPending, /條款 7\.2/);
  assert.match(tPending, /R-001/);
  assert.match(tPending, /I-001/);

  const tAll = A.ownerFollowupText(p, '人資處 許經理', { scope: 'all', now: NOW });
  assert.match(tAll, /A\.6\.5/, '全部負責時包含 A.6.5');

  const tCo = A.ownerFollowupText(p, '資訊處 周處長', { scope: 'pending', includeCo: true, now: NOW });
  assert.match(tCo, /協辦項目參考/);
  assert.match(tCo, /A\.6\.3/);

  const tNone = A.ownerFollowupText(p, '廠務課 蔡課長', { scope: 'pending', now: NOW });
  assert.match(tNone, /沒有待補充事項/);
});

test('buildOwnerWorkbook 與 diffPartialWorkbook：未修改往返為 0 筆變更，修改後只抓出變更欄位', () => {
  const p = sampleProject();
  const wb = A.buildOwnerWorkbook(p, '人資處 許經理', { scope: 'all', now: NOW });
  assert.deepEqual(wb.map(s => s.sheet), ['控制措施填報', '條款4-10填報', '風險處理填報', '改善事項填報']);

  // 個人填報表不含「適用性」欄，避免誤改 SoA 判定
  const ctlHead = wb[0].data[4].map(c => c && c.value);
  assert.ok(!ctlHead.includes('適用性'));

  // 未修改直接往返：0 筆變更
  const raw = toRawSheets(wb);
  const d0 = A.diffPartialWorkbook(p, raw);
  assert.equal(d0.changes.length, 0);
  assert.equal(d0.matchedRows, 5);
  assert.equal(d0.unchanged, 5);

  // 模擬同事在 Excel 更新內容
  raw[0].data[5][5] = '2026 年度資安訓練簽到表與測驗紀錄'; // A.6.3 證據位置
  raw[1].data[5][3] = '已實施'; // 條款 7.2 執行狀態
  raw[1].data[5][4] = '員工能力評核表'; // 條款 7.2 證據位置
  raw[2].data[5][6] = '已完成'; // R-001 處理狀態
  raw[2].data[5][7] = '已核准'; // R-001 擁有者核准
  raw[3].data[5][4] = '表單未集中歸檔'; // I-001 原因分析
  raw[3].data[5][7] = '處理中'; // I-001 狀態
  // 故意加一列判為不適用的 A.8.25，應被略過
  raw[0].data.push(['A.8.25', '安全開發生命週期', '', '已實施', '測試', '紀錄', '', '人資處 許經理']);

  const d1 = A.diffPartialWorkbook(p, raw);
  assert.equal(d1.changes.length, 7);
  assert.ok(d1.skipped.some(s => s.includes('A.8.25') && s.includes('不適用')));

  // 只勾選其中 3 筆套用，驗證其他未勾選欄位與其他負責人資料完全不受影響
  const pick = ['ctl:A.6.3:evidence', 'risk:R-001:accepted', 'action:I-001:cause'];
  const res = A.applyPartialMerge(p, d1.changes, pick, NOW);
  assert.equal(res.count, 3);
  assert.equal(p.controls['A.6.3'].evidence, '2026 年度資安訓練簽到表與測驗紀錄');
  assert.equal(p.clauses['7.2'].status, 1, '未勾選的條款不變');
  assert.equal(p.risks[0].accepted, true);
  assert.equal(p.risks[0].status, '處理中', '未勾選的風險狀態不變');
  assert.equal(p.actions[0].cause, '表單未集中歸檔');
  assert.equal(p.controls['A.5.18'].status, 1, '其他負責人的項目完全不受影響');
  assert.equal(p.controls['A.8.25'].app, 'N', '不適用的控制措施不受影響');
  assert.ok(p.log.some(e => e.c === 'A.6.3' && e.f === 'evidence'), '控制措施變更寫入修改紀錄');
});

test('diffPartialWorkbook：空白儲存格不會清空既有資料，無效工作表丟出中文說明', () => {
  const p = sampleProject();
  const sheets = [{
    sheet: '控制措施填報',
    data: [
      ['控制措施編號', '執行狀態', '實施方式', '證據位置'],
      ['A.6.5', '', '', '']
    ]
  }];
  const d = A.diffPartialWorkbook(p, sheets);
  assert.equal(d.changes.length, 0, '空白儲存格不覆蓋既有值');

  assert.throws(() => A.diffPartialWorkbook(p, [{ sheet: '說明', data: [['標題', '內容'], ['a', 'b']] }]), /找不到可局部匯回的工作表/);
});
