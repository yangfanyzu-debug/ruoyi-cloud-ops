// 文档版本、重审记录均按产生顺序展示，不改变接口返回的倒序数组。
export function auditThreads(versions) {
  return [...versions].sort((a, b) => a.versionNo - b.versionNo).flatMap(version =>
    [...(version.audits || [])].sort((a, b) => a.id - b.id).map(audit => ({ version, audit }))
  )
}

// 首次加载历史对话时限制并发，避免审核记录较多时同时打满接口。
export async function loadConversations(threads, load, concurrency = 4) {
  const queue = [...threads]
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) await load(queue.shift())
  }))
}
