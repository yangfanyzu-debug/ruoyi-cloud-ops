import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const auth = fs.readFileSync(path.resolve('src/utils/auth.js'), 'utf8')

assert.match(auth, /Cookies\.remove\(TokenKey\)/, 'RuoYi should keep removing the Admin-Token cookie')
assert.match(auth, /localStorage\.removeItem\(TokenKey\)/, 'RuoYi logout should also clear the shared localStorage token')

console.log('auth-token-cleanup test passed')
