export const frequencies = {
  weekly: '每周', monthly: '每月', quarterly: '每季度', semiannual: '每半年',
  annual: '每年', as_needed: '按需'
}

export const projectStatuses = { active: '启用', stopped: '停止' }
const checkedResults = { normal: '正常', abnormal: '异常' }
export const inspectionResults = { pending: '待检查', ...checkedResults }

export const projectFields = [
  { key: 'name', label: '项目名称', required: true, wide: true, section: '项目与合同' },
  { key: 'contractNumber', label: '合同编号' },
  { key: 'clientName', label: '甲方单位' },
  { key: 'providerName', label: '服务单位' },
  { key: 'contractStart', label: '合同起始时间', type: 'date' },
  { key: 'serviceSystem', label: '服务系统', section: '服务安排' },
  { key: 'serviceLocation', label: '服务地点' },
  { key: 'serviceFrequency', label: '服务频次', options: frequencies },
  { key: 'manager', label: '项目负责人' },
  { key: 'status', label: '状态', options: projectStatuses },
  { key: 'description', label: '服务内容', type: 'textarea' }
]

export const recordFields = [
  { key: 'serviceType', label: '服务类型', options: { inspection: '定期巡检' } },
  { key: 'leadPerson', label: '主服务人员', required: true },
  { key: 'arrivalDate', label: '实际到场日期', required: true, type: 'date' },
  { key: 'departureDate', label: '实际离场日期', type: 'date' },
  { key: 'description', label: '服务内容', type: 'textarea' }
]

export const itemFields = [
  { key: 'name', label: '指标名称', required: true, wide: true, placeholder: '例如：数据库备份检查' },
  { key: 'description', label: '指标描述', type: 'textarea', placeholder: '填写检查范围或判断标准' },
  { key: 'result', label: '检查结果', type: 'radio', options: checkedResults, wide: true },
  { key: 'remark', label: '备注', type: 'textarea', placeholder: '记录实际发现或后续处理事项' }
]

const screenshotTypes = new Map([
  ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['webp', 'image/webp']
])

export function screenshotType(name) {
  const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  return screenshotTypes.get(extension)
}
