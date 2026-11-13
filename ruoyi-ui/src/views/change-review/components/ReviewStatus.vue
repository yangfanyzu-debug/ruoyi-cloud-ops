<template>
  <el-tag :type="tagType" size="mini" effect="light">{{ info.label }}</el-tag>
</template>

<script>
import {
  statusInfo
} from '../presentation'
export default {
  name: 'ChangeReviewStatus',
  props: {
    status: {
      type: String,
      default: ''
    }
  },
  computed: {
    info() {
      return statusInfo(this.status)
    },
    tagType() {
      const types = { success: 'success', danger: 'danger', warning: 'warning', active: '' }
      return Object.prototype.hasOwnProperty.call(types, this.info.tone) ? types[this.info.tone] : 'info'
    }
  }
}
</script>
