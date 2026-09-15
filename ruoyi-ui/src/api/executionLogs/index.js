import axios from 'axios'

// Independent Nginx route; deliberately bypass the RuoYi token interceptor.
const client = axios.create({ baseURL: '/execution-log-api/', timeout: 35000 })
client.interceptors.response.use(response => response.data)

export const listExecutionLogs = params => client.get('logs', { params })
export const listLogScenarios = () => client.get('scenarios')
export const getLogReport = id => client.get(`logs/${encodeURIComponent(id)}/html`)
export const getRunReport = runId => client.get('logs/by-run/html', { params: { run_id: runId } })
