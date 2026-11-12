<template>
<div class="cr-page cr-orders">
  <header class="cr-header">
    <div>
      <h1>变更文档管理</h1>
      <p class="cr-subtitle">查看上线前合规审核，追溯每次提交与人工确认。</p>
    </div>
    <el-button
      size="small"
      icon="el-icon-refresh"
      :loading="loading"
      @click="load"
    >刷新</el-button>
  </header>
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
      :inline="true"
      size="small"
      class="cr-filters"
      @submit.native.prevent="search"
    >
      <el-form-item>
        <el-input
          v-model="query.keyword"
          clearable
          placeholder="搜索变更单号 / 文档标题"
          aria-label="变更单号或标题"
          prefix-icon="el-icon-search"
          @keyup.enter.native="search"
        />
      </el-form-item>
      <el-form-item>
        <el-input
          v-model="query.system"
          clearable
          placeholder="系统名称 / 编码"
          aria-label="系统"
          @keyup.enter.native="search"
        />
      </el-form-item>
      <el-form-item>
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
          native-type="submit"
        >查询</el-button>
        <el-button @click="reset">重置</el-button>
      </el-form-item>
    </el-form>
    <el-table
      v-loading="loading"
      :data="items"
      class="cr-table"
      :row-key="row => row.orderId"
    >
      <el-table-column
        label="系统"
        min-width="130"
      ><template slot-scope="{row}"><strong>{{ row.systemName }}</strong><small
            class="cr-system-code">{{ row.systemCode }}</small></template></el-table-column>
      <el-table-column
        label="变更文档标题"
        min-width="240"
      ><template slot-scope="{row}"><button
            class="cr-title-link"
            @click="open(row)"
          >{{ row.title }}</button></template></el-table-column>
      <el-table-column
        label="变更单号"
        min-width="180"
      ><template slot-scope="{row}"><span class="cr-mono">{{ row.changeNo }}</span><small
            class="cr-system-code"
          >v{{ row.versionNo }}</small></template></el-table-column>
      <el-table-column
        label="最新登记时间"
        min-width="170"
      ><template slot-scope="{row}">{{ displayTime(row.createdAt) }}</template></el-table-column>
      <el-table-column
        label="合规审核状态"
        min-width="135"
      ><template slot-scope="{row}"><button
            class="cr-status-link"
            @click="open(row)"
          >
            <review-status :status="row.audit && row.audit.effectiveStatus" />
          </button></template></el-table-column>
      <el-table-column
        label="业务审核状态"
        width="125"
      ><span class="cr-disabled">暂未启用</span></el-table-column>
      <el-table-column
        label="最新审核总结"
        min-width="220"
        show-overflow-tooltip
      ><template slot-scope="{row}">{{ summary(row) }}</template></el-table-column>
      <el-table-column
        label="操作"
        width="135"
        fixed="right"
      ><template slot-scope="{row}">
          <el-button
            type="text"
            size="small"
            @click="open(row)"
          >详情</el-button>
          <el-button
            v-hasPermi="['change:review:download']"
            type="text"
            size="small"
            @click="download(row)"
          >下载</el-button>
        </template></el-table-column>
      <template slot="empty">
        <div class="cr-empty">{{ error ? '加载失败，请刷新重试' : '暂无变更文档，等待批次服务登记' }}</div>
      </template>
    </el-table>
    <div class="cr-pagination"><span>共 {{ total }} 个变更单</span>
      <el-pagination
        :current-page.sync="query.pageNum"
        :page-size.sync="query.pageSize"
        :total="total"
        :page-sizes="[10,20,50]"
        layout="sizes, prev, pager, next"
        @size-change="search"
        @current-change="load"
      />
    </div>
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
    async load() {
      clearTimeout(this.timer)
      const generation = ++this.generation
      this.loading = true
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
          this.timer = setTimeout(() => this.load(), 10000)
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
      this.$router.push(`/change-review/workbench/${row.orderId}`)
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
