import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const login = fs.readFileSync(path.resolve('src/views/login.vue'), 'utf8')

assert.match(login, /class="login-scene"/, 'login page should use the AI SRE scene shell')
assert.match(login, /AI SRE/, 'login page should present the AI SRE brand')
assert.match(login, /captchaEnabled/, 'login page should preserve RuoYi captcha support')
assert.match(login, /rememberMe/, 'login page should preserve RuoYi remember-me support')
assert.match(login, /this\.\$store\.dispatch\("Login"/, 'login page should preserve the RuoYi login action')
assert.match(login, /isStandaloneRedirect/, 'login page should detect standalone app redirects')
assert.match(login, /\/skill-ide\//, 'login page should explicitly allow returning to Skill IDE')
assert.match(login, /window\.location\.href = target/, 'standalone redirects should use browser navigation')
assert.match(login, /this\.\$router\.push\(\{ path: redirect \}\)/, 'RuoYi internal redirects should still use router navigation')

console.log('login-page test passed')
