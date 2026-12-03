export const frequencies = {
  weekly: '每周', monthly: '每月', quarterly: '每季度', semiannual: '每半年',
  annual: '每年', as_needed: '按需'
}

export const projectStatuses = { active: '启用', stopped: '停止' }
const checkedResults = { normal: '正常', abnormal: '异常' }
export const inspectionResults = { pending: '待检查', ...checkedResults }

export const projectFields = [
  { key: 'name', label: '项目名称', required: true, wide: true, section: '项目信息', placeholder: '例如：监控系统维保服务项目' },
  { key: 'manager', label: '项目负责人' },
  { key: 'status', label: '项目状态', type: 'radio', options: projectStatuses },
  { key: 'contractNumber', label: '合同编号', section: '合同信息', wide: true },
  { key: 'contractStart', label: '合同开始日期', type: 'date' },
  { key: 'contractEnd', label: '合同结束日期', type: 'date', after: 'contractStart', afterMessage: '合同结束日期不能早于合同开始日期' },
  { key: 'clientName', label: '甲方单位' },
  { key: 'providerName', label: '服务单位' },
  { key: 'serviceSystem', label: '服务系统', section: '服务安排' },
  { key: 'serviceLocation', label: '服务地点' },
  { key: 'serviceFrequency', label: '服务频次', options: frequencies },
  { key: 'description', label: '服务内容', type: 'textarea', placeholder: '填写合同约定的维保范围和服务内容' }
]

export const recordFields = [
  { key: 'serviceType', label: '服务类型', type: 'fixed', options: { inspection: '定期巡检' }, section: '服务信息' },
  { key: 'leadPerson', label: '主服务人员', required: true, placeholder: '填写本次服务的主要人员' },
  { key: 'arrivalDate', label: '实际到场日期', required: true, type: 'date', section: '到场与离场' },
  { key: 'departureDate', label: '实际离场日期', type: 'date', after: 'arrivalDate',
    afterMessage: '实际离场日期不能早于实际到场日期', placeholder: '尚未离场可留空' },
  { key: 'description', label: '服务内容', type: 'textarea', placeholder: '填写本次巡检的范围和实际完成事项' }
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
