import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const file = fs.readFileSync('src/views/alertAnalysis/executionLogs/index.vue', 'utf8')
const script = file.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/mg, '').replace('export default', 'page =')
let resolveList, resolveReport
const context = { page: null, listExecutionLogs: () => new Promise(resolve => { resolveList = resolve }), listLogScenarios: async () => ({ items: [] }) }
vm.createContext(context)
vm.runInContext(script, context)
const page = context.page
const state = { ...page.data(), ...page.methods }
assert.equal(state.extra({ extra_data: '{bad' }).system_id, undefined)
assert.equal(state.extra({ extra_data: '{"system_id":"s"}' }).system_id, 's')
assert.equal(state.extra({ extra_data: 'null' }).system_id, undefined)
const first = state.load(); const oldResolve = resolveList
const second = state.load()
resolveList({ items: [{ id: 2 }], total: 1 }); await second
oldResolve({ items: [{ id: 1 }], total: 1 }); await first
assert.equal(state.rows[0].id, 2)
const pending = state.showReport(() => new Promise(resolve => { resolveReport = resolve }))
state.closeReport(); resolveReport({ html: '<h1>old</h1>' }); await pending
assert.equal(state.reportHtml, '')
const api = fs.readFileSync('src/api/executionLogs/index.js', 'utf8')
assert.match(api, /baseURL: '\/execution-log-api\/'/)
assert.doesNotMatch(api, /getToken|@\/utils\/request|prod-api/)
assert.match(file, /run_id: runId, view: '1'/)
console.log('执行日志请求竞态、详情关闭、JSON 容错及独立请求检查通过')
