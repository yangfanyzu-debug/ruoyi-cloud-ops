<template>
  <article class="rule-card" :class="{ 'rule-card--invalid': errors.length }">
    <header class="rule-card__header">
      <strong>规则{{ index + 1 }}</strong>
      <div class="rule-card__actions">
        <el-button type="text" title="复制规则" @click="$emit('copy', index)"><svg-icon icon-class="clipboard" /></el-button>
        <el-button type="text" class="rule-card__delete" title="删除规则" @click="$emit('remove', index)"><i class="el-icon-delete" /></el-button>
      </div>
    </header>

    <label class="rule-card__label">System（多选）</label>
    <el-select
      :value="rule.systems"
      multiple
      filterable
      allow-create
      default-first-option
      collapse-tags
      clearable
      placeholder="输入后回车，不填为不限制"
      @change="update('systems', $event)"
    />

    <label class="rule-card__label">告警源（多选）</label>
    <el-select
      :value="rule.sources"
      multiple
      filterable
      allow-create
      default-first-option
      collapse-tags
      clearable
      placeholder="输入后回车，不填为不限制"
      @change="update('sources', $event)"
    />

    <label class="rule-card__label">Msg 条件</label>
    <div class="rule-card__msg-row">
      <el-select :value="msg.operator" clearable placeholder="不限制" @change="updateMsgOperator">
        <el-option v-for="option in msgOperatorOptions" :key="option.value" :label="option.label" :value="option.value" />
      </el-select>
      <el-select
        v-if="isMultiMsg"
        :value="msg.values"
        multiple
        filterable
        allow-create
        default-first-option
        collapse-tags
        placeholder="输入后回车"
        @change="updateMsg('values', $event)"
      />
      <el-input v-else :value="msg.value" :disabled="!msg.operator" clearable placeholder="请输入匹配值" @input="updateMsg('value', $event)" />
    </div>

    <label class="rule-card__label">匹配说明</label>
    <div class="rule-card__explain">{{ ruleText }}</div>
    <div v-if="errors.length" class="rule-card__error">{{ errors.join(' & ') }}</div>
  </article>
</template>

<script>
import { MSG_OPERATOR_OPTIONS } from '../constants'
import { buildRuleText, isMsgMultiValueOperator, normalizeMsgCondition, normalizeRule } from '../rule-utils'

export default {
  name: 'RuleCard',
  props: {
    rule: { type: Object, required: true },
    index: { type: Number, required: true },
    errors: { type: Array, default: () => [] }
  },
  computed: {
    ruleText() { return buildRuleText(this.rule) },
    msg() { return normalizeMsgCondition(this.rule.msg) },
    isMultiMsg() { return isMsgMultiValueOperator(this.msg.operator) },
    msgOperatorOptions() { return MSG_OPERATOR_OPTIONS }
  },
  methods: {
    update(key, value) {
      this.$emit('change', this.index, { ...normalizeRule(this.rule), [key]: value.slice() })
    },
    updateMsg(key, value) {
      const nextMsg = { ...this.msg, [key]: Array.isArray(value) ? value.slice() : value }
      this.$emit('change', this.index, { ...normalizeRule(this.rule), msg: normalizeMsgCondition(nextMsg) })
    },
    updateMsgOperator(operator) {
      const nextMsg = { operator: operator || '', value: '', values: [] }
      this.$emit('change', this.index, { ...normalizeRule(this.rule), msg: nextMsg })
    }
  }
}
</script>

<style scoped lang="scss">
.rule-card {
  min-width: 0;
  padding: 10px 11px;
  border: 1px solid #dfe5ee;
  border-radius: 7px;
  background: #fff;
  transition: border-color .2s, box-shadow .2s;
  &:hover { border-color: #b9c8dd; box-shadow: 0 4px 12px rgba(30, 64, 120, .06); }
  &--invalid { border-color: #f3bf75; }
  &__header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px; color: #182133; font-size: 13px; }
  &__actions { display: flex; align-items: center; gap: 2px; ::v-deep .el-button { padding: 3px 6px; color: #596579; } }
  &__actions .rule-card__delete { color: #f04444; }
  &__label { display: block; margin: 7px 0 4px; color: #586174; font-size: 12px; }
  ::v-deep .el-select { width: 100%; }
  ::v-deep .el-input__inner { height: 32px; line-height: 32px; border-radius: 5px; }
  ::v-deep .el-select__tags { max-width: calc(100% - 30px) !important; }
  &__msg-row { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 6px; }
  &__explain { min-height: 30px; padding: 6px 8px; overflow: hidden; border: 1px solid #dfe4ea; border-radius: 5px; background: #f7f8fa; color: #3e4859; font-size: 12px; line-height: 16px; text-overflow: ellipsis; white-space: nowrap; }
  &__error { margin-top: 6px; color: #df6b08; font-size: 12px; line-height: 16px; }
}
</style>
