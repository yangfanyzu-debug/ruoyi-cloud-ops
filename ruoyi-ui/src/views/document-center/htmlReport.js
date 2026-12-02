import { formatConclusion, formatDateTime, formatPdfCoverage, formatSeverity } from './format.js'

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, character => HTML_ENTITIES[character])
}

// 破折号在下载件里会被当成连字符，读起来像乱码（19 名它）。
function normalize(value) {
  return String(value == null ? '' : value).replace(/[–—]/g, '-')
}

function text(value) {
  return escapeHtml(normalize(value).trim())
}

function detail(label, value) {
  return `<div><dt>${text(label)}</dt><dd>${text(value)}</dd></div>`
}

function figureDetail(label, value) {
  return `<div><dt>${text(label)}</dt><dd class="figure">${text(value)}</dd></div>`
}

export function createAuditReport(document) {
  const audit = document.latestAudit
  const result = audit.result
  const fileName = document.fileName || '文档'
  const stem = fileName.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 60) || '文档'
  const coverage = formatPdfCoverage(result.pdfCoverage)
  const findings = result.findings || []
  const suggestions = result.suggestions || []
  const warnings = result.warnings || []
  const model = (audit.modelCalls || []).filter(call => call.status === 'succeeded').pop()
  const conclusion = result.conclusion || ''

  const findingList = findings.map(finding => `<li class="finding">
<div class="finding-head"><span class="severity is-${text(finding.severity || 'low')}">${text(formatSeverity(finding.severity))}</span><h3>${text(finding.issue)}</h3></div>
<dl class="finding-detail">${finding.basis ? `<div><dt>依据</dt><dd>${text(finding.basis)}</dd></div>` : ''}${finding.quote ? `<div><dt>原文</dt><dd class="quote">${text(finding.quote)}</dd></div>` : ''}${finding.suggestion ? `<div><dt>建议</dt><dd>${text(finding.suggestion)}</dd></div>` : ''}</dl>
</li>`).join('')

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${text(fileName)} 的文档审核报告，结论${text(formatConclusion(conclusion))}。">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${text(fileName)} · 审核报告</title>
  <style>
    /* Hallmark · shape: document · genre: modern-minimal · theme: Wayfind (dealt 3/3) · redesign: full
     * paper: oklch(96.6% 0.005 255) · accent: oklch(52% 0.17 252) · display: Songti SC · body: PingFang SC · hero: banner · nav: none · footer: running foot · signature: the verdict plate
     * axes: light/roman-serif/cool · posture: restrained · contrast: pass · fold: pass · v2.0.0 */
    /* Hallmark · pre-emit critique: P4 H4 E3 S4 R4 V3 · weakest: E, the findings block was the one part with no settled pattern; gave each finding a ruled head row instead of a stacked card */
    /* Hallmark · dropped "合同缺少明确的签署日期高", "付款账户信息与营业执照名称不一致中", "质保期条款表述笼统低" · 38iii names the accented word */
    :root {
      --space-3xs: 2px; --space-2xs: 4px; --space-xs: 8px; --space-sm: 12px; --space-md: 16px; --space-lg: 24px; --space-xl: 40px; --space-2xl: 64px; --space-3xl: 96px;
      --text-xs: 0.8125rem; --text-sm: 0.875rem; --text-md: 1rem; --text-lg: 1.25rem; --text-xl: 1.5625rem; --text-2xl: 1.953rem;
      --text-display-s: clamp(2.5rem, 3.4vw + 0.5rem, 4rem); --text-section: clamp(2rem, 1.6vw + 1.1rem, 2.75rem);
      --color-paper: oklch(96.6% 0.005 255); --color-paper-2: oklch(92.5% 0.012 256); --color-paper-3: oklch(99.2% 0.004 250);
      --color-ink: oklch(27% 0.025 258); --color-ink-2: oklch(40% 0.025 258); --color-muted: oklch(52% 0.028 258);
      --color-rule: oklch(86% 0.012 256); --color-ink-rule: oklch(34% 0.025 258);
      --color-accent: oklch(52% 0.17 252); --color-accent-ink: oklch(99.2% 0.004 250); --color-focus: oklch(58% 0.2 252);
      --color-pass: oklch(52% 0.13 162); --color-fail: oklch(52% 0.175 24); --color-review: oklch(55% 0.14 76); --color-review-deep: oklch(45% 0.11 76);
      --font-display: "Songti SC", "SimSun", "Songti TC", serif;
      --font-body: "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", system-ui, sans-serif;
      --font-figure: "SF Mono", Menlo, Consolas, "Monaco", monospace;
      --rule-hair: 1px; --rule-bar: 2px;
      --section-gap: 120px; --measure: 68ch;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body { overflow-x: clip; }
    body { margin: 0; background: var(--color-paper); color: var(--color-ink); font-family: var(--font-body); font-size: var(--text-md); line-height: 1.65; -webkit-font-smoothing: antialiased; }
    h1, h2, h3, p, dl, dd, ul, ol, figure, blockquote { margin: 0; }
    h1, h2, h3 { font-family: var(--font-display); font-weight: 700; font-synthesis: none; line-height: 1.15; letter-spacing: -0.01em; overflow-wrap: break-word; min-width: 0; text-wrap: balance; }
    h1 { font-size: var(--text-display-s); }
    h2 { font-size: var(--text-section); line-height: 1.1; }
    h3 { font-size: var(--text-lg); line-height: 1.3; }
    p, dd { text-wrap: pretty; }
    ul, ol { padding: 0; }
    .figure { font-family: var(--font-figure); font-variant-numeric: tabular-nums; }
    html { scrollbar-color: var(--color-muted) var(--color-paper); }
    ::selection { background: color-mix(in oklab, var(--color-accent) 22%, transparent); color: var(--color-ink); }
    .report { max-width: 1152px; margin-inline: auto; padding: var(--space-2xl) var(--space-xl) var(--space-3xl); }
    .masthead { padding-bottom: var(--space-xl); border-bottom: var(--rule-bar) solid var(--color-ink-rule); }
    .subject { margin-top: var(--space-xs); color: var(--color-ink-2); font-size: var(--text-lg); }
    .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); margin-top: var(--space-xl); padding-top: var(--space-lg); border-top: var(--rule-hair) solid var(--color-rule); }
    .facts dt { color: var(--color-muted); font-size: var(--text-sm); }
    .facts dd { margin-top: var(--space-3xs); font-size: var(--text-md); }
    .facts dd.figure { font-size: var(--text-sm); }
    section + section { margin-top: var(--section-gap); }
    .verdict-panel { display: grid; grid-template-columns: minmax(0, 26rem) minmax(0, 1fr); gap: var(--space-xl); align-items: center; }
    .verdict-plate { display: grid; place-items: center; min-height: 15rem; padding: var(--space-xl); border: var(--rule-bar) solid var(--color-ink-rule); }
    .verdict-word { font-family: var(--font-display); font-size: var(--text-display-s); font-weight: 700; line-height: 1.05; }
    .verdict-word.is-pass { color: var(--color-pass); }
    .verdict-word.is-fail { color: var(--color-fail); }
    .verdict-word.is-review { color: var(--color-review); }
    .verdict-summary { max-width: var(--measure); font-size: var(--text-lg); line-height: 1.6; white-space: pre-wrap; }
    .notes-band { min-height: 15rem; padding: var(--space-xl); background: var(--color-ink); color: var(--color-paper); }
    .notes-list { display: grid; gap: var(--space-sm); margin-top: var(--space-lg); }
    .notes-list li { display: flex; gap: var(--space-sm); align-items: baseline; }
    .notes-list li::before { content: ''; flex: none; width: var(--space-xs); height: var(--space-xs); background: var(--color-review); }
    .notes-list li span { white-space: pre-wrap; }
    .coverage-list { display: grid; gap: 0; margin-top: var(--space-lg); border-top: var(--rule-bar) solid var(--color-ink-rule); }
    .coverage-list > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-lg); align-items: baseline; padding: var(--space-md) 0; border-bottom: var(--rule-hair) solid var(--color-rule); }
    .coverage-list dt { color: var(--color-muted); font-size: var(--text-sm); }
    .coverage-list dd { font-size: var(--text-lg); }
    .finding-list { margin-top: var(--space-lg); list-style: none; counter-reset: finding; }
    .finding { padding: var(--space-lg) 0; border-top: var(--rule-hair) solid var(--color-rule); }
    .finding:first-child { border-top: var(--rule-bar) solid var(--color-ink-rule); }
    .finding-head { display: flex; gap: var(--space-md); align-items: baseline; }
    .finding-head h3 { flex: 1; }
    .severity { flex: none; min-width: 2.25rem; padding: var(--space-3xs) var(--space-xs); color: var(--color-paper-3); font-family: var(--font-figure); font-size: var(--text-sm); text-align: center; }
    .severity.is-high { background: var(--color-fail); }
    .severity.is-medium { background: var(--color-review-deep); }
    .severity.is-low { background: var(--color-ink-2); }
    .finding-detail { display: grid; gap: var(--space-sm); margin-top: var(--space-md); padding-left: calc(2.25rem + var(--space-md)); }
    .finding-detail > div { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr); gap: var(--space-md); align-items: baseline; }
    .finding-detail dt { color: var(--color-muted); font-size: var(--text-sm); }
    .finding-detail dd { white-space: pre-wrap; }
    .finding-detail dd.quote { padding: var(--space-sm) var(--space-md); background: var(--color-paper-2); font-family: var(--font-figure); font-size: var(--text-sm); }
    .suggestions-well { min-height: 15rem; padding: var(--space-xl); background: var(--color-paper-2); }
    .suggestion-list { display: grid; gap: var(--space-lg); margin-top: var(--space-lg); list-style: none; counter-reset: suggestion; }
    .suggestion-list li { display: grid; grid-template-columns: 3rem minmax(0, 1fr); gap: var(--space-lg); align-items: baseline; }
    .suggestion-list li::before { counter-increment: suggestion; content: counter(suggestion, decimal-leading-zero); color: var(--color-muted); font-family: var(--font-figure); font-size: var(--text-xl); }
    .suggestion-list li span { display: block; white-space: pre-wrap; }
    .report-foot { margin-top: var(--section-gap); padding-top: var(--space-md); border-top: var(--rule-bar) solid var(--color-ink-rule); color: var(--color-muted); font-size: var(--text-sm); }
    @media (max-width: 60rem) {
      .report { padding: var(--space-xl) var(--space-lg) var(--space-2xl); }
      .facts { grid-template-columns: minmax(0, 1fr); gap: var(--space-md); }
      .verdict-panel { grid-template-columns: minmax(0, 1fr); gap: var(--space-lg); }
      .verdict-plate { min-height: 10rem; }
      .coverage-list > div { grid-template-columns: minmax(0, 1fr); gap: var(--space-2xs); }
      .finding-detail { padding-left: 0; }
      section + section { margin-top: var(--space-2xl); }
    }
    @media print {
      body { background: var(--color-paper-3); }
      .report { max-width: none; padding: 0; }
      .verdict-panel, .notes-band { break-inside: avoid; }
      h2, h3 { break-after: avoid; }
      .finding { break-inside: avoid; }
    }
  </style>
