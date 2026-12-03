<template>
<div class="dc-workbench dc-list-page" :class="{ 'dc-embedded': projectId }">
  <el-alert
    v-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="dc-error"
  />
  <section class="dc-panel dc-list-panel">
    <div class="dc-panel-head">
      <h2>{{ projectId ? '项目文档' : '文档审核' }} <span class="dc-count">{{ total }} 份</span></h2>
      <el-button
        type="primary"
        size="small"
        icon="el-icon-upload2"
        @click="uploadVisible = true"
      >上传文档</el-button>
    </div>

    <div class="dc-stats">
      <button
        v-for="tile in statTiles"
        :key="tile.key"
        type="button"
        class="dc-stat"
        :class="{ 'is-on': activeFilter === tile.key }"
        @click="applyFilter(tile)"
      >
        <span class="dc-stat-value">{{ tile.value }}</span>
        <span class="dc-stat-label">{{ tile.label }}</span>
      </button>
    </div>

    <div class="dc-toolbar">
      <el-select v-if="!projectId" v-model="query.projectId" size="small" filterable clearable placeholder="全部维保项目" @change="search">
        <el-option label="未关联项目" value="unassigned" />
        <el-option v-for="project in projects" :key="project.id" :label="project.name" :value="project.id" />
      </el-select>
      <el-input
        v-model="query.keyword"
        size="small"
        clearable
        prefix-icon="el-icon-search"
        placeholder="搜索文件名"
        @keyup.enter.native="search"
        @clear="search"
      />
      <el-button
        size="small"
        type="primary"
        icon="el-icon-search"
        @click="search"
      >查询</el-button>
      <el-button
        size="small"
        icon="el-icon-refresh-left"
        @click="reset"
      >重置</el-button>
      <span class="dc-toolbar-hint">支持 DOCX / PDF / TXT / MD，单个文件不超过 20MB，上传后自动记录当前登录用户为上传人</span>
    </div>

    <div class="dc-list-body">
      <el-table
        v-loading="loading"
        :data="items"
        stripe
        class="dc-table"
      >
        <el-table-column v-if="!projectId" label="维保项目" min-width="150" show-overflow-tooltip>
          <template slot-scope="{ row }">{{ row.projectName || '未关联项目' }}</template>
        </el-table-column>

        <el-table-column
          label="文档"
          min-width="220"
        >
          <template slot-scope="{row}">
            <button
              type="button"
              class="dc-file-link"
              @click="openWorkbench(row)"
            >{{ row.fileName }}</button>
          </template>
        </el-table-column>
        <el-table-column
          label="大小 / 字数"
          width="140"
        >
          <template slot-scope="{row}">
            <span class="dc-meta">{{ formatSize(row.fileSize) }} · {{ row.charCount }} 字</span>
          </template>
        </el-table-column>
        <el-table-column
          label="上传人"
          width="110"
        >
          <template slot-scope="{row}">{{ row.uploader || '—' }}</template>
        </el-table-column>
        <el-table-column
          label="格式"
          width="80"
          align="center"
        >
          <template slot-scope="{row}"><span class="dc-mono">{{ row.extension }}</span></template>
        </el-table-column>
        <el-table-column
          label="状态"
          width="100"
          align="center"
        >
          <template slot-scope="{row}">
            <span
              class="dc-badge"
              :class="statusClass(row.status)"
            >{{ statusText(row.status) }}</span>
          </template>
        </el-table-column>
        <el-table-column
          label="审核结论"
          width="100"
          align="center"
        >
          <template slot-scope="{row}">
            <span
              v-if="row.latestAudit && row.latestAudit.status === 'completed'"
              class="dc-conclusion"
              :class="'is-' + row.latestAudit.conclusion"
            >{{ conclusionText(row.latestAudit.conclusion) }}</span>
            <span
              v-else-if="row.latestAudit && row.latestAudit.status === 'failed'"
              class="dc-conclusion is-fail"
            >审核失败</span>
            <span
              v-else
              class="dc-muted"
            >—</span>
          </template>
        </el-table-column>
        <el-table-column
          label="上传时间"
          width="140"
        >
          <template slot-scope="{row}">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column
          label="操作"
          width="210"
          align="center"
        >
          <template slot-scope="{row}">
            <el-button
              type="text"
              size="mini"
              @click="openWorkbench(row)"
            >审核</el-button>
            <el-button
              type="text"
              size="mini"
              :disabled="!row.latestAudit || row.latestAudit.status !== 'completed' || !row.latestAudit.result"
              @click="downloadReport(row)"
            >下载审核报告</el-button>
            <el-button
              type="text"
              size="mini"
              class="dc-danger"
              @click="remove(row)"
            >删除</el-button>
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="dc-hint dc-table-empty">这里还没有文档。点右上角「上传文档」开始。</div>
        </template>
      </el-table>
    </div>

    <pagination
      v-show="total > 0"
      :total="total"
      :page.sync="query.pageNum"
      :limit.sync="query.pageSize"
      layout="total, sizes, prev, pager, next"
      @pagination="load"
    />
  </section>

  <el-dialog
    title="上传文档"
    :visible.sync="uploadVisible"
    width="520px"
    append-to-body
  >
    <el-select v-if="!projectId" v-model="uploadProjectId" class="dc-upload-project" filterable placeholder="选择所属维保项目">
      <el-option v-for="project in projects" :key="project.id" :label="project.name" :value="project.id" />
    </el-select>
    <el-upload
      ref="upload"
      drag
      :auto-upload="false"
      :limit="1"
      :accept="accept"
      action=""
      :http-request="noop"
      :on-change="handleFileChange"
      :on-remove="handleFileRemove"
    >
      <i class="el-icon-upload" />
      <div class="el-upload__text">把文件拖到这里，或点击选择</div>
      <div slot="tip" class="el-upload__tip">支持 DOCX、PDF、TXT、MD，单个文件不超过 20MB。扫描页在审核时尝试图片识别，无法识别的页需人工复核。</div>
    </el-upload>
    <div slot="footer" class="dialog-footer">
      <el-button @click="uploadVisible = false">取消</el-button>
      <el-button
        type="primary"
        :loading="uploading"
        @click="submitUpload"
      >上传</el-button>
    </div>
  </el-dialog>
