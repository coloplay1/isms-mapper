// 在 Node 中載入瀏覽器用的資料與邏輯檔（不含畫面），供測試使用。
// 這些檔案是一般 <script>，在瀏覽器中頂層宣告共用全域範圍；
// 這裡把它們依 index.html 的順序串接，包在同一個函式內執行，效果相同。
const fs = require('node:fs');
const path = require('node:path');

const FILES = ['js/data/controls.js', 'js/data/cases.js', 'js/data/rules.js', 'js/data/docs.js', 'js/core.js', 'js/workbook.js', 'js/cycle.js', 'js/guide.js', 'js/docfill.js'];
const NAMES = ['THEMES', 'ANNEX', 'ANNEX_MAP', 'CLAUSES', 'CLAUSE_MAP', 'CASES', 'SYN', 'FEATURES', 'FEATURE_MAP',
  'INDUSTRIES', 'INDUSTRY_MAP', 'LAWS', 'DEV_ONLY', 'DEV_OR_VENDOR', 'STATUS', 'APP', 'FIELD_LABEL', 'BACKUP_DAYS', 'BACKUP_CHANGES',
  'MAX_IMPORT_BYTES', 'search', 'expand', 'norm', 'baseFocus', 'focusMap', 'naCandidates', 'lawsFor',
  'sanitizeProject', 'backupDue', 'missingReason', 'splitReasons', 'esc', 'safeName', 'blankProject',
  'RISK_REASON', 'riskScore', 'riskLevel', 'riskAccept', 'inherentScore', 'residualScore', 'blankRisk',
  'nextRiskId', 'risksByControl', 'riskChecks', 'sanitizeRisk', 'POLICIES', 'CRITERIA_PRESETS', 'presetCriteria', 'sanitizeCriteria',
  'riskCriteria', 'policyOf', 'criteriaText', 'STATUS_ALIAS', 'REASON_CODES', 'sanitizeDoc', 'docLine', 'parseDocLine', 'reasonCodes',
  'parseControlCodes', 'buildWorkbook', 'buildAuditWorkbook', 'importWorkbook', 'parseCriteria', 'normHead', 'mapColumns', 'IMPORT_COLS',
  'DOCS', 'DOC_LAYERS', 'DOC_REQUIREMENTS', 'DOC_MAP', 'sanitizeCase', 'nextCaseId', 'exportCaseLib', 'mergeCaseLib', 'CASE_LIB_MAX', 'parseRefCodes', 'splitKeywords',
  'snapshotProject', 'sanitizeBaseline', 'bumpVersion', 'nextPeriod', 'rolloverProject', 'compareProjects', 'buildComparisonWorkbook',
  'ACTION_TYPES', 'ACTION_STATUS', 'blankAction', 'sanitizeAction', 'nextActionId', 'actionOverdue', 'actionChecks', 'actionStats',
  'nextSteps', 'guideFacts', 'roadmapSteps', 'roadmapItems', 'docNeed', 'sanitizeScale', 'SCALE_REF', 'LIFECYCLE', 'LIFECYCLE_MAP', 'riskStages', 'caseBrief', 'planDue', 'PLAN_SOON_DAYS', 'auditReadiness', 'weakEvidence', 'boilerplateImpl', 'scaleGaps', 'parseScale', 'crc32', 'unzipEntries', 'zipEntries', 'docFillMap', 'fillDocXml', 'docContext', 'docAppendixXml', 'fillDocx', 'docPrompt', 'controlPrompt', 'anonPerson', 'docInputProject', 'fillKit', 'countPlaceholder', 'fillXlsx', 'fillSheetXml', 'signoffSheet', 'SIGNOFF_MANUAL', 'traceChain', 'AUDIT_RULES', 'SPOT_STALE_DAYS', 'evidenceAge', 'spotCandidates', 'pickSpot', 'sanitizeSpots', 'nextSpotId', 'spotStats', 'selfVerified', 'riskSanity', 'reverseLookup', 'spotEvExample', 'coList', 'normCo',
  'ownerSummary', 'ownerFollowupText', 'buildOwnerWorkbook', 'diffPartialWorkbook', 'applyPartialMerge'];

function load() {
  const src = FILES.map(f => `// ---- ${f}\n` + fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  // eslint-disable-next-line no-new-func
  return new Function(`"use strict";\n${src}\nreturn {${NAMES.join(',')}};`)();
}

module.exports = { load };
