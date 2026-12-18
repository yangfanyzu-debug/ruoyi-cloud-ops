export const MSG_OPERATOR_OPTIONS = Object.freeze([
  { label: '等于', value: 'equals', mode: 'single' },
  { label: '不等于', value: 'not_equals', mode: 'single' },
  { label: '属于集合', value: 'in', mode: 'multiple' },
  { label: '不属于集合', value: 'not_in', mode: 'multiple' },
  { label: '包含', value: 'contains', mode: 'single' },
  { label: '包含任一', value: 'contains_any', mode: 'multiple' },
  { label: '包含全部', value: 'contains_all', mode: 'multiple' },
  { label: '均不包含', value: 'contains_none', mode: 'multiple' }
].map(option => Object.freeze(option)))

export const STATUS_META = Object.freeze({
  DRAFT: Object.freeze({ label: '草稿', type: 'info' }),
  ACTIVE: Object.freeze({ label: '生效中', type: 'success' }),
  INACTIVE: Object.freeze({ label: '已失效', type: 'info' })
})
