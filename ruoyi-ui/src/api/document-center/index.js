import request from '@/utils/request'
import {
  saveAs
} from 'file-saver'

const prefix = '/document-center-api'
// repeatSubmit: false —— 跳过 RuoYi 的「防重复提交」拦截。
// 那套逻辑靠比对 url+data+时间戳判重，而 startAudit 这种没有请求体的 POST，
// data 是 undefined，两次相同的空体 POST 会被误判成重复提交。
const call = (url, method = 'get', data, repeatSubmit = true) => request({
  url: prefix + url,
  method,
  ...(method === 'get' ? {
    params: data
  } : {
    data
  }),
  headers: {
    showError: false,
    ...(repeatSubmit ? {} : { repeatSubmit: false })
  }
}).then(response => response.data)

export const listDocuments = query => call('/documents', 'get', query)
export const getDocument = id => call(`/documents/${id}`)
export const getDocumentText = id => call(`/documents/${id}/text`)
export const deleteDocument = id => call(`/documents/${id}`, 'delete')
export const getPrompt = id => call(`/documents/${id}/prompt`)
export const saveDocumentPrompt = (id, content) => call(`/documents/${id}/prompt`, 'put', { content }, false)
export const startAudit = id => call(`/documents/${id}/audits`, 'post', undefined, false)
export const getAudit = id => call(`/audits/${id}`)

export function streamUrl(auditId) {
  return process.env.VUE_APP_BASE_API + prefix + `/audits/${auditId}/stream`
}

export const listModelConfigs = () => call('/model-configs')
export const createModelConfig = data => call('/model-configs', 'post', data)
export const updateModelConfig = (id, data) => call(`/model-configs/${id}`, 'put', data)
export const deleteModelConfig = id => call(`/model-configs/${id}`, 'delete')
export const testModelConfig = id => call(`/model-configs/${id}/test`, 'post', undefined, false)

export const getDefaultPrompt = () => call('/settings/default-prompt')
export const saveDefaultPrompt = content => call('/settings/default-prompt', 'put', { content })
export const getPdfVisionModel = () => call('/settings/pdf-vision-model')
export const savePdfVisionModel = modelConfigId => call('/settings/pdf-vision-model', 'put', { modelConfigId })

export function uploadDocument(file, uploader) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('uploader', uploader || '')
  return request({
    url: prefix + '/documents',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
      repeatSubmit: false,
      showError: false
    }
  }).then(response => response.data)
}

export function previewUrl(documentId) {
  return process.env.VUE_APP_BASE_API + prefix + `/documents/${documentId}/preview`
}

export async function downloadDocument(document) {
  const blob = await request({
    url: `${prefix}/documents/${document.id}/download`,
    responseType: 'blob'
  })
  if (blob.type.includes('json')) {
    const error = JSON.parse(await blob.text())
    throw new Error(error.msg || '下载失败')
  }
  saveAs(blob, document.fileName)
}

export function errorMessage(error) {
  return (error.response && error.response.data && error.response.data.msg) || error.message || '请求失败，请重试'
}
