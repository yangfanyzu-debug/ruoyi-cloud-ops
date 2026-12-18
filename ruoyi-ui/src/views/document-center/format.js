/**
 * 后端统一用 UTC 存时间并以 ISO 串返回，前端要转成本地时区显示。
 * 不能直接切字符串——那会把 UTC 时间当成本地时间，差一个时区。
 */

function pad(value) {
  return String(value).padStart(2, '0')
}

export function formatDateTime(value, withSeconds = false) {
  if (!value) {
    return '-'
  }
  const date = new Date(value)
  if (isNaN(date.getTime())) {
    return String(value)
  }
  const day = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
  const time = pad(date.getHours()) + ':' + pad(date.getMinutes())
  return withSeconds ? day + ' ' + time + ':' + pad(date.getSeconds()) : day + ' ' + time
}

export function formatClock(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  if (isNaN(date.getTime())) {
    return ''
  }
  return pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
}

export function formatPageRanges(pages) {
  const ranges = []
  for (const page of pages) {
    const last = ranges[ranges.length - 1]
    if (last && page === last[1] + 1) {
      last[1] = page
    } else {
      ranges.push([page, page])
    }
  }
  return ranges.map(([start, end]) => start === end ? String(start) : `${start}–${end}`).join('、') || '无'
}

const CONCLUSIONS = { pass: '通过', fail: '不通过', review: '需复核' }
const SEVERITIES = { high: '高', medium: '中', low: '低' }

export function formatConclusion(value) {
  return CONCLUSIONS[value] || value
}

export function formatSeverity(value) {
  return SEVERITIES[value] || value
}

export function formatPdfCoverage(coverage) {
  if (!coverage) {
    return []
  }
  return [
    { label: '文字层送审页', pages: formatPageRanges(coverage.textLayerPages) },
    { label: '图片识别送审页', pages: formatPageRanges(coverage.imagePages) },
    { label: '需人工复核页', pages: formatPageRanges(coverage.unreviewedPages) }
  ]
}