</div>
</template>

<script>
import { saveAs } from 'file-saver'
import {
  deleteDocument,
  errorMessage,
  listDocuments,
  listProjects,
  uploadDocument
} from '@/api/document-center'
import { formatConclusion, formatDateTime } from './format'
import { createAuditReport } from './htmlReport'

const STATUS_TEXT = {
  uploaded: '待审核',
  reviewing: '审核中',
  completed: '已完成',
  failed: '审核失败'
}

export default {
  name: 'DocumentCenterReview',
  props: { projectId: { type: Number, default: null } },
  data() {
    return {
      loading: false,
      uploading: false,
      uploadVisible: false,
      error: '',
      items: [],
      total: 0,
      counts: {},
      uploadFile: null,
      uploadProjectId: null,
      projects: [],
      loadVersion: 0,
      accept: '.docx,.pdf,.txt,.md',
      activeFilter: 'all',
      query: { pageNum: 1, pageSize: 20, keyword: '', status: '', conclusion: '', projectId: '' }
    }
  },
  computed: {
    statTiles() {
      return [
        { key: 'all', label: '全部文档', value: this.counts.all || 0 },
        { key: 'uploaded', label: '待审核', value: this.counts.uploaded || 0 },
        { key: 'reviewing', label: '审核中', value: this.counts.reviewing || 0 },
        { key: 'pass', label: '通过', value: this.counts.pass || 0 },
        { key: 'fail', label: '不通过', value: this.counts.fail || 0 },
        { key: 'review', label: '需复核', value: this.counts.review || 0 }
      ]
    }
  },
  created() {
    if (!this.projectId) {
      listProjects().then(projects => { this.projects = projects }).catch(error => {
        this.$modal.msgError(errorMessage(error))
      })
    }
    this.load()
  },
  methods: {
    statusText(status) {
      return STATUS_TEXT[status] || status
    },
    statusClass(status) {
      return 'is-' + status
    },
    conclusionText: formatConclusion,
    formatSize(size) {
      if (!size && size !== 0) {
        return '-'
      }
      if (size < 1024) {
        return size + ' B'
      }
      if (size < 1024 * 1024) {
        return (size / 1024).toFixed(1) + ' KB'
      }
      return (size / 1024 / 1024).toFixed(2) + ' MB'
    },
    formatTime(value) {
      return formatDateTime(value)
    },
    noop() {},
    async load() {
      const version = ++this.loadVersion
      this.loading = true
      this.error = ''
      try {
        const data = await listDocuments({ ...this.query, projectId: this.projectId || this.query.projectId })
        if (version !== this.loadVersion) return
        this.items = data.items
        this.total = data.total
        this.counts = data.counts || {}
      } catch (error) {
        if (version === this.loadVersion) this.error = errorMessage(error)
      } finally {
        if (version === this.loadVersion) this.loading = false
      }
    },
    applyFilter(tile) {
      this.activeFilter = tile.key
      this.query.status = ''
      this.query.conclusion = ''
      if (tile.key === 'uploaded' || tile.key === 'reviewing') {
        this.query.status = tile.key
      } else if (tile.key === 'pass' || tile.key === 'fail' || tile.key === 'review') {
        this.query.conclusion = tile.key
      }
      this.query.pageNum = 1
      this.load()
    },
    search() {
      this.query.pageNum = 1
      this.load()
    },
    reset() {
      this.query.keyword = ''
      this.query.projectId = ''
      this.query.status = ''
      this.query.conclusion = ''
      this.activeFilter = 'all'
      this.query.pageNum = 1
      this.load()
    },
    openWorkbench(row) {
      window.open('/document-center/workbench/' + row.id, '_blank')
    },
    handleFileChange(file) {
      this.uploadFile = file.raw
    },
    handleFileRemove() {
      this.uploadFile = null
    },
    async submitUpload() {
      const projectId = this.projectId || this.uploadProjectId
      if (!projectId) {
        this.$modal.msgWarning('请选择所属维保项目')
        return
      }
      if (!this.uploadFile) {
        this.$modal.msgWarning('请先选择要上传的文档')
        return
      }
      this.uploading = true
      try {
        const document = await uploadDocument(this.uploadFile, this.$store.getters.name, projectId)
        this.$modal.msgSuccess('上传成功')
        this.uploadFile = null
        this.$refs.upload.clearFiles()
        this.uploadVisible = false
        this.query.pageNum = 1
        await this.load()
        this.openWorkbench(document)
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.uploading = false
      }
    },
    downloadReport(row) {
      try {
        const { html, filename } = createAuditReport(row)
        saveAs(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      }
    },
    remove(row) {
      this.$modal.confirm('确认删除文档「' + row.fileName + '」？相关审核记录会一并删除。')
        .then(async () => {
          try {
            await deleteDocument(row.id)
            this.$modal.msgSuccess('删除成功')
            this.load()
          } catch (error) {
            this.$modal.msgError(errorMessage(error))
          }
        })
        .catch(() => {})
    }
  }
}
</script>

<style lang="scss" src="./dc.scss" />
<style lang="scss" scoped>
.dc-error {
  margin-bottom: 12px;
}

.dc-list-page {
  min-height: calc(100vh - 84px);
}

.dc-list-panel {
  width: 100%;
  max-width: 1320px;
  // 固定宽度居中，宽屏下右侧不会留一大片空白，表格列也不会被撑得太散。
  margin: 0 auto;
  min-height: calc(100vh - 124px);
  display: flex;
  flex-direction: column;
}

.dc-count {
  color: var(--dc-muted);
  font-weight: 400;
  font-size: 12px;
  margin-left: 4px;
}

.dc-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 18px;

  .el-input, .el-select {
    width: 200px;
  }
}

.dc-toolbar-hint {
  margin-left: auto;
  color: var(--dc-muted);
  font-size: 12px;
}

.dc-upload-project {
  width: 100%;
  margin-bottom: 16px;
}

.dc-embedded {
  padding: 0;
  min-height: 0;

  .dc-list-panel { min-height: 0; }
}

.dc-list-body {
  flex: 1;
  min-height: 0;
}

.dc-file-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--dc-accent);
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  word-break: break-all;

  &:hover {
    text-decoration: underline;
  }
}

.dc-meta {
  color: var(--dc-ink-soft);
  font-size: 12px;
  white-space: nowrap;
}

.dc-conclusion {
  font-size: 12px;
  font-weight: 600;

  &.is-pass {
    color: var(--dc-pass);
  }

  &.is-fail {
    color: var(--dc-fail);
  }

  &.is-review {
    color: var(--dc-review);
  }
}

.dc-danger {
  color: var(--dc-fail);
}

.dc-table-empty {
  padding: 40px 0;
  text-align: center;
}
</style>
