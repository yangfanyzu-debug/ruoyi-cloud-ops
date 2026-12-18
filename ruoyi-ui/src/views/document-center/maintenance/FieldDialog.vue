<template>
  <el-dialog :title="title" :visible="true" :close-on-click-modal="false" :show-close="!busy"
    :close-on-press-escape="!busy" top="6vh" :custom-class="inspectionCreate ? 'maintenance-dialog inspection-create-dialog' : 'maintenance-dialog'"
    append-to-body @close="$emit('close')">
    <el-form ref="form" :model="draft" label-position="top" class="maintenance-form"
      :disabled="busy" @submit.native.prevent="submit">
      <template v-for="field in fields">
        <h3 v-if="field.section" :key="field.key + '-section'" class="maintenance-form-section full-width">{{ field.section }}</h3>
        <el-form-item :key="field.key" :label="field.label" :prop="field.key"
          :class="{ 'full-width': field.wide || field.type === 'textarea' }"
          :rules="rulesFor(field)">
          <template v-if="inspectionCreate && field.type === 'textarea'" slot="label">
            {{ field.label }} <span class="inspection-optional">选填</span>
          </template>
          <div v-if="field.type === 'fixed'" class="maintenance-fixed-field">
            <i class="el-icon-date" aria-hidden="true" />{{ field.options[draft[field.key]] }}
          </div>
          <el-radio-group v-else-if="field.type === 'radio'" v-model="draft[field.key]" :aria-label="field.label"
            :class="field.key === 'status' ? 'project-status-radio' : 'inspection-radio'">
            <el-radio v-for="(label, value) in field.options" :key="value" :label="value" :class="'is-' + value" border>
              <i v-if="inspectionCreate" :class="value === 'normal' ? 'el-icon-circle-check' : 'el-icon-warning-outline'" aria-hidden="true" />
              {{ label }}
            </el-radio>
          </el-radio-group>
          <el-select v-else-if="field.options" v-model="draft[field.key]" :placeholder="'请选择' + field.label"
            :clearable="field.key === 'serviceFrequency'">
            <el-option v-for="(label, value) in field.options" :key="value" :label="label" :value="value" />
          </el-select>
          <el-date-picker v-else-if="field.type === 'date'" v-model="draft[field.key]" value-format="yyyy-MM-dd"
            type="date" :placeholder="field.placeholder || '请选择' + field.label" />
          <el-input v-else :ref="field.key" v-model.trim="draft[field.key]" :type="field.type || 'text'" :rows="2"
            :placeholder="field.placeholder"
            :maxlength="field.type === 'textarea' ? 4000 : 128" />
          <div v-if="inspectionCreate && field.type === 'radio'" class="inspection-result-hint">未选择时保存为待检查</div>
        </el-form-item>
      </template>
      <el-form-item v-if="inspectionCreate" class="full-width">
        <template slot="label">检查凭证 <span class="inspection-optional">选填</span></template>
        <div class="inspection-evidence">
          <input ref="attachmentInput" type="file" :accept="attachmentTypes" multiple hidden @change="addAttachments">
          <el-button size="small" icon="el-icon-paperclip" @click="$refs.attachmentInput.click()">选择文档和截图</el-button>
          <p class="inspection-result-hint">可选多个文件，保存时一起上传</p>
          <ul v-if="attachments.length" class="inspection-evidence-list">
            <li v-for="(attachment, index) in attachments" :key="attachment.id">
              <img v-if="attachment.thumbnail && !attachment.failed" :src="attachment.thumbnail"
                :alt="attachment.file.name + ' 缩略图'" class="inspection-thumbnail" @error="attachment.failed = true">
              <i v-else class="el-icon-document inspection-file-icon" aria-hidden="true" />
              <span :title="attachment.file.name">{{ attachment.file.name }}</span>
              <el-button type="text" size="mini" :aria-label="'移除 ' + attachment.file.name" @click="removeAttachment(index)">移除</el-button>
            </li>
          </ul>
        </div>
      </el-form-item>
    </el-form>
    <el-alert v-if="saveError" :title="saveError" type="error" :closable="false" show-icon />
    <div slot="footer">
      <el-button size="small" :disabled="busy" @click="$emit('close')">取消</el-button>
      <el-button size="small" type="primary" :loading="busy" @click="submit">{{ inspectionCreate ? '保存巡检项' : '保存' }}</el-button>
    </div>
  </el-dialog>
