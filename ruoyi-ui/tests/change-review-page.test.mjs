import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const orders = fs.readFileSync('src/views/change-review/orders.vue', 'utf8')
// 执行实际点击方法，验证保留管理页且使用路由生成的新标签页地址。
const method = orders.match(/    open\(row\) \{([\s\S]*?)\n    \},/)[1]
let resolvedPath
let opened
const open = vm.runInNewContext(`(function(row) { ${method} })`, {
  window: { open(...args) { opened = args } }
})
open.call({
  $router: {
    resolve({ path }) { resolvedPath = path; return { href: '/#/change-review/workbench/42' } },
    push() { assert.fail('工作台不应切换当前管理页') }
  }
}, { orderId: 42 })
assert.equal(resolvedPath, '/change-review/workbench/42')
assert.deepEqual(opened, ['/#/change-review/workbench/42', '_blank', 'noopener'])

// 独立路由不能再次挂载 Layout，否则新标签页仍出现菜单及系统内标签栏。
const router = fs.readFileSync('src/router/index.js', 'utf8')
const route = router.slice(router.indexOf("path: '/change-review/workbench/:orderId'"), router.indexOf("path: '/report-management/audit-workbench"))
assert.match(route, /component: \(\) => import\('@\/views\/change-review\/workbench'\)/)
assert.doesNotMatch(route, /component: Layout|children:/)
// 执行实际加载与状态判断：仅当前列表存在排队/审核中的任务时继续静默轮询。
const loadBody = orders.match(/async load\(silent = false\) \{([\s\S]*?)\n    \},/)[1]
const processingBody = orders.match(/    hasProcessing\(\) \{([\s\S]*?)\n    \}/)[1]
const hasProcessing = vm.runInNewContext(`(function() { ${processingBody} })`)
let scheduled
let rows = []
let fail = false
let requests = 0
const load = vm.runInNewContext(`(async function(silent = false) { ${loadBody} })`, {
  clearTimeout() { scheduled = null },
  setTimeout(callback, delay) { scheduled = { callback, delay }; return 1 },
  async listOrders() {
    requests++
    if (fail) throw new Error('网络暂不可用')
    return { items: rows, total: rows.length }
  },
  errorMessage: error => error.message
})
function context(items = []) {
  const value = { generation: 0, query: {}, timer: null, items, error: '', load(silent) { return load.call(this, silent) } }
  Object.defineProperty(value, 'hasProcessing', { get() { return hasProcessing.call(this) } })
  return value
}
for (const status of ['pending', 'running', 'completed', 'failed', null]) {
  rows = [{ audit: status ? { executionStatus: status, effectiveStatus: 'manual_pass' } : null }]
  const ctx = context()
  await ctx.load()
  assert.equal(Boolean(scheduled), ['pending', 'running'].includes(status), String(status))
  if (scheduled) assert.equal(scheduled.delay, 10000)
  else assert.equal(ctx.timer, null)
}
rows = []
await context().load()
assert.equal(scheduled, null, '空列表不应自动轮询')

for (const [silent, expected] of [[true, [false]], [false, [true, false]]]) {
  rows = [{ audit: { executionStatus: 'pending' } }]
  const updates = []
  const ctx = context()
  Object.defineProperty(ctx, 'loading', { set(value) { updates.push(value) } })
  await ctx.load(silent)
  assert.deepEqual(updates, expected)
  assert.equal(scheduled.delay, 10000)
}
// 排队任务完成后，执行已安排的轮询即应取消下一轮。
const ctx = context()
rows = [{ audit: { executionStatus: 'running' } }]
await ctx.load()
rows = [{ audit: { executionStatus: 'completed', effectiveStatus: 'fail' } }]
await scheduled.callback()
assert.equal(ctx.timer, null)
assert.equal(scheduled, null)
// 已停止轮询时，手动刷新仍调用接口；发现新任务后恢复轮询。
rows = [{ audit: { executionStatus: 'pending' } }]
const beforeManual = requests
await ctx.load()
assert.equal(requests, beforeManual + 1)
assert.equal(scheduled.delay, 10000)
// 临时请求失败保留进行中任务的轮询；首次加载失败且无已知任务时停止。
fail = true
await ctx.load(true)
assert.equal(ctx.error, '网络暂不可用')
assert.equal(scheduled.delay, 10000)
await context().load()
assert.equal(scheduled, null)
console.log('change-review-page test passed')
