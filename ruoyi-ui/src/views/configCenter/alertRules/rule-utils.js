const MSG_OPERATOR_LABELS = {
  equals: '=',
  not_equals: '!=',
  in: 'in',
  not_in: 'not in',
  contains: 'contains',
  contains_any: 'contains any',
  contains_all: 'contains all',
  contains_none: 'contains none'
}

const MSG_MULTI_VALUE_OPERATORS = ['in', 'not_in', 'contains_any', 'contains_all', 'contains_none']

export function normalizeMsgCondition(msg = {}) {
  const operator = String((msg && msg.operator) || '').trim()
  return {
    operator,
    value: String((msg && msg.value) || '').trim(),
    values: ((msg && msg.values) || []).map(value => String(value).trim())
  }
}

export function isMsgConfigured(msg = {}) {
  return Boolean(normalizeMsgCondition(msg).operator)
}

export function isMsgMultiValueOperator(operator) {
  return MSG_MULTI_VALUE_OPERATORS.includes(operator)
}

export function normalizeRule(rule = {}) {
  return {
    systems: (rule.systems || []).map(value => String(value).trim()),
    sources: (rule.sources || []).map(value => String(value).trim()),
    msg: normalizeMsgCondition(rule.msg)
  }
}

export function buildMsgText(msg = {}) {
  const normalized = normalizeMsgCondition(msg)
  if (!normalized.operator) return 'msg = 不限制'
  const label = MSG_OPERATOR_LABELS[normalized.operator] || normalized.operator
  const value = isMsgMultiValueOperator(normalized.operator)
    ? `[${normalized.values.join(', ')}]`
    : normalized.value
  return `msg ${label} ${value || '-'}`
}

export function buildRuleText(rule) {
  const normalized = normalizeRule(rule)
  const system = normalized.systems.length ? `System = ${normalized.systems.join('、')}` : 'System = 不限制'
  const source = normalized.sources.length ? `告警源 = ${normalized.sources.join('、')}` : '告警源 = 不限制'
  return `${system} & ${source} & ${buildMsgText(normalized.msg)}`
}

export function filterRules(rules = [], keyword = '') {
  const query = String(keyword).trim().toLowerCase()
  return rules
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) => {
      if (!query) return true
      const normalized = normalizeRule(rule)
      return [
        ...normalized.systems,
        ...normalized.sources,
        normalized.msg.operator,
        normalized.msg.value,
        ...normalized.msg.values
      ].some(value => value.toLowerCase().includes(query))
    })
}

export function clampPage(page, total, pageSize) {
  const size = Math.max(1, Number(pageSize) || 1)
  const lastPage = Math.max(1, Math.ceil(Math.max(0, Number(total) || 0) / size))
  return Math.min(Math.max(1, Number(page) || 1), lastPage)
}

export function rulesRequireField(rules = [], key) {
  const normalizedRules = rules.map(rule => normalizeRule(rule))
  return normalizedRules.length > 0 && normalizedRules.every(rule => rule[key].length > 0)
}

export function buildExpression(rules = []) {
  return rules.map(rule => {
    const normalized = normalizeRule(rule)
    const clauses = []
    if (normalized.systems.length === 1) clauses.push(`system = ${normalized.systems[0]}`)
    if (normalized.systems.length > 1) clauses.push(`system in [${normalized.systems.join(', ')}]`)
    if (normalized.sources.length === 1) clauses.push(`source = ${normalized.sources[0]}`)
    if (normalized.sources.length > 1) clauses.push(`source in [${normalized.sources.join(', ')}]`)
    if (isMsgConfigured(normalized.msg)) clauses.push(buildMsgText(normalized.msg))
    return clauses.length ? `(${clauses.join(' and ')})` : '(未配置)'
  }).join(' OR ')
}

function canonicalRule(rule) {
  const normalized = normalizeRule(rule)
  const msgValues = isMsgMultiValueOperator(normalized.msg.operator)
    ? normalized.msg.values.slice().sort().join('\u001f')
    : normalized.msg.value
  return `${normalized.systems.slice().sort().join('\u001f')}\u001e${normalized.sources.slice().sort().join('\u001f')}\u001e${normalized.msg.operator}\u001e${msgValues}`
}

export function validateRules(rules) {
  const cardErrors = []
  const summary = []
  if (!Array.isArray(rules) || !rules.length) return { valid: false, cardErrors: [], summary: ['至少需要一条规则'] }
  if (rules.length > 100) summary.push('规则数量不能超过 100 条')
  const seen = new Map()
  rules.forEach((rule, index) => {
    const normalized = normalizeRule(rule)
    const errors = []
    if (!normalized.systems.length && !normalized.sources.length && !isMsgConfigured(normalized.msg)) errors.push('System、告警源和 Msg 不能同时为空')
    if (new Set(normalized.systems).size !== normalized.systems.length) errors.push('System 不能包含重复值')
    if (new Set(normalized.sources).size !== normalized.sources.length) errors.push('告警源不能包含重复值')
    if ([...normalized.systems, ...normalized.sources].some(value => !value || value.length > 64)) errors.push('单个值不能为空且不能超过 64 个字符')
    if (isMsgConfigured(normalized.msg)) {
      const msgValues = isMsgMultiValueOperator(normalized.msg.operator) ? normalized.msg.values : [normalized.msg.value]
      if (!MSG_OPERATOR_LABELS[normalized.msg.operator]) errors.push('Msg 操作符无效')
      if (!msgValues.length || msgValues.some(value => !value)) errors.push('Msg 条件值不能为空')
      if (msgValues.some(value => value.length > 512)) errors.push('Msg 条件单值不能超过 512 个字符')
      if (isMsgMultiValueOperator(normalized.msg.operator) && new Set(msgValues).size !== msgValues.length) errors.push('Msg 条件不能包含重复值')
    }
    const canonical = canonicalRule(rule)
    if (seen.has(canonical)) errors.push(`与规则 ${seen.get(canonical) + 1} 完全重复`)
    else seen.set(canonical, index)
    cardErrors[index] = errors
    errors.forEach(error => summary.push(`规则 ${index + 1}：${error}`))
  })
  return { valid: summary.length === 0, cardErrors, summary }
}

export function cloneRules(rules = []) {
  return rules.map((rule, index) => ({ ...normalizeRule(rule), sortOrder: index + 1 }))
}
