<template>
  <div v-loading="loading">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <template v-if="record">
      <section class="record-summary">
        <div class="record-summary-head">
          <dl class="record-facts">
            <div><dt>实际到场</dt><dd class="maintenance-date">{{ record.arrivalDate }}</dd></div>
            <div><dt>实际离场</dt><dd class="maintenance-date">{{ record.departureDate || '—' }}</dd></div>
            <div><dt>主服务人员</dt><dd>{{ record.leadPerson }}</dd></div>
          </dl>
          <el-button size="small" icon="el-icon-edit" @click="editingRecord = true">编辑维保记录</el-button>
        </div>
        <p v-if="record.description" class="record-description"><span>服务内容</span>{{ record.description }}</p>
      </section>
      <section class="dc-panel maintenance-table-panel">
        <div class="dc-panel-head">
          <h2>巡检项 <small>{{ record.items.length }} 项</small></h2>
          <el-button type="primary" size="small" icon="el-icon-plus" @click="openItem()">新增巡检项</el-button>
        </div>
        <el-table class="maintenance-table" :data="record.items" row-key="id" empty-text="暂无巡检项">
          <el-table-column label="指标" min-width="175">
            <template slot-scope="{ row }">
              <strong class="inspection-name">{{ row.name }}</strong>
              <div v-if="row.description" class="long-text inspection-description">{{ row.description }}</div>
            </template>
          </el-table-column>
          <el-table-column label="检查结果" width="110">
            <template slot-scope="{ row }">
              <span class="inspection-status" :class="'is-' + row.result">{{ inspectionResults[row.result] }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="135">
            <template slot-scope="{ row }"><div class="long-text">{{ row.remark || '—' }}</div></template>
          </el-table-column>
          <el-table-column label="检查凭证" min-width="200">
            <template slot-scope="{ row }">
              <div v-if="row.attachments.length" class="attachments">
                <button v-for="file in row.attachments" :key="file.id" type="button" class="attachment"
                  :title="(screenshotType(file.fileName) ? '预览 ' : '下载 ') + file.fileName" @click="openAttachment(file)">
                  <i :class="screenshotType(file.fileName) ? 'el-icon-picture-outline' : 'el-icon-download'" aria-hidden="true" />
                  <span>{{ file.fileName }}</span>
                </button>
              </div>
              <el-upload action="" :show-file-list="false" :accept="attachmentTypes"
                :disabled="uploadingId !== null" :http-request="({ file }) => upload(row.id, file)">
                <el-button type="text" size="small" icon="el-icon-upload2" class="upload-attachment" :loading="uploadingId === row.id">上传凭证</el-button>
              </el-upload>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="92">
            <template slot-scope="{ row }"><el-button size="mini" class="maintenance-row-button" @click="openItem(row)">编辑</el-button></template>
          </el-table-column>
        </el-table>
      </section>
    </template>
    <field-dialog v-if="editingRecord" title="编辑维保记录" :fields="recordFields" :initial="record"
      :busy="saving" @close="editingRecord = false" @save="saveRecord" />
    <field-dialog v-if="draft" :title="draft.id ? '编辑巡检项' : '新增巡检项'" :fields="itemFields" :initial="draft"
      :busy="saving" :inspection-create="!draft.id" :attachment-types="attachmentTypes" :save-error="itemSaveError" @close="draft = null" @save="save" />
    <el-dialog v-if="preview" :title="preview.file.fileName" :visible="true" top="5vh"
      width="min(1080px, calc(100vw - 24px))" append-to-body @close="closePreview">
      <div v-loading="preview.loading" class="screenshot-stage">
        <el-alert v-if="preview.error" :title="preview.error" type="error" :closable="false" show-icon />
        <img v-else-if="preview.url" :src="preview.url" :alt="preview.file.fileName"
          class="screenshot-full" @load="preview.loading = false" @error="failPreview">
      </div>
      <div slot="footer">
        <el-button size="small" icon="el-icon-download" @click="download(preview.file)">下载截图</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import {
  downloadInspectionAttachment, errorMessage, getInspectionAttachment, getMaintenanceRecord, saveInspectionItem, updateMaintenanceRecord, uploadInspectionAttachment
} from '@/api/document-center'
import FieldDialog from './FieldDialog'
import { inspectionResults, itemFields, recordFields, screenshotType } from './fields'

export default {
  components: { FieldDialog },
  props: {
    recordId: { type: Number, required: true },
    projectId: { type: Number, required: true }
  },
  data() {
    return {
      record: null, draft: null, itemSaveError: '', editingRecord: false, loading: true, saving: false, uploadingId: null, error: '',
      attachmentTypes: '.pdf,.doc,.docx,.xls,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp',
      inspectionResults, itemFields, recordFields, screenshotType, preview: null
    }
  },
  created() { this.load() },
  beforeDestroy() { this.closePreview() },
  methods: {
    async load() {
      this.error = ''
      try {
        const record = await getMaintenanceRecord(this.recordId)
        if (record.projectId !== this.projectId) throw new Error('该项目下没有这条维保记录')
        this.record = record
      } catch (error) {
        this.error = errorMessage(error)
      } finally {
        this.loading = false
      }
    },
    async saveRecord(data) {
      this.saving = true
      try {
        this.record = await updateMaintenanceRecord(this.projectId, this.recordId, data)
        this.editingRecord = false
        this.$modal.msgSuccess('维保记录已保存')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.saving = false
      }
    },
    openItem(item = { result: 'pending' }) {
      this.itemSaveError = ''
      this.draft = item
    },
    async save(data, attachments) {
      if (this.saving) return
      this.itemSaveError = ''
      this.saving = true
      try {
        const item = await saveInspectionItem(this.recordId, this.draft.id, data, attachments)
        const index = this.record.items.findIndex(row => row.id === item.id)
        if (index === -1) this.record.items.push({ ...item, attachments: item.attachments || [] })
        else this.record.items.splice(index, 1, { ...item, attachments: this.record.items[index].attachments })
        this.draft = null
        this.$modal.msgSuccess('巡检项已保存')
      } catch (error) {
        this.itemSaveError = errorMessage(error)
      } finally {
        this.saving = false
      }
    },
    async upload(id, file) {
      if (this.uploadingId !== null) return
      this.uploadingId = id
      try {
        const attachment = await uploadInspectionAttachment(id, file)
        this.record.items.find(item => item.id === id).attachments.push(attachment)
        this.$modal.msgSuccess('检查凭证已上传')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.uploadingId = null
      }
    },
    async openAttachment(file) {
      const type = screenshotType(file.fileName)
      if (!type) return this.download(file)

      this.closePreview()
      const preview = { file, loading: true, url: '', error: '' }
      this.preview = preview
      try {
        const blob = await getInspectionAttachment(file)
        if (this.preview !== preview) return
        preview.url = URL.createObjectURL(blob.slice(0, blob.size, type))
      } catch (error) {
        if (this.preview !== preview) return
        preview.error = errorMessage(error)
        preview.loading = false
      }
    },
    failPreview() {
      if (!this.preview) return
      this.preview.error = '无法显示这张截图，可下载原文件查看'
      this.preview.loading = false
    },
    closePreview() {
      if (this.preview && this.preview.url) URL.revokeObjectURL(this.preview.url)
      this.preview = null
    },
    async download(file) {
      try {
        await downloadInspectionAttachment(file)
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      }
    }
  }
}
</script>

<style scoped>
.record-summary {
  padding: 16px 18px;
  margin-bottom: 16px;
  background: #f5f8fc;
  border: 1px solid #e1eaf4;
  border-radius: 10px;
}

.record-summary-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.record-facts { display: flex; flex-wrap: wrap; gap: 10px 32px; margin: 0; }
.record-facts dt, .record-description span { color: #53657b; font-size: 12px; }
.record-facts dd { margin: 4px 0 0; color: #172844; font-size: 14px; font-weight: 650; }

.record-description {
  display: flex;
  gap: 12px;
  white-space: pre-wrap;
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid #e1eaf4;
  overflow-wrap: anywhere;
}

.record-description span { flex: none; }
small { color: #53657b; font-weight: 400; margin-left: 8px; }
.long-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.inspection-name { color: #172844; font-size: 14px; }
.inspection-description { color: #53657b; font-size: 12px; margin-top: 4px; }

.inspection-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 999px;
  padding: 2px 9px;
  color: #53647a;
  background: #edf1f6;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.inspection-status::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.inspection-status.is-normal { color: #08734f; background: #eaf7ef; }
.inspection-status.is-abnormal { color: #ae3044; background: #fdeef0; }

.attachments { display: flex; flex-direction: column; align-items: flex-start; gap: 5px; }
.attachment {
  display: inline-flex;
  align-items: flex-start;
  gap: 5px;
  max-width: 100%;
  padding: 3px 8px;
  border: 1px solid #dbe8f6;
  border-radius: 6px;
  background: #f2f7fd;
  color: #165b9f;
  cursor: pointer;
  text-align: left;
  overflow-wrap: anywhere;
}

.attachment span { min-width: 0; }
.attachment i { margin-top: 3px; }
.attachment:hover { background: #e3f0ff; text-decoration: underline; }
.upload-attachment { padding: 5px 0; color: #165b9f; }

.screenshot-stage {
  display: grid;
  place-items: center;
  min-height: 120px;
  border-radius: 8px;
  background: #f1f5fa;
}

.screenshot-full {
  display: block;
  max-width: 100%;
  max-height: 68vh;
  object-fit: contain;
}
</style>
