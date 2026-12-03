<template>
  <main v-loading="loading" class="dc-workbench">
    <div class="maintenance-page">
      <nav v-if="projectId" class="maintenance-path" aria-label="当前位置">
        <el-button type="text" @click="navigate()">维保项目</el-button>
        <i class="el-icon-arrow-right" />
        <el-button v-if="recordId && project" type="text" @click="navigate(project.id, 'records')">{{ project.name }}</el-button>
        <span v-else>{{ project ? project.name : '项目详情' }}</span>
        <template v-if="recordId"><i class="el-icon-arrow-right" /><span>定期巡检</span></template>
      </nav>
      <header class="maintenance-heading">
        <div>
          <h1>{{ pageTitle }}</h1>
          <div v-if="project && !recordId" class="project-caption">
            <el-tag size="small" :type="project.status === 'active' ? 'success' : 'info'">{{ projectStatuses[project.status] }}</el-tag>
            <span v-if="project.contractNumber">合同 {{ project.contractNumber }}</span>
            <span v-if="project.serviceSystem">{{ project.serviceSystem }}</span>
          </div>
        </div>
        <el-button v-if="!projectId" type="primary" size="small" icon="el-icon-plus"
          @click="openProjectForm()">新增项目</el-button>
        <el-button v-else-if="project && !recordId" size="small" icon="el-icon-edit"
          @click="openProjectForm(project)">编辑项目</el-button>
      </header>

      <el-alert v-if="error" class="maintenance-error" :title="error" type="error" :closable="false" show-icon />

      <section v-if="!projectId" class="dc-panel maintenance-table-panel">
        <el-form class="maintenance-search" size="small" @submit.native.prevent="filterProjects">
          <el-input v-model="filters.keyword" clearable prefix-icon="el-icon-search" aria-label="搜索项目"
            placeholder="搜索项目名称或合同编号" @clear="filterProjects" />
          <el-select v-model="filters.status" clearable placeholder="全部状态" @change="filterProjects">
            <el-option v-for="(label, value) in projectStatuses" :key="value" :label="label" :value="value" />
          </el-select>
          <el-button type="primary" size="small" native-type="submit">查询</el-button>
        </el-form>
        <el-table class="maintenance-table" :data="projects" row-key="id" empty-text="暂无维保项目">
          <el-table-column label="项目名称" min-width="220">
            <template slot-scope="{ row }">
              <el-button type="text" class="maintenance-link" @click="navigate(row.id)">{{ row.name }}</el-button>
            </template>
          </el-table-column>
          <el-table-column label="合同编号" min-width="130" prop="contractNumber" show-overflow-tooltip />
          <el-table-column label="甲方单位" min-width="130" prop="clientName" show-overflow-tooltip />
          <el-table-column label="服务系统" min-width="120" prop="serviceSystem" show-overflow-tooltip />
          <el-table-column label="服务频次" width="98">
            <template slot-scope="{ row }">{{ frequencies[row.serviceFrequency] || '—' }}</template>
          </el-table-column>
          <el-table-column label="项目负责人" min-width="110" prop="manager" show-overflow-tooltip />
          <el-table-column label="合同期限" min-width="125" class-name="maintenance-date">
            <template slot-scope="{ row }">
              <div v-if="row.contractStart">{{ row.contractStart }}</div>
              <div v-if="row.contractEnd" class="contract-end">至 {{ row.contractEnd }}</div>
              <span v-if="!row.contractStart && !row.contractEnd">—</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="112">
            <template slot-scope="{ row }">
              <div class="project-status">
                <el-switch :value="row.status" active-value="active" inactive-value="stopped" :width="32"
                  :disabled="Boolean(statusSaving[row.id])"
                  :aria-label="row.name + ' 项目启用状态'" @change="changeStatus(row, $event)" />
                <span>{{ projectStatuses[row.status] }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="104">
            <template slot-scope="{ row }"><el-button size="mini" class="maintenance-row-button" @click="navigate(row.id)">查看<i class="el-icon-arrow-right el-icon--right" /></el-button></template>
          </el-table-column>
        </el-table>
      </section>

      <inspection-record v-else-if="project && recordId" :key="recordId" :project-id="project.id" :record-id="recordId" />
      <template v-else-if="project">
        <el-tabs :value="tab" @input="navigate(project.id, $event)">
          <el-tab-pane label="基本信息" name="overview" />
          <el-tab-pane label="项目文档" name="documents" />
          <el-tab-pane label="维保记录" name="records" />
        </el-tabs>

        <section v-if="tab === 'overview'" class="dc-panel">
          <dl class="maintenance-details">
            <div v-for="field in projectFields" :key="field.key" :class="{ 'full-width': field.type === 'textarea' }">
              <dt>{{ field.label }}</dt>
              <dd>{{ field.options ? (field.options[project[field.key]] || '—') : (project[field.key] || '—') }}</dd>
            </div>
          </dl>
        </section>
        <document-review v-else-if="tab === 'documents'" :key="project.id" :project-id="project.id" />
        <section v-else class="dc-panel maintenance-table-panel">
          <div class="dc-panel-head">
            <h2>维保记录</h2>
            <el-button type="primary" size="small" icon="el-icon-plus" @click="form = 'record'; initial = { serviceType: 'inspection' }">新建维保记录</el-button>
          </div>
          <el-table class="maintenance-table" :data="records" row-key="id" empty-text="暂无维保记录">
            <el-table-column label="服务类型" min-width="120">
              <template slot-scope="{ row }"><el-button type="text" class="maintenance-link" @click="navigate(project.id, 'records', row.id)">定期巡检</el-button></template>
            </el-table-column>
            <el-table-column label="实际到场日期" min-width="122" prop="arrivalDate" class-name="maintenance-date" />
            <el-table-column label="实际离场日期" min-width="122" class-name="maintenance-date">
              <template slot-scope="{ row }">{{ row.departureDate || '—' }}</template>
            </el-table-column>
            <el-table-column label="主服务人员" min-width="120" prop="leadPerson" />
            <el-table-column label="服务内容" min-width="160" prop="description" show-overflow-tooltip />
            <el-table-column label="操作" width="104">
              <template slot-scope="{ row }"><el-button size="mini" class="maintenance-row-button" @click="navigate(project.id, 'records', row.id)">进入<i class="el-icon-arrow-right el-icon--right" /></el-button></template>
            </el-table-column>
          </el-table>
        </section>
      </template>
    </div>
    <field-dialog v-if="form" :title="formTitle" :fields="form === 'record' ? recordFields : projectFields"
      :initial="initial" :busy="saving" @close="form = ''" @save="save" />
  </main>
</template>

<script>
import {
  createMaintenanceRecord, errorMessage, getProject, listMaintenanceRecords, listProjects, saveProject, updateProjectStatus
} from '@/api/document-center'
import DocumentReview from '../review'
import FieldDialog from './FieldDialog'
import InspectionRecord from './InspectionRecord'
import { frequencies, projectFields, projectStatuses, recordFields } from './fields'

export default {
  name: 'DocumentCenterMaintenance',
  components: { DocumentReview, FieldDialog, InspectionRecord },
  data() {
    return {
      filters: { keyword: '', status: '' }, projects: [], project: null, records: [], form: '', initial: {},
      statusSaving: {}, saving: false, loading: false, loadVersion: 0, error: '', frequencies, projectFields, recordFields, projectStatuses
    }
  },
  computed: {
    projectId() { return Number(this.$route.query.project) || null },
    recordId() { return Number(this.$route.query.record) || null },
    tab() {
      const value = this.$route.query.tab
      return ['documents', 'records'].includes(value) ? value : 'overview'
    },
    pageTitle() {
      if (this.recordId && this.projectId) return '定期巡检'
      return this.project ? this.project.name : '维保项目'
    },
    formTitle() {
      if (this.form === 'record') return '新建维保记录'
      return this.initial.id ? '编辑项目' : '新增项目'
    }
  },
  watch: {
    '$route.query': {
      immediate: true,
      handler() {
        this.form = ''
        this.load()
      }
    }
  },
  methods: {
    navigate(project, tab, record) {
      const query = {}
      if (project) query.project = String(project)
      if (tab && tab !== 'overview') query.tab = tab
      if (record) query.record = String(record)
      const next = { path: this.$route.path, query }
      if (this.$router.resolve(next).route.fullPath !== this.$route.fullPath) this.$router.push(next)
    },
    filterProjects() { this.load() },
    async changeStatus(project, status) {
      if (this.statusSaving[project.id]) return
      this.$set(this.statusSaving, project.id, true)
      try {
        const updated = await updateProjectStatus(project.id, status)
        const row = this.projects.find(item => item.id === updated.id)
        if (row) row.status = updated.status
        if (this.project && this.project.id === updated.id) this.project.status = updated.status
        this.$modal.msgSuccess('项目已' + this.projectStatuses[updated.status])
        if (!this.projectId && (this.filters.status || this.loading)) await this.load()
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.$delete(this.statusSaving, project.id)
      }
    },
    async load() {
      const version = ++this.loadVersion
      const projectId = this.projectId
      this.loading = true
      this.error = ''
      if (!this.project || this.project.id !== projectId) {
        this.project = null
        this.records = []
      }
      try {
        if (!projectId) {
          const projects = await listProjects(this.filters)
          if (version === this.loadVersion) this.projects = projects
          return
        }
        const project = this.project || await getProject(projectId)
        if (version !== this.loadVersion) return
        this.project = project
        if (this.tab === 'records' && !this.recordId) {
          const records = await listMaintenanceRecords(projectId)
          if (version === this.loadVersion) this.records = records
        }
      } catch (error) {
        if (version === this.loadVersion) this.error = errorMessage(error)
      } finally {
        if (version === this.loadVersion) this.loading = false
      }
    },
    openProjectForm(project) {
      this.initial = project || { status: 'active' }
      this.form = 'project'
    },
    async save(data) {
      this.saving = true
      try {
        if (this.form === 'record') {
          const record = await createMaintenanceRecord(this.project.id, data)
          this.form = ''
          this.navigate(record.projectId, 'records', record.id)
        } else {
          const project = await saveProject(this.initial.id, data)
          this.form = ''
          this.project = project
          if (!this.projectId) this.navigate(project.id)
        }
        this.$modal.msgSuccess('已保存')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style lang="scss" src="../dc.scss" />
<style lang="scss" src="./table.scss" />
<style scoped>
.maintenance-page { max-width: 1320px; margin: 0 auto; min-height: calc(100vh - 124px); }
.maintenance-path { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: #52637a; }
.maintenance-heading { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin: 4px 0 20px; }
.maintenance-heading h1 { margin: 0; font-size: 26px; font-weight: 650; color: #172844; overflow-wrap: anywhere; }
.project-caption { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin-top: 9px; color: #52637a; }
.maintenance-error { margin-bottom: 12px; }
.project-status { display: flex; align-items: center; gap: 7px; white-space: nowrap; }
.project-status .el-switch { flex: none; }
.contract-end { color: #53657b; }
.maintenance-search { display: flex; flex-wrap: wrap; gap: 10px; padding: 16px; border-bottom: 1px solid #e7edf4; }
.maintenance-search .el-input { width: 260px; }
.maintenance-search .el-select { width: 138px; }
.maintenance-details { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0 20px; margin: 0; padding: 6px 20px 14px; }
.maintenance-details > div { min-width: 0; padding: 14px 0; border-bottom: 1px solid #e9edf3; }
.maintenance-details .full-width { grid-column: 1 / -1; border-bottom: 0; }
.maintenance-details dt { color: #52637a; font-size: 13px; margin-bottom: 6px; }
.maintenance-details dd { margin: 0; color: #26354b; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
