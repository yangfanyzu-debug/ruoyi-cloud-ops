import { formatConclusion, formatDateTime, formatPdfCoverage, formatSeverity } from './format.js'

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, character => HTML_ENTITIES[character])
}

function detail(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
}

function textList(items = []) {
  return `<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
}

export function createAuditReport(document) {
  const audit = document.latestAudit
  const result = audit.result
  const fileName = document.fileName || '文档'
  const stem = fileName.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 60) || '文档'
  const coverage = formatPdfCoverage(result.pdfCoverage)
  const findings = result.findings || []
  const model = (audit.modelCalls || []).filter(call => call.status === 'succeeded').pop()
  const findingList = findings.map(finding => `<li class="finding">
    <h3>${escapeHtml(finding.issue)}${finding.severity ? `<span>${escapeHtml(formatSeverity(finding.severity))}</span>` : ''}</h3>
    ${finding.basis ? `<p>${escapeHtml(finding.basis)}</p>` : ''}
    ${finding.quote ? `<blockquote>${escapeHtml(finding.quote)}</blockquote>` : ''}
    ${finding.suggestion ? `<p><strong>建议</strong>　${escapeHtml(finding.suggestion)}</p>` : ''}
  </li>`).join('')

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${escapeHtml(fileName)} · 审核报告</title>
  <style>
    :root { color-scheme: light; --ink: #202925; --muted: #4e5d54; --line: #d4ded7; --accent: #115844; }
    * { box-sizing: border-box; }
    body { margin: 0; color: var(--ink); background: #eef3ef; font: 15px/1.65 "PingFang SC", "Microsoft YaHei", sans-serif; }
    main { max-width: 820px; margin: 36px auto; padding: clamp(20px, 5vw, 48px); background: #fff; border-top: 6px solid var(--accent); overflow-wrap: anywhere; }
    header { padding-bottom: 18px; border-bottom: 1px solid var(--line); }
    h1, h2, h3, p { margin: 0; }
    header p { margin-top: 6px; color: var(--muted); }
    h1 { font: 700 32px/1.2 "Songti SC", SimSun, serif; }
    h2 { font-size: 19px; margin-bottom: 10px; }
    h3 { font-size: 15px; }
    section { margin-top: 22px; }
    p, li, dd, blockquote { white-space: pre-wrap; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 0; }
    dl > div { padding: 8px 10px; background: #f1f5f2; }
    dt { color: var(--muted); font-size: 12px; }
    dd { margin: 2px 0 0; }
    .verdict { display: inline-block; margin: 0 0 8px; padding: 2px 10px; color: var(--accent); border: 1px solid var(--accent); font-weight: 700; }
    .warnings { padding: 10px 14px; border-left: 3px solid #9c6619; background: #fff7e8; }
    ul, ol { margin: 6px 0; padding-left: 24px; }
    .finding { padding: 8px 0 12px; border-bottom: 1px solid var(--line); }
    .finding h3 span { margin-left: 10px; font-size: 12px; color: var(--muted); }
    .finding p { margin-top: 6px; }
    blockquote { margin: 6px 0; padding-left: 12px; border-left: 3px solid var(--line); color: var(--muted); }
    @media (max-width: 820px) { main { margin: 0 auto; } }
    @media print { body, dl > div, .warnings { background: #fff; } main { margin: 0; padding: 0; } h2, h3 { break-after: avoid; } }
  </style>
</head>
<body>
<main>
  <header><h1>文档审核报告</h1><p>${escapeHtml(fileName)}</p></header>
  <section>
    <h2>审核结论</h2>
    <span class="verdict">${escapeHtml(formatConclusion(result.conclusion) || '—')}</span>
    ${result.summary ? `<p>${escapeHtml(result.summary)}</p>` : ''}
    <dl>${detail('审核编号', audit.id)}${detail('正文审核模型', model ? model.modelName : '—')}${detail('完成时间', formatDateTime(audit.finishedAt, true))}</dl>
  </section>
  ${coverage.length ? `<section><h2>PDF 审核覆盖</h2><dl>${coverage.map(item => detail(item.label, item.pages)).join('')}</dl></section>` : ''}
  ${result.warnings && result.warnings.length ? `<section class="warnings"><h2>审核提示</h2>${textList(result.warnings)}</section>` : ''}
  <section><h2>问题清单</h2>${findings.length ? `<ol>${findingList}</ol>` : '<p>没有发现问题。</p>'}</section>
  ${result.suggestions && result.suggestions.length ? `<section><h2>整体建议</h2>${textList(result.suggestions)}</section>` : ''}
</main>
</body>
</html>`

  return { html, filename: `${stem}-审核报告-${audit.id}.html` }
}
