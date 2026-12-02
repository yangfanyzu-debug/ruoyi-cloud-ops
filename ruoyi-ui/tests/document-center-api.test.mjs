import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const moduleUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

// 把 axios 封装换成记录调用的桩，才能检查每个请求带的 headers。
const stub = moduleUrl(`
export const calls = []
export default function request(config) {
  calls.push(config)
  return Promise.resolve({ data: { ok: true } })
}
`)
const saver = moduleUrl('export function saveAs() {}')

const apiSource = read('../src/api/document-center/index.js')
  .replace("'@/utils/request'", JSON.stringify(stub))
  .replace("'file-saver'", JSON.stringify(saver))

const { calls } = await import(stub)
const api = await import(moduleUrl(apiSource))

test('审核相关请求跳过「防重复提交」判重', async () => {
  calls.length = 0
  await api.startAudit(7)
  await api.saveDocumentPrompt(7, '检查规则')
  await api.testModelConfig(3)
  assert.equal(calls.length, 3)
  for (const config of calls) {
    assert.equal(config.headers.repeatSubmit, false, config.url)
  }
})

test('模型配置的新增与修改仍走「防重复提交」判重', async () => {
  calls.length = 0
  await api.createModelConfig({ name: 'x' })
  await api.updateModelConfig(1, { name: 'x' })
  for (const config of calls) {
    assert.equal(config.headers.repeatSubmit, undefined, config.url)
  }
})
