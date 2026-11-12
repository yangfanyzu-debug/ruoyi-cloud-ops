import request from '@/utils/request'
import {
  saveAs
} from 'file-saver'

const prefix = '/change-review-api'
const call = (url, method = 'get', data) => request({
  url: prefix + url,
  method,
  ...(method === 'get' ? {
    params: data
  } : {
    data
  }),
  headers: {
    showError: false
  }
}).then(response => response.data)

export const listOrders = query => call('/orders', 'get', query)
export const getOrder = id => call(`/orders/${id}`)
export const getPreview = id => call(`/versions/${id}/preview`)
export const retryAudit = id => call(`/versions/${id}/audits`, 'post')
export const confirmAudit = (id, reason) => call(`/audits/${id}/confirmations`, 'post', {
  reason
})
export const getMessages = id => call(`/audits/${id}/messages`)
export const sendMessage = (id, content) => call(`/audits/${id}/messages`, 'post', {
  content
})
export const getModel = () => call('/model-config')
export const saveModel = data => call('/model-config', 'put', data)
export const getPrompt = () => call('/prompts/active')
export const getPromptVersions = () => call('/prompts')
export const publishPrompt = data => call('/prompts', 'post', data)

export async function downloadVersion(version) {
  const blob = await request({
    url: `${prefix}/versions/${version.id}/download`,
    responseType: 'blob'
  })
  if (blob.type.includes('json')) {
    const error = JSON.parse(await blob.text())
    throw new Error(error.msg || '下载失败')
  }
  saveAs(blob, version.fileName)
}

export function errorMessage(error) {
  return (error.response && error.response.data && error.response.data.msg) || error.message || '请求失败，请重试'
}
