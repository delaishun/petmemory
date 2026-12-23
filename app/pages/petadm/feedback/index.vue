<!-- app/pages/petadm/feedback/index.vue -->
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { showToast } from 'vant'

// ============================================================
// 类型（与后端 /api/feedback/admin/list 返回结构对齐）
// ============================================================
interface AdminFeedbackItem {
  id: number
  userId: number
  email: string
  content: string
  status: number // 1=待处理 2=已处理
  nickname: string | null
  createdAt: string
  processedAt: string | null
}

interface AdminFeedbackListResponse {
  items: AdminFeedbackItem[]
  total: number
}

// ============================================================
// 状态
// ============================================================
const { $api } = useNuxtApp()
const items = ref<AdminFeedbackItem[]>([])
const total = ref(0)
const loading = ref(false)       // 首次加载
const loadingMore = ref(false)   // 加载更多
const PAGE_SIZE = 20

// 累计加载条数 < 总数 时显示"更多"按钮
const hasMore = computed(() => items.value.length < total.value)

// ============================================================
// 数据加载
// ============================================================
async function loadList(offset: number, append: boolean) {
  if (append) loadingMore.value = true
  else loading.value = true
  try {
    const res = await $api<AdminFeedbackListResponse>(
      `/api/feedback/admin/list?limit=${PAGE_SIZE}&offset=${offset}`
    )
    items.value = append ? [...items.value, ...res.items] : res.items
    total.value = res.total
  } catch (err: any) {
    showToast(err?.data?.error || '加载反馈列表失败')
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function loadMore() {
  if (!hasMore.value || loadingMore.value) return
  loadList(items.value.length, true)
}

// ============================================================
// 状态切换：下拉框修改即调 PATCH，失败时回滚
// ============================================================
async function handleStatusChange(item: AdminFeedbackItem) {
  try {
    await $api(`/api/feedback/admin/${item.id}/status`, {
      method: 'PATCH',
      body: { status: item.status },
    })
  } catch (err: any) {
    item.status = item.status === 2 ? 1 : 2 // 回滚下拉框
    showToast(err?.data?.error || '状态修改失败')
  }
}

// ============================================================
// 展示工具
// ============================================================
function getDisplayName(item: AdminFeedbackItem): string {
  // 游客（userId=0）或用户已注销（nickname=null）→ 匿名用户
  return item.nickname || '匿名用户'
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

onMounted(() => {
  loadList(0, false)
})
</script>

<template>
  <div class="admin-feedback-page">
    <!-- 顶部标题栏 -->
    <header class="admin-header">
      <div class="admin-header__left">
        <h1 class="admin-header__page-title">反馈管理</h1>
        <span class="admin-header__count">共 {{ total }} 条</span>
      </div>
    </header>

    <!-- 首次加载 -->
    <div v-if="loading" class="admin-loading">
      <van-loading type="spinner" color="#A66039" />
    </div>

    <!-- 空状态 -->
    <div v-else-if="items.length === 0" class="admin-empty">
      <van-icon name="comment-o" size="48" color="#ccc" />
      <p>还没有收到任何反馈</p>
    </div>

    <!-- 数据表格 -->
    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th width="140">用户</th>
            <th width="180">邮箱</th>
            <th>内容</th>
            <th width="120">状态</th>
            <th width="180">时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td class="font-bold">{{ getDisplayName(item) }}</td>
            <td class="text-mono">{{ item.email }}</td>
            <td class="feedback-content">{{ item.content }}</td>
            <td>
              <select
                v-model="item.status"
                class="status-select"
                :class="item.status === 2 ? 'is-processed' : 'is-pending'"
                @change="handleStatusChange(item)"
              >
                <option :value="1">待处理</option>
                <option :value="2">已处理</option>
              </select>
            </td>
            <td class="text-mono">
              {{ formatDateTime(item.createdAt) }}
              <div v-if="item.status === 2 && item.processedAt" class="table-sub">
                处理于 {{ formatDateTime(item.processedAt) }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 更多（累计条数 < total 时显示按钮，否则提示已到底） -->
    <div v-if="items.length > 0" class="admin-loadmore">
      <button
        v-if="hasMore"
        class="btn btn--sm"
        :disabled="loadingMore"
        @click="loadMore"
      >
        {{ loadingMore ? '加载中…' : '更多' }}
      </button>
      <span v-else class="admin-loadmore__tip">已经到底啦</span>
    </div>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// 顶部标题栏
// ============================================================
.admin-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: @sp-6;

  &__page-title {
    margin: 0;
    font-size: @fs-xl;
    font-weight: 700;
    color: @ink-1;
  }

  &__count {
    font-size: @fs-sm;
    color: @ink-3;
    margin-left: @sp-2;
  }
}

// ============================================================
// 加载与空状态
// ============================================================
.admin-loading, .admin-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: @sp-8 0;
  color: @ink-3;
  background: @surface;
  border-radius: @radius-lg;
  border: 1px dashed @border;

  p { margin-top: @sp-3; font-size: @fs-sm; }
}

// ============================================================
// 数据表格
// ============================================================
.admin-table-wrap {
  background: @surface;
  border-radius: @radius-lg;
  border: 1px solid @border;
  box-shadow: @shadow-1;
  overflow: hidden;
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;

  th {
    background: @surface-2;
    padding: 12px @sp-4;
    font-size: @fs-xs;
    font-weight: 600;
    color: @ink-3;
    text-transform: uppercase;
    border-bottom: 1px solid @border;
  }

  td {
    padding: 12px @sp-4;
    font-size: @fs-sm;
    color: @ink-2;
    border-bottom: 1px solid @border;
    vertical-align: middle;
  }

  tr:last-child td { border-bottom: none; }
  tr:hover td { background: fade(@surface-2, 50%); }

  .text-mono { font-family: @font-mono; color: @ink-3; font-size: 13px; }
}

.font-bold { font-weight: 600; color: @ink-1; }

.table-sub {
  font-size: 11px;
  color: @ink-3;
  font-family: @font-mono;
  margin-top: 2px;
}

.feedback-content {
  max-width: 380px;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
}

// ============================================================
// 状态下拉框（待处理=红 / 已处理=绿）
// ============================================================
.status-select {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 600;
  border-radius: @radius-pill;
  border: 1px solid transparent;
  outline: none;
  cursor: pointer;
  background: @surface;

  &.is-pending {
    background: fade(@danger, 10%);
    color: @danger;
    border-color: fade(@danger, 35%);
  }

  &.is-processed {
    background: fade(@success, 10%);
    color: @success;
    border-color: fade(@success, 35%);
  }
}

// ============================================================
// 加载更多
// ============================================================
.admin-loadmore {
  display: flex;
  justify-content: center;
  margin-top: @sp-6;

  &__tip { font-size: @fs-sm; color: @ink-3; }
}
</style>