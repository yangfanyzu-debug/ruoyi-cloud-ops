<template>
  <el-avatar :size="32" class="cr-avatar" :class="`cr-avatar--${role}`" :aria-label="label">
    <svg v-if="role === 'agent'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v3M9 3h6M4 11H2v5h2m16-5h2v5h-2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      <rect x="4" y="6" width="16" height="15" rx="5" stroke="currentColor" stroke-width="1.5" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" />
      <path d="M9 17h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
    </svg>
    <i v-else :class="role === 'batch' ? 'el-icon-document-add' : 'el-icon-user-solid'" aria-hidden="true" />
  </el-avatar>
</template>

<script>
export default {
  name: 'ReviewAvatar',
  props: { role: { type: String, default: 'agent' } },
  computed: {
    label() { return { agent: '审核 Agent 头像', user: '用户头像', batch: '批次服务头像' }[this.role] || '头像' }
  }
}
</script>

<style scoped>
.cr-avatar { flex-shrink: 0; border: 1px solid #d9ecff; color: #409eff; background: #ecf5ff; border-radius: 8px; }
.cr-avatar svg { width: 23px; height: 23px; margin-top: 3px; }
.cr-avatar--user { background: #e9eef5; color: #60758c; border-color: #dfe5ec; border-radius: 50%; }
.cr-avatar--batch { background: #f4f4f5; color: #909399; border-color: #e9e9eb; }
</style>
