<template>
  <el-dialog :title="title" :visible="true" :close-on-click-modal="false" :show-close="!busy"
    :close-on-press-escape="!busy" width="min(680px, 94vw)" append-to-body @close="$emit('close')">
    <el-form ref="form" :model="draft" label-position="top" size="small" class="maintenance-form"
      :disabled="busy" @submit.native.prevent="submit">
      <el-form-item v-for="field in fields" :key="field.key" :label="field.label" :prop="field.key"
        :class="{ 'full-width': field.type === 'textarea' }"
        :rules="field.required ? [{ required: true, message: '请填写' + field.label }] : []">
        <el-select v-if="field.options" v-model="draft[field.key]" :placeholder="'请选择' + field.label"
          :clearable="field.key === 'serviceFrequency'">
          <el-option v-for="(label, value) in field.options" :key="value" :label="label" :value="value" />
        </el-select>
        <el-date-picker v-else-if="field.type === 'date'" v-model="draft[field.key]" value-format="yyyy-MM-dd"
          type="date" :placeholder="'请选择' + field.label" />
        <el-input v-else v-model.trim="draft[field.key]" :type="field.type || 'text'" :rows="3"
          :maxlength="field.type === 'textarea' ? 4000 : 128" />
      </el-form-item>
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

<style scoped>
.maintenance-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 18px; }
.full-width { grid-column: 1 / -1; }
.maintenance-form .el-select, .maintenance-form .el-date-editor { width: 100%; }
@media (max-width: 540px) {
  .maintenance-form { grid-template-columns: 1fr; }
}
</style>