</template>

<script>
import { screenshotType } from './fields'

export default {
  props: {
    title: { type: String, required: true },
    fields: { type: Array, required: true },
    initial: { type: Object, required: true },
    busy: Boolean,
    inspectionCreate: Boolean,
    attachmentTypes: { type: String, default: '' },
    saveError: { type: String, default: '' }
  },
  data() {
    const draft = {}
    this.fields.forEach(({ key }) => { draft[key] = this.initial[key] == null ? '' : this.initial[key] })
    return { draft, attachments: [], nextAttachmentId: 0 }
  },
  mounted() {
    if (this.inspectionCreate) this.$nextTick(() => this.$refs.name[0].focus())
  },
  beforeDestroy() {
    this.attachments.forEach(({ thumbnail }) => {
      if (thumbnail) URL.revokeObjectURL(thumbnail)
    })
  },
  methods: {
    rulesFor(field) {
      const rules = []
      if (field.required) rules.push({ required: true, message: '请填写' + field.label })
      if (field.after) {
        rules.push({
          validator: (rule, value, done) => {
            const start = this.draft[field.after]
            if (value && start && value < start) return done(new Error(field.afterMessage))
            done()
          },
          trigger: 'change'
        })
      }
      return rules
    },
    addAttachments(event) {
      for (const file of event.target.files) {
        const type = screenshotType(file.name)
        const thumbnail = type ? URL.createObjectURL(file.slice(0, file.size, type)) : ''
        this.attachments.push({ id: this.nextAttachmentId++, file, thumbnail, failed: false })
      }
      event.target.value = ''
    },
    removeAttachment(index) {
      const [{ thumbnail }] = this.attachments.splice(index, 1)
      if (thumbnail) URL.revokeObjectURL(thumbnail)
    },
    submit() {
      if (!this.busy) this.$refs.form.validate(valid => {
        if (valid) this.$emit('save', this.draft, this.attachments.map(({ file }) => file))
      })
    }
  }
}
</script>

