import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = name => readFileSync(new URL(`../src/views/document-center/${name}`, import.meta.url), 'utf8')
const moduleUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const { createAuditReport } = await import(moduleUrl(source('htmlReport.js').replace(
  "'./format.js'", JSON.stringify(moduleUrl(source('format.js')))
)))

test('exports a standalone HTML report with the same audit fields shown in the workbench', () => {
  const { html, filename } = createAuditReport({
    fileName: '合成扫描件.pdf',
    latestAudit: {
      id: 16, finishedAt: '2026-12-02T03:00:00Z',
      modelCalls: [{ status: 'succeeded', modelName: '正文模型' }],
      result: {
        conclusion: 'review', summary: '第 2 页需复核',
        pdfCoverage: { textLayerPages: [], imagePages: [1], unreviewedPages: [2, 3] },
        warnings: ['第 2–3 页未参与审核'],
        findings: [{ issue: '缺少日期', severity: 'high', basis: '验收要求', quote: '日期：待补', suggestion: '填写日期' }],
        suggestions: ['复核原始扫描件']
      }
    }
  })
  assert.equal(filename, '合成扫描件-审核报告-16.html')
  assert.ok(html.startsWith('<!doctype html>'))
  for (const text of ['审核结论', '需复核', '正文模型', '图片识别送审页</dt><dd class="figure">1', '需人工复核页</dt><dd class="figure">2-3',
    '第 2-3 页未参与审核', '<h3>缺少日期</h3>', '<span class="severity is-high">高</span>', '验收要求', '日期：待补', '填写日期', '复核原始扫描件']) {
    assert.ok(html.includes(text), text)
  }
})

test('gives every conclusion its own colour class', () => {
  for (const [conclusion, label] of [['pass', '通过'], ['fail', '不通过'], ['review', '需复核']]) {
    const { html } = createAuditReport({
      fileName: '样例.pdf',
      latestAudit: { id: 1, result: { conclusion, summary: '摘要' } }
    })
    assert.ok(html.includes(`class="verdict-word is-${conclusion}"`), conclusion)
    assert.ok(html.includes(`>${label}</p>`), label)
  }
})

test('escapes report text before including it in the downloaded HTML', () => {
  const injected = '<img src=x onerror="alert(1)">'
  const { html, filename } = createAuditReport({
    fileName: '验收<报告>.txt',
    latestAudit: { id: 5, result: { conclusion: 'pass', summary: injected, findings: [{ issue: injected, quote: injected }] } }
  })
  assert.equal(filename, '验收_报告_-审核报告-5.html')
  assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'))
  assert.ok(html.includes('验收&lt;报告&gt;.txt'))
  assert.ok(!html.includes(injected))
  assert.ok(!html.includes('PDF 审核覆盖'))
})
