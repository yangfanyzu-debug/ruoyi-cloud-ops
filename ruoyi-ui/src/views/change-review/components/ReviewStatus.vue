<template>
<span
  class="cr-status"
  :class="'cr-status--' + info.tone"
><i :class="{ pulse: status === 'running' }" />{{ info.label }}</span>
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
    }
  }
}
</script>
<style scoped>
.cr-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  white-space: nowrap;
  color: #64748b;
}

.cr-status i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.cr-status--success {
  color: #137568;
}

.cr-status--danger {
  color: #bd4945;
}

.cr-status--warning {
  color: #a77615;
}

.cr-status--active {
  color: #267aaf;
}

.pulse {
  animation: cr-pulse 1.5s ease-in-out infinite;
}

@keyframes cr-pulse {
  50% {
    opacity: .3;
  }
}

@media (prefers-reduced-motion:reduce) {
  .pulse {
    animation: none;
  }
}
</style>