<style lang="scss">
.maintenance-dialog {
  display: flex;
  flex-direction: column;
  width: min(700px, calc(100vw - 32px));
  max-height: 88vh;
  border-radius: 12px;
  overflow: hidden;

  .el-dialog__header {
    padding: 18px 24px;
    border-bottom: 1px solid #e4eaf2;
  }

  .el-dialog__title {
    color: #172844;
    font-size: 18px;
    font-weight: 650;
  }

  .el-dialog__body {
    min-height: 0;
    padding: 18px 24px 8px;
    overflow-y: auto;
  }

  .el-dialog__footer {
    padding: 12px 24px;
    border-top: 1px solid #e4eaf2;
    background: #f8fafc;
  }

  .maintenance-form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 20px;

    .full-width { grid-column: 1 / -1; }
    .el-form-item { min-width: 0; margin-bottom: 18px; }
    .el-form-item__label { color: #32455e; font-weight: 600; line-height: 20px; padding-bottom: 6px; }
    .el-select, .el-date-editor { width: 100%; }
    .el-input__inner, .el-textarea__inner { border-radius: 7px; }
  }

  .maintenance-form-section {
    color: #40546e;
    font-size: 13px;
    font-weight: 650;
    margin: 0 0 14px;
    padding: 7px 10px;
    border-left: 3px solid #86b7ea;
    border-radius: 4px;
    background: #f1f6fc;
  }

  .maintenance-fixed-field {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border: 1px solid #e1eaf4;
    border-radius: 7px;
    color: #32455e;
    background: #f5f8fc;
  }

  .project-status-radio {
    display: flex;
    gap: 8px;
    width: 100%;
    .el-radio.is-bordered {
      display: flex;
      align-items: center;
      flex: 1;
      height: 40px;
      margin: 0;
      padding: 0 10px;
      border-radius: 7px;
    }
    .is-active.is-checked { border-color: #08734f; background: #edf8f1; }
    .is-active .el-radio__input.is-checked .el-radio__inner { border-color: #08734f; background: #08734f; }
    .is-active .el-radio__input.is-checked + .el-radio__label { color: #08734f; }
    .is-stopped.is-checked { border-color: #64758a; background: #f0f3f7; }
    .is-stopped .el-radio__input.is-checked .el-radio__inner { border-color: #64758a; background: #64758a; }
    .is-stopped .el-radio__input.is-checked + .el-radio__label { color: #47586e; }
  }

  .inspection-radio {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;

    .el-radio.is-bordered {
      display: flex;
      align-items: center;
      min-width: 98px;
      margin: 0;
      padding: 0 14px;
      height: 38px;
      border-radius: 7px;
    }

    .el-radio.is-normal { --radio-ink: #05734e; --radio-bg: #edf8f1; }
    .el-radio.is-abnormal { --radio-ink: #b72f43; --radio-bg: #fff2f3; }
    .el-radio.is-checked { border-color: var(--radio-ink); background: var(--radio-bg); }
    .el-radio__input.is-checked .el-radio__inner { border-color: var(--radio-ink); background: var(--radio-ink); }
    .el-radio__input.is-checked + .el-radio__label { color: var(--radio-ink); font-weight: 650; }
  }

  @media (max-width: 540px) {
    .el-dialog__header, .el-dialog__footer { padding-inline: 16px; }
    .el-dialog__body { padding-inline: 16px; }
    .maintenance-form { grid-template-columns: 1fr; }
  }
}

.inspection-create-dialog {
  width: min(560px, calc(100vw - 32px));

  .el-dialog__header { padding-block: 17px; }
  .el-dialog__body { padding-top: 16px; }
  .el-dialog__footer { background: #fff; }
  .maintenance-form { grid-template-columns: 1fr; }
  .maintenance-form .el-form-item { margin-bottom: 16px; }
  .el-form-item__label { font-size: 13px; }
  .el-input__inner:focus, .el-textarea__inner:focus { box-shadow: 0 0 0 3px #e7f2ff; }

  .inspection-optional { margin-left: 5px; color: #627388; font-size: 12px; font-weight: 400; }

  .inspection-radio {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;

    .el-radio.is-bordered { min-width: 0; height: 46px; border-color: #d5e0ec; background: #f7f9fc; }
    .el-radio.is-bordered:hover, .el-radio.is-focus { border-color: #76a8da; }
    .el-radio.is-bordered.is-checked { border-color: var(--radio-ink); background: var(--radio-bg); }
    .el-radio:focus-visible { outline: 2px solid #286ab0; outline-offset: 2px; }
    .el-radio__label { display: flex; align-items: center; gap: 5px; }
    .el-radio__label i { font-size: 16px; color: var(--radio-ink); }
  }

  .inspection-result-hint { color: #627388; font-size: 12px; line-height: 17px; margin: 5px 0 0; }

  .inspection-evidence {
    padding: 10px 12px;
    border: 1px dashed #bccde0;
    border-radius: 8px;
    background: #f7f9fc;
  }

  .inspection-evidence-list {
    list-style: none;
    padding: 0;
    margin: 8px 0 0;

    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 5px 0;
      border-top: 1px solid #e4eaf2;
      line-height: 1.4;
    }

    span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  }

  .inspection-thumbnail, .inspection-file-icon {
    width: 56px;
    height: 42px;
    flex: none;
    border: 1px solid #dbe5f0;
    border-radius: 5px;
    background: #fff;
  }

  .inspection-thumbnail { display: block; object-fit: contain; }
  .inspection-file-icon { display: grid; place-items: center; color: #627388; font-size: 17px; }
}
</style>
