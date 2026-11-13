import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync('src/views/change-review/conversation.js', 'utf8')
const { auditThreads, loadConversations } = await import(`data:text/javascript,${encodeURIComponent(source)}`)
const versions = [
  { id: 20, versionNo: 2, audits: [{ id: 23 }, { id: 22 }] },
  { id: 10, versionNo: 1, audits: [{ id: 11 }] }
]
assert.deepEqual(auditThreads(versions).map(item => item.audit.id), [11, 22, 23])
assert.deepEqual(versions[0].audits.map(item => item.id), [23, 22], '排序不应修改接口缓存')
let active = 0
let peak = 0
const loaded = []
await loadConversations(auditThreads(versions), async ({ audit }) => {
  active++
  peak = Math.max(peak, active)
  await new Promise(resolve => setTimeout(resolve, 5))
  loaded.push(audit.id)
  active--
}, 2)
assert.equal(peak, 2)
assert.deepEqual(loaded.sort((a, b) => a - b), [11, 22, 23])

const page = fs.readFileSync('src/views/change-review/workbench.vue', 'utf8')
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/import[\s\S]*?from '[^']+'\n/g, '').replace('export default', '')
let request
let submit
const component = vm.runInNewContext(`(${script})`, {
  ReviewChat: {}, ReviewStatus: {}, displayTime: value => value, auditThreads, loadConversations,
  getMessages: id => request(id), sendMessage: (...args) => submit(...args), errorMessage: error => error.message
})
const methods = component.methods
const ctx = {
  threads: auditThreads(versions), auditId: 23, messageGeneration: 0,
  conversations: { 11: [{ id: 1, status: 'completed' }], 22: [{ id: 2, status: 'running' }] },
  messageErrors: {},
  $set(object, key, value) { object[key] = value },
  $delete(object, key) { delete object[key] }
}
const fetched = []
request = async id => { fetched.push(id); return [{ id: id * 10, status: 'completed' }] }
await methods.loadMessages.call(ctx)
assert.deepEqual(fetched.sort((a, b) => a - b), [22, 23], '已完成历史对话复用缓存，当前及生成中的对话继续轮询')
assert.equal(ctx.conversations[11][0].id, 1)

request = async id => { if (id === 22) throw new Error('历史对话加载失败'); return [] }
await methods.loadMessages.call(ctx, 22)
assert.equal(ctx.messageErrors[22], '历史对话加载失败')
assert.equal(ctx.conversations[22][0].id, 220, '单条加载失败保留已加载内容')
assert.deepEqual(ctx.conversations[23], [], '历史加载失败不应影响当前对话')

let finish
request = () => new Promise(resolve => { finish = resolve })
ctx.threads = [{ audit: { id: 23 } }]
const pending = methods.loadMessages.call(ctx)
ctx.messageGeneration++ // 模拟切换变更单后新的一轮请求。
finish([{ id: 999, status: 'completed' }])
await pending
assert.deepEqual(ctx.conversations[23], [], '过期响应不能覆盖新上下文')

const selection = {
  versionId: 20, auditId: 23, question: '旧问题', reason: '旧理由', confirmationOpen: true,
  loadPreview() { this.previewLoaded = true }, loadMessages() {},
  selectHistorical: methods.selectHistorical
}
methods.locate.call(selection, 'b85', 10, 11)
assert.equal(selection.versionId, 10)
assert.equal(selection.auditId, 11)
assert.equal(selection.anchor, 'b85')
assert.equal(selection.previewLoaded, true)
assert.equal(selection.confirmationOpen, false)
assert.equal(selection.question, '')
let completeSend
let sentTo
submit = (...args) => { sentTo = args; return new Promise(resolve => { completeSend = resolve }) }
const sender = {
  auditId: 50, audit: { isFinished: true }, question: '旧记录的问题', sending: false, chatBusy: false,
  async loadMessages(id) { this.reloadedId = id },
  $nextTick() { assert.fail('切换上下文后不应滚动旧记录') },
  $message: { error(error) { assert.fail(error) } }
}
const sending = methods.send.call(sender)
sender.auditId = 52
sender.question = '新记录的问题'
completeSend()
await sending
assert.deepEqual(sentTo, [50, '旧记录的问题'])
assert.equal(sender.question, '新记录的问题')
assert.equal(sender.reloadedId, 50)
assert.equal(sender.sending, false)
assert.doesNotMatch(page, /<el-tabs|<el-tab-pane/, '统一对话工作台不再拆分标签页')
console.log('change-review-conversation test passed')
