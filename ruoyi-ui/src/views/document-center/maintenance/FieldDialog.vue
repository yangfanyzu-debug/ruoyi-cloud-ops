<template>
  <el-dialog :title="title" :visible="true" :close-on-click-modal="false" :show-close="!busy"
    :close-on-press-escape="!busy" top="6vh" custom-class="maintenance-dialog" append-to-body @close="$emit('close')">
    <el-form ref="form" :model="draft" label-position="top" class="maintenance-form"
      :disabled="busy" @submit.native.prevent="submit">
      <template v-for="field in fields">
        <h3 v-if="field.section" :key="field.key + '-section'" class="maintenance-form-section full-width">{{ field.section }}</h3>
        <el-form-item :key="field.key" :label="field.label" :prop="field.key"
          :class="{ 'full-width': field.wide || field.type === 'textarea' }"
          :rules="field.required ? [{ required: true, message: '请填写' + field.label }] : []">
          <el-radio-group v-if="field.type === 'radio'" v-model="draft[field.key]" :aria-label="field.label" class="inspection-radio">
            <el-radio v-for="(label, value) in field.options" :key="value" :label="value" :class="'is-' + value" border>
              {{ label }}
            </el-radio>
          </el-radio-group>
          <el-select v-else-if="field.options" v-model="draft[field.key]" :placeholder="'请选择' + field.label"
            :clearable="field.key === 'serviceFrequency'">
            <el-option v-for="(label, value) in field.options" :key="value" :label="label" :value="value" />
          </el-select>
          <el-date-picker v-else-if="field.type === 'date'" v-model="draft[field.key]" value-format="yyyy-MM-dd"
            type="date" :placeholder="'请选择' + field.label" />
          <el-input v-else v-model.trim="draft[field.key]" :type="field.type || 'text'" :rows="2"
            :maxlength="field.type === 'textarea' ? 4000 : 128" />
        </el-form-item>
      </template>
    </el-form>
    <div slot="footer">
      <el-button size="small" :disabled="busy" @click="$emit('close')">取消</el-button>
      <el-button size="small" type="primary" :loading="busy" @click="submit">保存</el-button>
    </div>
  </el-dialog>
</template>

<script>
export default {
  props: {
    title: { type: String, required: true },
    fields: { type: Array, required: true },
    initial: { type: Object, required: true },
    busy: Boolean
  },
  data() {
    const draft = {}
    this.fields.forEach(({ key }) => { draft[key] = this.initial[key] == null ? '' : this.initial[key] })
    return { draft }
  },
  methods: {
    submit() {
      if (!this.busy) this.$refs.form.validate(valid => {
        if (valid) this.$emit('save', this.draft)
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
</style>
