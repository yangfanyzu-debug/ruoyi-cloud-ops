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

export const listProjects = query => call('/maintenance-projects', 'get', query)
export const getProject = id => call(`/maintenance-projects/${id}`)
export const saveProject = (id, data) => id
  ? call(`/maintenance-projects/${id}`, 'put', data)
  : call('/maintenance-projects', 'post', data, false)
export const updateProjectStatus = (id, status) => call(`/maintenance-projects/${id}/status`, 'patch', { status })
export const listMaintenanceRecords = projectId => call(`/maintenance-projects/${projectId}/records`)
export const createMaintenanceRecord = (projectId, data) => call(`/maintenance-projects/${projectId}/records`, 'post', data, false)
export const updateMaintenanceRecord = (projectId, id, data) => call(
  `/maintenance-projects/${projectId}/records/${id}`, 'put', data
)
export const getMaintenanceRecord = id => call(`/maintenance-records/${id}`)
export const saveInspectionItem = (recordId, itemId, data, files = []) => {
  const path = `/maintenance-records/${recordId}/items`
  if (itemId) return call(`${path}/${itemId}`, 'put', data)
  if (!files.length) return call(path, 'post', data, false)
  const formData = new FormData()
  Object.entries(data).forEach(([key, value]) => formData.append(key, value))
  files.forEach(file => formData.append('files', file))
  return uploadForm(path, formData, 60000)
}
export const uploadInspectionAttachment = (itemId, file) => uploadFile(`/inspection-items/${itemId}/attachments`, file)

export function uploadDocument(file, uploader, projectId) {
  return uploadFile('/documents', file, { uploader: uploader || '', projectId })
}

function uploadFile(path, file, fields = {}) {
  const formData = new FormData()
  formData.append('file', file)
  Object.keys(fields).forEach(key => {
    if (fields[key] != null && fields[key] !== '') formData.append(key, fields[key])
  })
  return uploadForm(path, formData)
}

function uploadForm(path, formData, timeout) {
  return request({
    url: prefix + path,
    method: 'post',
    data: formData,
    ...(timeout ? { timeout } : {}),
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

export const downloadDocument = document => downloadFile(`/documents/${document.id}/download`, document.fileName)
export const downloadInspectionAttachment = async attachment => {
  saveAs(await getInspectionAttachment(attachment), attachment.fileName)
}

export const getInspectionAttachment = attachment => readFile(
  `/inspection-attachments/${attachment.id}/download`
)

async function downloadFile(path, fileName) {
  saveAs(await readFile(path), fileName)
}

async function readFile(path) {
  try {
    const blob = await request({ url: prefix + path, responseType: 'blob' })
    return await fileResponse(blob)
  } catch (error) {
    const response = error.response && error.response.data
    if (response instanceof Blob) await fileResponse(response)
    throw error
  }
}

async function fileResponse(blob) {
  if (blob.type.includes('json')) {
    const error = JSON.parse(await blob.text())
    throw new Error(error.msg || '读取文件失败')
  }
  return blob
}

export function errorMessage(error) {
  return (error.response && error.response.data && error.response.data.msg) || error.message || '请求失败，请重试'
}
