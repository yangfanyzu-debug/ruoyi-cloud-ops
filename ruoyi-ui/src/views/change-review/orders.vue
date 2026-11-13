<template>
<div class="app-container cr-page cr-orders">
  <el-alert
    v-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="cr-error"
  />
  <section class="cr-surface">
    <el-form
      :model="query"
      :inline="true"
      size="small"
      class="cr-filters"
      @submit.native.prevent="search"
    >
      <el-form-item label="变更文档">
        <el-input
          v-model="query.keyword"
          clearable
          placeholder="搜索变更单号 / 文档标题"
          aria-label="变更单号或标题"
          prefix-icon="el-icon-search"
          @keyup.enter.native="search"
        />
      </el-form-item>
      <el-form-item label="系统">
        <el-input
          v-model="query.system"
          clearable
          placeholder="系统名称 / 编码"
          aria-label="系统"
          @keyup.enter.native="search"
        />
      </el-form-item>
      <el-form-item label="合规状态">
        <el-select
          v-model="query.status"
          clearable
          placeholder="全部合规状态"
          aria-label="合规状态"
          @change="search"
        >
          <el-option
            v-for="(item, key) in statuses"
            v-if="key !== 'na'"
            :key="key"
            :value="key"
            :label="item.label"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-search"
          native-type="submit"
        >查询</el-button>
        <el-button size="mini" icon="el-icon-refresh-left" @click="reset">重置</el-button>
        <el-button size="mini" icon="el-icon-refresh" :loading="loading" @click="load">刷新</el-button>
      </el-form-item>
    </el-form>
    <div class="cr-list-heading">
      <strong>变更文档 <span>{{ total }} 条</span></strong>
      <span><i :class="hasProcessing ? 'el-icon-refresh' : 'el-icon-circle-check'" />
        {{ hasProcessing ? '进行中任务每 10 秒自动更新' : '暂无进行中任务，可手动刷新' }}
      </span>
    </div>
    <el-table
      stripe
      v-loading="loading"
      :data="items"
      class="cr-table"
      :row-key="row => row.orderId"
    >
      <el-table-column
        label="系统"
        min-width="120"
      ><template slot-scope="{row}"><el-tooltip :content="row.systemName" placement="top"><strong class="cr-system-name">{{ row.systemName }}</strong></el-tooltip><small
            class="cr-system-code">{{ row.systemCode }}</small></template></el-table-column>
      <el-table-column
        label="变更文档标题"
        min-width="205"
      ><template slot-scope="{row}"><button
            class="cr-title-link"
            @click="open(row)"
            title="在新标签页打开工作台"
          >{{ row.title }}</button>
          <div class="cr-document-meta"><el-tag size="mini" type="info" effect="plain">{{ row.changeType }}</el-tag><span>文档 v{{ row.versionNo }}</span></div>
        </template></el-table-column>
      <el-table-column
        label="变更单号"
        min-width="160"
      ><template slot-scope="{row}"><span class="cr-order-number">{{ row.changeNo }}</span></template></el-table-column>
      <el-table-column
        label="最新登记时间"
        width="130"
      ><template slot-scope="{row}"><span class="cr-date">{{ displayTime(row.createdAt).split(' ')[0] }}</span><small class="cr-system-code">{{ displayTime(row.createdAt).split(' ')[1] }}</small></template></el-table-column>
      <el-table-column
        label="合规审核状态"
        width="116"
      ><template slot-scope="{row}"><button
            class="cr-status-link"
            @click="open(row)"
          >
            <review-status :status="row.audit && row.audit.effectiveStatus" />
          </button></template></el-table-column>
      <el-table-column
        label="业务审核状态"
        width="110"
      ><el-tag size="mini" type="info" effect="plain">暂未启用</el-tag></el-table-column>
      <el-table-column
        label="最新审核总结"
        min-width="222"
      ><template slot-scope="{row}">
          <el-tooltip :content="summary(row)" placement="top" :open-delay="400">
            <button class="cr-summary-link" @click="open(row)">{{ summary(row) }}</button>
          </el-tooltip>
        </template></el-table-column>
      <el-table-column
        label="操作"
        width="118"
        fixed="right"
      ><template slot-scope="{row}">
          <el-button
            type="text"
            size="mini"
            icon="el-icon-view"
            @click="open(row)"
          >详情</el-button>
          <el-button
            v-hasPermi="['change:review:download']"
            type="text"
            size="mini"
            icon="el-icon-download"
            @click="download(row)"
          >下载</el-button>
        </template></el-table-column>
      <template slot="empty">
        <div class="cr-empty">{{ error ? '加载失败，请刷新重试' : '暂无变更文档，等待批次服务登记' }}</div>
      </template>
    </el-table>
    <pagination
      v-show="total > 0"
      :total="total"
      :page.sync="query.pageNum"
      :limit.sync="query.pageSize"
      :page-sizes="[10, 20, 50]"
      @pagination="load"
    />
  </section>
</div>
</template>

<script>
import {
  listOrders,
  downloadVersion,
  errorMessage
} from '@/api/change-review'
import ReviewStatus from './components/ReviewStatus'
import {
  statuses,
  displayTime
} from './presentation'

export default {
  name: 'ChangeReviewOrders',
  components: {
    ReviewStatus
  },
  data() {
    return {
      query: {
        keyword: '',
        system: '',
        status: '',
        pageNum: 1,
        pageSize: 20
      },
      items: [],
      total: 0,
      loading: false,
      error: '',
      statuses,
      timer: null,
      generation: 0
    }
  },
  computed: {
    hasProcessing() {
      return this.items.some(row => row.audit && ['pending', 'running'].includes(row.audit.executionStatus))
    }
  },
  created() {
    this.load()
  },
  activated() {
    if (!this.timer && !this.loading) this.load()
  },
  deactivated() {
    this.generation++
    clearTimeout(this.timer)
    this.timer = null
    this.loading = false
  },
  beforeDestroy() {
    this.generation++;
    clearTimeout(this.timer)
  },
  methods: {
    displayTime,
    async load(silent = false) {
      clearTimeout(this.timer)
      this.timer = null
      const generation = ++this.generation
      if (silent !== true) this.loading = true
      try {
        const data = await listOrders(this.query)
        if (generation !== this.generation) return
        this.items = data.items;
        this.total = data.total;
        this.error = ''
      } catch (error) {
        if (generation === this.generation) this.error = errorMessage(error)
      } finally {
        if (generation === this.generation) {
          this.loading = false
          if (this.hasProcessing) this.timer = setTimeout(() => this.load(true), 10000)
        }
      }
    },
    search() {
      this.query.pageNum = 1;
      this.load()
    },
    reset() {
      this.query = {
        keyword: '',
        system: '',
        status: '',
        pageNum: 1,
        pageSize: 20
      };
      this.load()
    },
    open(row) {
      // 与报告中心一致，工作台独立打开，保留管理页的筛选及分页。
      const route = this.$router.resolve({ path: `/change-review/workbench/${row.orderId}` })
      window.open(route.href, '_blank', 'noopener')
    },
    summary(row) {
      const audit = row.audit
      if (!audit) return '等待审核'
      if (audit.executionStatus === 'failed') return (audit.error && audit.error.message) || '执行失败，请查看详情'
      if (!audit.isFinished) return '等待本轮审核结果'
      return audit.summary || '暂无总结'
    },
    async download(row) {
      try {
        await downloadVersion(row)
      } catch (error) {
        this.$message.error(errorMessage(error))
      }
    }
  }
}
</script>
<style lang="scss" src="./orders.scss" />
