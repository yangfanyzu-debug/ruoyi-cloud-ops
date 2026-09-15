<template>
  <div class="app-container execution-logs">
    <el-form :inline="true" :model="query" size="small" @submit.native.prevent="search">
      <el-form-item label="场景"><el-select v-model="query.scenario_name" filterable clearable placeholder="全部场景"><el-option v-for="name in scenarios" :key="name" :label="name" :value="name" /></el-select></el-form-item>
      <el-form-item label="系统"><el-input v-model.trim="query.system_id" clearable placeholder="systemId" @keyup.enter.native="search" /></el-form-item>
      <el-form-item label="告警"><el-input v-model.trim="query.alert_key" clearable placeholder="alertKey" @keyup.enter.native="search" /></el-form-item>
      <el-form-item label="告警源"><el-input v-model.trim="query.alert_source" clearable placeholder="alertSource" @keyup.enter.native="search" /></el-form-item>
      <el-form-item label="Run ID"><el-input v-model.trim="query.run_id" clearable placeholder="精确 Run ID" @keyup.enter.native="search" /></el-form-item>
      <el-form-item><el-button type="primary" icon="el-icon-search" @click="search">查询</el-button><el-button icon="el-icon-refresh" @click="reset">重置</el-button></el-form-item>
    </el-form>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <el-table v-loading="loading" :data="rows" stripe border empty-text="暂无执行日志数据">
      <el-table-column prop="id" label="ID" width="85" />
      <el-table-column prop="scenario_name" label="场景" min-width="170" show-overflow-tooltip />
      <el-table-column label="系统" min-width="120" show-overflow-tooltip><template slot-scope="scope">{{ extra(scope.row).system_id || '-' }}</template></el-table-column>
      <el-table-column label="告警" min-width="150" show-overflow-tooltip><template slot-scope="scope">{{ extra(scope.row).alert_key || '-' }}</template></el-table-column>
      <el-table-column label="告警源" min-width="120"><template slot-scope="scope">{{ extra(scope.row).alert_source || '-' }}</template></el-table-column>
      <el-table-column prop="created_at" label="生成时间" width="180" />
      <el-table-column label="Run ID" min-width="180" show-overflow-tooltip><template slot-scope="scope"><el-link v-if="scope.row.run_id" type="primary" @click="openRun(scope.row.run_id)">{{ scope.row.run_id }}</el-link><span v-else>-</span></template></el-table-column>
      <el-table-column prop="log_name" label="日志名称" min-width="150" show-overflow-tooltip />
      <el-table-column label="操作" width="170" fixed="right"><template slot-scope="scope"><el-button type="text" size="small" @click="openReport(scope.row)">查看详情</el-button><el-button v-if="scope.row.run_id" type="text" size="small" @click="copyLink(scope.row.run_id)">复制链接</el-button></template></el-table-column>
    </el-table>
    <pagination v-show="total > 0" :total="total" :page.sync="query.page" :limit.sync="query.page_size" :page-sizes="[20, 50, 100]" @pagination="load" />
    <el-dialog title="执行日志详情" :visible.sync="reportVisible" width="92%" top="4vh" append-to-body @close="closeReport">
      <div v-loading="reportLoading" class="report-body">
        <el-alert v-if="reportError" :title="reportError" type="error" :closable="false" show-icon />
        <iframe v-if="reportHtml" title="执行日志 HTML 报告" :srcdoc="reportHtml" sandbox="allow-scripts allow-popups" referrerpolicy="no-referrer" />
        <div v-else-if="!reportLoading && !reportError" class="empty-report">日志内容为空</div>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { listExecutionLogs, listLogScenarios, getLogReport, getRunReport } from '@/api/executionLogs'

const emptyQuery = () => ({ page: 1, page_size: 20, scenario_name: '', system_id: '', alert_key: '', alert_source: '', run_id: '' })
const message = error => (error.response && error.response.data && typeof error.response.data.detail === 'string' && error.response.data.detail) || error.message || '请求失败，请稍后重试'

export default {
  name: 'ExecutionLogs',
  data() {
    return { query: emptyQuery(), scenarios: [], rows: [], total: 0, loading: false, error: '', listVersion: 0,
      reportVisible: false, reportLoading: false, reportHtml: '', reportError: '', reportVersion: 0 }
  },
  watch: { '$route.query': 'readRoute' },
  created() {
    this.readRoute()
    listLogScenarios().then(data => { this.scenarios = data.items || [] }).catch(error => this.$message.error('场景选项加载失败：' + message(error)))
  },
  beforeDestroy() { this.listVersion++; this.reportVersion++ },
  methods: {
    extra(row) {
      try { const value = typeof row.extra_data === 'string' ? JSON.parse(row.extra_data) : row.extra_data; return value && typeof value === 'object' ? value : {} } catch (_) { return {} }
    },
    readRoute() {
      this.query = { ...emptyQuery(), run_id: typeof this.$route.query.run_id === 'string' ? this.$route.query.run_id : '' }
      this.load()
      if (this.query.run_id && this.$route.query.view === '1') this.openRun(this.query.run_id)
    },
    search() { this.query.page = 1; this.load() },
    reset() { this.query = emptyQuery(); this.load() },
    async load() {
      const version = ++this.listVersion
      this.loading = true; this.error = ''
      try {
        const data = await listExecutionLogs({ ...this.query })
        if (version !== this.listVersion) return
        this.rows = data.items || []; this.total = data.total || 0
      } catch (error) {
        if (version === this.listVersion) { this.error = message(error); this.rows = []; this.total = 0 }
      } finally { if (version === this.listVersion) this.loading = false }
    },
    openReport(row) { this.showReport(() => getLogReport(row.id)) },
    openRun(runId) { this.showReport(() => getRunReport(runId)) },
    async showReport(fetchReport) {
      const version = ++this.reportVersion
      this.reportVisible = true; this.reportLoading = true; this.reportHtml = ''; this.reportError = ''
      try {
        const data = await fetchReport()
        if (version === this.reportVersion) this.reportHtml = data.html || ''
      } catch (error) { if (version === this.reportVersion) this.reportError = message(error) }
      finally { if (version === this.reportVersion) this.reportLoading = false }
    },
    closeReport() { this.reportVersion++; this.reportHtml = ''; this.reportLoading = false },
    copyLink(runId) {
      const target = this.$router.resolve({ path: this.$route.path, query: { run_id: runId, view: '1' } })
      const input = document.createElement('textarea')
      input.value = new URL(target.href, window.location.href).href
      input.style.position = 'fixed'; input.style.left = '-9999px'; document.body.appendChild(input); input.select()
      try { if (!document.execCommand('copy')) throw new Error('复制失败'); this.$message.success('链接已复制') }
      catch (_) { this.$message.error('复制失败，请重试') }
      finally { input.remove() }
    }
  }
}
</script>

<style scoped>
.execution-logs .el-alert { margin-bottom: 16px; }
.report-body { height: 76vh; }
.report-body iframe { width: 100%; height: 100%; border: 0; }
.empty-report { padding: 40px; text-align: center; color: #909399; }
</style>