</head>
<body>
<main class="report">
  <header class="masthead">
    <h1>文档审核报告</h1>
    <p class="subject">${text(fileName)}</p>
    <dl class="facts">
      <div><dt>审核编号</dt><dd class="figure">${text(audit.id)}</dd></div>
      <div><dt>正文审核模型</dt><dd class="figure">${text(model ? model.modelName : '—')}</dd></div>
      <div><dt>完成时间</dt><dd class="figure">${text(formatDateTime(audit.finishedAt, true))}</dd></div>
    </dl>
  </header>
  <section class="verdict">
    <h2>审核结论</h2>
    <div class="verdict-panel">
      <div class="verdict-plate"><p class="verdict-word is-${text(conclusion)}">${text(formatConclusion(conclusion)) || '—'}</p></div>
      <p class="verdict-summary">${text(result.summary)}</p>
    </div>
  </section>
  ${warnings.length ? `<section class="notes">
    <div class="notes-band">
      <h2>审核提示</h2>
      <ul class="notes-list">${warnings.map(warning => `<li><span>${text(warning)}</span></li>`).join('')}</ul>
    </div>
  </section>` : ''}
  ${coverage.length ? `<section class="coverage">
    <h2>PDF 审核覆盖</h2>
    <dl class="coverage-list">${coverage.map(item => figureDetail(item.label, item.pages)).join('')}</dl>
  </section>` : ''}
  <section class="findings">
    <h2>问题清单</h2>
    ${findings.length ? `<ol class="finding-list">${findingList}</ol>` : '<p class="verdict-summary">没有发现问题。</p>'}
  </section>
  ${suggestions.length ? `<section class="suggestions">
    <h2>整体建议</h2>
    <div class="suggestions-well">
      <ol class="suggestion-list">${suggestions.map(suggestion => `<li><span>${text(suggestion)}</span></li>`).join('')}</ol>
    </div>
  </section>` : ''}
  <footer class="report-foot">文档审核报告　审核编号 ${text(audit.id)}　${text(formatDateTime(audit.finishedAt, true))}</footer>
</main>
</body>
</html>`

  return { html, filename: `${stem}-审核报告-${audit.id}.html` }
}
