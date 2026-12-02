<template>
<div class="dc-progress">
  <!-- 进行中：进度条 + 当前动作 -->
  <div
    v-if="live"
    class="dc-progress-head"
  >
    <span class="dc-progress-spin" />
    <strong>审核进行中</strong>
    <span class="dc-hint">已用 {{ elapsed }}</span>
  </div>
  <div
    v-if="live"
    class="dc-progress-track"
  >
    <span
      class="dc-progress-fill"
      :style="{ width: percent + '%' }"
    />
  </div>
  <p
    v-if="live && current"
    class="dc-progress-now"
  >{{ current }}</p>

  <!-- 过程记录 -->
  <ul
    v-if="events.length"
    class="dc-progress-log"
  >
    <li
      v-for="event in events"
      :key="event.id"
      :class="'is-' + tone(event.kind)"
    >
      <i />
      <span>{{ event.content }}</span>
    </li>
  </ul>
</div>
</template>

<script>
export default {
  name: 'AuditProgress',
  props: {
    events: {
      type: Array,
      default: () => []
    },
    live: {
      type: Boolean,
      default: false
    },
    startedAt: {
      type: String,
      default: ''
    }
  },
  data() {
    const now = Date.now()
    return {
      now,
      fallbackStartedAt: now
    }
  },
  computed: {
    current() {
      const last = this.events[this.events.length - 1]
      return last ? last.content : ''
    },
    percent() {
      const chunks = this.events.filter(event => event.kind === 'chunk_done')
      const total = this.chunkTotal
      const base = this.events.some(event => event.kind === 'parsed') ? 15 : 5
      if (!total) {
        return base
      }
      return Math.min(95, Math.round(base + (chunks.length / total) * 80))
    },
    chunkTotal() {
      const parsed = this.events.find(event => event.kind === 'parsed')
      return parsed && parsed.payload ? parsed.payload.chunks || 0 : 0
    },
    elapsed() {
      const timestamp = Date.parse(this.startedAt)
      const start = Number.isFinite(timestamp) ? timestamp : this.fallbackStartedAt
      const seconds = Math.max(0, Math.floor((this.now - start) / 1000))
      return seconds < 60 ? seconds + ' 秒' : Math.floor(seconds / 60) + ' 分 ' + (seconds % 60) + ' 秒'
    }
  },
  watch: {
    live: {
      immediate: true,
      handler(value) {
        if (value) {
          this.now = Date.now()
          this.fallbackStartedAt = this.now
          this.timer = setInterval(() => {
            this.now = Date.now()
          }, 1000)
        } else if (this.timer) {
          clearInterval(this.timer)
          this.timer = null
        }
      }
    }
  },
  beforeDestroy() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  },
  methods: {
    tone(kind) {
      if (kind === 'model_failed' || kind === 'failed') {
        return 'is-error'
      }
      if (kind === 'retrying' || kind === 'pdf_page_failed') {
        return 'is-warn'
      }
      if (kind === 'model_ok' || kind === 'parsed' || kind === 'chunk_done' || kind === 'finished') {
        return 'is-ok'
      }
      return ''
    }
  }
}
</script>

<style lang="scss" scoped>
.dc-progress-head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 11px 14px;
  background: #f0f7ff;
  border: 1px solid #d9ecff;
  border-radius: 5px;

  strong {
    font-size: 13px;
    color: #409eff;
  }
}

.dc-progress-spin {
  width: 13px;
  height: 13px;
  border: 2px solid #c6e2ff;
  border-top-color: #409eff;
  border-radius: 50%;
  animation: dc-spin 0.75s linear infinite;
}

@keyframes dc-spin {
  to {
    transform: rotate(360deg);
  }
}

.dc-progress-track {
  height: 4px;
  margin-top: 12px;
  border-radius: 3px;
  background: #eef2f7;
  overflow: hidden;
}

.dc-progress-fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #409eff, #66b1ff);
  transition: width 0.5s ease;
}

.dc-progress-now {
  margin: 9px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: #4a5666;
}

.dc-progress-log {
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
  max-height: 190px;
  overflow-y: auto;

  li {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 3px 0;
    font-size: 12px;
    line-height: 1.7;
    color: #8a94a6;
    animation: dc-log-in 0.3s ease both;

    i {
      flex-shrink: 0;
      width: 5px;
      height: 5px;
      margin-top: 7px;
      border-radius: 50%;
      background: #c3ccd8;
    }
  }

  li.is-ok i {
    background: #0e9f6e;
  }

  li.is-warn i {
    background: #c18401;
  }

  li.is-error i {
    background: #d64b4b;
  }

  li.is-error span {
    color: #d64b4b;
  }
}

@keyframes dc-log-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}
</style>
