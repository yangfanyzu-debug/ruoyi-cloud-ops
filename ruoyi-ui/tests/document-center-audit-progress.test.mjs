import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const { parseComponent } = require('vue-template-compiler')
const file = new URL('../src/views/document-center/AuditProgress.vue', import.meta.url)
const script = parseComponent(readFileSync(file, 'utf8')).script.content

function createProgress(startedAt) {
  let now = 1000
  let tick
  const module = {}
  runInNewContext(script.replace('export default', 'module.exports ='), {
    module,
    Date: class extends Date { static now() { return now } },
    setInterval(callback) { tick = callback; return 1 },
    clearInterval() { tick = undefined }
  })
  const component = new Vue({ ...module.exports, propsData: { live: true, startedAt } })
  return {
    component,
    advance(ms) { now += ms; tick() },
    timerActive() { return Boolean(tick) }
  }
}

test('elapsed time refreshes without audit events', () => {
  const clock = createProgress(new Date(0).toISOString())
  try {
    assert.equal(clock.component.elapsed, '1 秒')
    clock.advance(60000)
    assert.equal(clock.component.elapsed, '1 分 1 秒')
  } finally {
    clock.component.$destroy()
  }
  assert.equal(clock.timerActive(), false)
})

test('elapsed time keeps counting when an older audit has no start timestamp', () => {
  const clock = createProgress('')
  try {
    assert.equal(clock.component.elapsed, '0 秒')
    clock.advance(3000)
    assert.equal(clock.component.elapsed, '3 秒')
  } finally {
    clock.component.$destroy()
  }
})
