<template>
  <div v-loading="loading">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <template v-if="record">
      <section class="record-summary">
        <span>实际到场 <strong>{{ record.arrivalDate }}</strong></span>
        <span>实际离场 <strong>{{ record.departureDate || '—' }}</strong></span>
        <span>主服务人员 <strong>{{ record.leadPerson }}</strong></span>
        <el-button type="text" size="small" icon="el-icon-edit" @click="editingRecord = true">编辑维保记录</el-button>
        <p v-if="record.description">{{ record.description }}</p>
      </section>
      <section class="dc-panel">
        <div class="dc-panel-head">
          <h2>巡检项 <small>{{ record.items.length }} 项</small></h2>
          <el-button type="primary" size="small" icon="el-icon-plus" @click="draft = { result: 'pending' }">新增巡检项</el-button>
        </div>
        <el-table :data="record.items" row-key="id" empty-text="暂无巡检项">
          <el-table-column label="指标" min-width="175">
            <template slot-scope="{ row }">
              <strong>{{ row.name }}</strong>
              <div v-if="row.description" class="long-text">{{ row.description }}</div>
            </template>
          </el-table-column>
          <el-table-column label="检查结果" width="110">
            <template slot-scope="{ row }">
              <el-tag size="small" :type="resultTypes[row.result]">{{ inspectionResults[row.result] }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="135">
            <template slot-scope="{ row }"><div class="long-text">{{ row.remark || '—' }}</div></template>
          </el-table-column>
          <el-table-column label="检查凭证" min-width="200">
            <template slot-scope="{ row }">
              <div v-for="file in row.attachments" :key="file.id">
                <el-button type="text" size="small" class="attachment" @click="download(file)">
                  <i class="el-icon-paperclip" /> {{ file.fileName }}
                </el-button>
              </div>
              <el-upload action="" :show-file-list="false" :accept="attachmentTypes"
                :disabled="uploadingId !== null" :http-request="({ file }) => upload(row.id, file)">
                <el-button type="text" size="small" icon="el-icon-upload2" :loading="uploadingId === row.id">上传凭证</el-button>
              </el-upload>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="78">
            <template slot-scope="{ row }"><el-button type="text" size="small" @click="draft = row">编辑</el-button></template>
          </el-table-column>
        </el-table>
      </section>
    </template>
    <field-dialog v-if="editingRecord" title="编辑维保记录" :fields="recordFields" :initial="record"
      :busy="saving" @close="editingRecord = false" @save="saveRecord" />
    <field-dialog v-if="draft" :title="draft.id ? '编辑巡检项' : '新增巡检项'" :fields="itemFields" :initial="draft"
      :busy="saving" @close="draft = null" @save="save" />
  </div>
</template>

<script>
import {
  downloadInspectionAttachment, errorMessage, getMaintenanceRecord, saveInspectionItem, updateMaintenanceRecord, uploadInspectionAttachment
} from '@/api/document-center'
import FieldDialog from './FieldDialog'
import { inspectionResults, itemFields, recordFields, resultTypes } from './fields'

export default {
  components: { FieldDialog },
  props: {
    recordId: { type: Number, required: true },
    projectId: { type: Number, required: true }
  },
  data() {
    return {
      record: null, draft: null, editingRecord: false, loading: true, saving: false, uploadingId: null, error: '',
      attachmentTypes: '.pdf,.doc,.docx,.xls,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp',
      inspectionResults, itemFields, recordFields, resultTypes
    }
  },
  created() { this.load() },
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
    async save(data) {
      this.saving = true
      try {
        const item = await saveInspectionItem(this.recordId, this.draft.id, data)
        const index = this.record.items.findIndex(row => row.id === item.id)
        if (index === -1) this.record.items.push({ ...item, attachments: [] })
        else this.record.items.splice(index, 1, { ...item, attachments: this.record.items[index].attachments })
        this.draft = null
        this.$modal.msgSuccess('巡检项已保存')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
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
.record-summary { background: #f6f8fb; border: 1px solid #e3e9f0; border-radius: 6px; padding: 14px 18px; margin-bottom: 16px; }
.record-summary span { display: inline-block; margin: 3px 28px 3px 0; color: #52637a; }
.record-summary strong { margin-left: 6px; color: #26354b; }
.record-summary p { white-space: pre-wrap; margin: 10px 0 0; overflow-wrap: anywhere; }
small { color: #52637a; font-weight: 400; margin-left: 8px; }
.long-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.attachment { white-space: normal; text-align: left; overflow-wrap: anywhere; }
</style>
