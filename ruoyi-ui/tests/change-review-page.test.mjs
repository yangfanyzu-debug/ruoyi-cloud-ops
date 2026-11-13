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
console.log('change-review-page test passed')
