<!-- app/pages/petadm/categories.vue -->
<script setup lang="ts">
import { showToast, showConfirmDialog } from 'vant'

const { $api } = useNuxtApp()

// ============================================================
// 类型（与后端 { zh, en, es } JSON 结构对齐）
// ============================================================
interface I18nNames {
  zh: string
  en: string
  es: string
}

interface CategoryItem {
  id: number
  slug: string
  names: I18nNames
  sortOrder: number
  isActive: number
}

interface TopicItem {
  id: number
  categoryId: number
  slug: string
  names: I18nNames
  sortOrder: number
  isActive: number
}

// ============================================================
// 列表数据
// ============================================================
const categories = ref<CategoryItem[]>([])
const topics = ref<TopicItem[]>([])
const loading = ref(false)

async function loadAll() {
  loading.value = true
  try {
    const [catsRes, topicsRes] = await Promise.all([
      $api<{ items: CategoryItem[] }>('/api/articles/admin/categories'),
      $api<{ items: TopicItem[] }>('/api/articles/admin/topics/all'),
    ])
    categories.value = catsRes.items || []
    topics.value = topicsRes.items || []
  } catch (err: any) {
    showToast(err?.data?.error || '加载列表失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadAll)

// 主题所属分类的中文名
function categoryNameOf(cid: number): string {
  const c = categories.value.find((x) => x.id === cid)
  return c?.names?.zh || c?.names?.en || `#${cid}`
}

// ============================================================
// 弹窗表单（新增 / 编辑共用）
// ============================================================
const modalVisible = ref(false)
const modalKind = ref<'category' | 'topic'>('category')
const editingId = ref<number | null>(null)
const modalSaving = ref(false)

const modalForm = reactive({
  categoryId: 1, // 仅主题用
  slug: '',
  zh: '',
  en: '',
  es: '',
  sortOrder: 0,
  isActive: true,
})

function resetModalForm() {
  modalForm.categoryId = categories.value[0]?.id ?? 1
  modalForm.slug = ''
  modalForm.zh = ''
  modalForm.en = ''
  modalForm.es = ''
  modalForm.sortOrder = 0
  modalForm.isActive = true
}

function openCategoryModal(item?: CategoryItem) {
  modalKind.value = 'category'
  editingId.value = item?.id ?? null
  resetModalForm()
  if (item) {
    modalForm.slug = item.slug
    modalForm.zh = item.names?.zh || ''
    modalForm.en = item.names?.en || ''
    modalForm.es = item.names?.es || ''
    modalForm.sortOrder = item.sortOrder
    modalForm.isActive = item.isActive === 1
  }
  modalVisible.value = true
}

function openTopicModal(item?: TopicItem) {
  modalKind.value = 'topic'
  editingId.value = item?.id ?? null
  resetModalForm()
  if (item) {
    modalForm.categoryId = item.categoryId
    modalForm.slug = item.slug
    modalForm.zh = item.names?.zh || ''
    modalForm.en = item.names?.en || ''
    modalForm.es = item.names?.es || ''
    modalForm.sortOrder = item.sortOrder
    modalForm.isActive = item.isActive === 1
  }
  modalVisible.value = true
}

async function saveModal() {
  if (!modalForm.slug.trim() || !modalForm.zh.trim()) {
    showToast('slug 和中文名必填')
    return
  }
  modalSaving.value = true
  const names = {
    zh: modalForm.zh.trim(),
    en: modalForm.en.trim() || modalForm.zh.trim(),
    es: modalForm.es.trim() || modalForm.zh.trim(),
  }
  const isCategory = modalKind.value === 'category'
  const baseUrl = isCategory
    ? '/api/articles/admin/categories'
    : '/api/articles/admin/topics'

  try {
    if (editingId.value == null) {
      await $api(baseUrl, {
        method: 'POST',
        body: {
          slug: modalForm.slug.trim(),
          names,
          sortOrder: Number(modalForm.sortOrder) || 0,
          isActive: modalForm.isActive ? 1 : 0,
          ...(isCategory ? {} : { categoryId: modalForm.categoryId }),
        },
      })
      showToast({ type: 'success', message: '已新增' })
    } else {
      await $api(`${baseUrl}/${editingId.value}`, {
        method: 'PUT',
        body: {
          slug: modalForm.slug.trim(),
          names,
          sortOrder: Number(modalForm.sortOrder) || 0,
          isActive: modalForm.isActive ? 1 : 0,
          ...(isCategory ? {} : { categoryId: modalForm.categoryId }),
        },
      })
      showToast({ type: 'success', message: '已保存' })
    }
    modalVisible.value = false
    await loadAll()
  } catch (err: any) {
    showToast(err?.data?.error || '保存失败，请重试')
  } finally {
    modalSaving.value = false
  }
}

// ============================================================
// 删除（后端外键保护返回 400，错误信息直接 toast）
// ============================================================
async function removeCategory(item: CategoryItem) {
  try {
    await showConfirmDialog({
      title: '删除分类',
      message: `确定删除分类「${item.names?.zh || item.slug}」吗？该分类下的主题/文章会阻止删除。`,
    })
    await $api(`/api/articles/admin/categories/${item.id}`, { method: 'DELETE' })
    showToast({ type: 'success', message: '已删除' })
    await loadAll()
  } catch (err: any) {
    if (err === 'cancel') return
    showToast(err?.data?.error || '删除失败')
  }
}

async function removeTopic(item: TopicItem) {
  try {
    await showConfirmDialog({
      title: '删除主题',
      message: `确定删除主题「${item.names?.zh || item.slug}」吗？该主题下的文章会阻止删除。`,
    })
    await $api(`/api/articles/admin/topics/${item.id}`, { method: 'DELETE' })
    showToast({ type: 'success', message: '已删除' })
    await loadAll()
  } catch (err: any) {
    if (err === 'cancel') return
    showToast(err?.data?.error || '删除失败')
  }
}

useHead({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] })
</script>

<template>
  <div class="catmgr-page">
    <!-- ============ 分类管理 ============ -->
    <section class="catmgr-block">
      <header class="catmgr-header">
        <h1 class="catmgr-title">分类管理</h1>
        <span class="catmgr-count">共 {{ categories.length }} 个</span>
        <button class="btn btn--primary" @click="openCategoryModal()">
          <van-icon name="plus" /> 新增分类
        </button>
      </header>

      <div v-if="loading" class="catmgr-loading">
        <van-loading type="spinner" color="#A66039" />
      </div>

      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th width="60">排序</th>
              <th>中文名</th>
              <th>English</th>
              <th>Español</th>
              <th>Slug</th>
              <th width="90">状态</th>
              <th width="160" class="text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in categories" :key="c.id">
              <td class="text-mono">{{ c.sortOrder }}</td>
              <td class="cell-strong">{{ c.names?.zh || '-' }}</td>
              <td>{{ c.names?.en || '-' }}</td>
              <td>{{ c.names?.es || '-' }}</td>
              <td class="text-mono">/{{ c.slug }}</td>
              <td>
                <span class="status-badge" :class="c.isActive === 1 ? 'is-on' : 'is-off'">
                  {{ c.isActive === 1 ? '显示' : '隐藏' }}
                </span>
              </td>
              <td class="text-right">
                <button class="btn btn--sm" @click="openCategoryModal(c)">编辑</button>
                <button class="btn btn--sm btn--danger" @click="removeCategory(c)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- ============ 主题管理 ============ -->
    <section class="catmgr-block">
      <header class="catmgr-header">
        <h1 class="catmgr-title">主题管理</h1>
        <span class="catmgr-count">共 {{ topics.length }} 个</span>
        <button class="btn btn--primary" @click="openTopicModal()">
          <van-icon name="plus" /> 新增主题
        </button>
      </header>

      <div v-if="loading" class="catmgr-loading">
        <van-loading type="spinner" color="#A66039" />
      </div>

      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th width="60">排序</th>
              <th width="120">所属分类</th>
              <th>中文名</th>
              <th>English</th>
              <th>Español</th>
              <th>Slug</th>
              <th width="90">状态</th>
              <th width="160" class="text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tp in topics" :key="tp.id">
              <td class="text-mono">{{ tp.sortOrder }}</td>
              <td>{{ categoryNameOf(tp.categoryId) }}</td>
              <td class="cell-strong">{{ tp.names?.zh || '-' }}</td>
              <td>{{ tp.names?.en || '-' }}</td>
              <td>{{ tp.names?.es || '-' }}</td>
              <td class="text-mono">/{{ tp.slug }}</td>
              <td>
                <span class="status-badge" :class="tp.isActive === 1 ? 'is-on' : 'is-off'">
                  {{ tp.isActive === 1 ? '显示' : '隐藏' }}
                </span>
              </td>
              <td class="text-right">
                <button class="btn btn--sm" @click="openTopicModal(tp)">编辑</button>
                <button class="btn btn--sm btn--danger" @click="removeTopic(tp)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- ============ 编辑弹窗 ============ -->
    <teleport to="body">
      <div v-if="modalVisible" class="modal-mask" @click.self="modalVisible = false">
        <div class="modal-card">
          <h2 class="modal-title">
            {{ editingId == null ? '新增' : '编辑' }}{{ modalKind === 'category' ? '分类' : '主题' }}
          </h2>

          <div v-if="modalKind === 'topic'" class="modal-field">
            <label class="modal-label">所属分类 <span class="required">*</span></label>
            <select v-model="modalForm.categoryId" class="modal-input">
              <option v-for="c in categories" :key="c.id" :value="c.id">
                {{ c.names?.zh || c.slug }}
              </option>
            </select>
          </div>

          <div class="modal-field">
            <label class="modal-label">Slug <span class="required">*</span></label>
            <input v-model="modalForm.slug" class="modal-input" placeholder="英文标识，如 memorial / general" />
          </div>

          <div class="modal-field">
            <label class="modal-label">中文名 <span class="required">*</span></label>
            <input v-model="modalForm.zh" class="modal-input" placeholder="如 宠物纪念 / 全部文章" />
          </div>

          <div class="modal-field">
            <label class="modal-label">English</label>
            <input v-model="modalForm.en" class="modal-input" placeholder="留空则回退中文名" />
          </div>

          <div class="modal-field">
            <label class="modal-label">Español</label>
            <input v-model="modalForm.es" class="modal-input" placeholder="留空则回退中文名" />
          </div>

          <div class="modal-row">
            <div class="modal-field modal-field--inline">
              <label class="modal-label">排序</label>
              <input v-model.number="modalForm.sortOrder" type="number" class="modal-input modal-input--narrow" />
            </div>
            <label class="modal-check">
              <input v-model="modalForm.isActive" type="checkbox" /> 前台显示
            </label>
          </div>

          <div class="modal-actions">
            <button class="btn" @click="modalVisible = false">取消</button>
            <button class="btn btn--primary" :disabled="modalSaving" @click="saveModal">
              {{ modalSaving ? '保存中…' : '保存' }}
            </button>
          </div>
        </div>
      </div>
    </teleport>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

.catmgr-page {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: @sp-6;
}

.catmgr-block {
  background: @surface;
  border-radius: @radius-lg;
  border: 1px solid @border;
  box-shadow: @shadow-1;
  padding: @sp-5;
}

.catmgr-header {
  display: flex;
  align-items: center;
  gap: @sp-3;
  margin-bottom: @sp-4;

  &__title {
    margin: 0;
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
  }

  &__count {
    font-size: @fs-sm;
    color: @ink-3;
    margin-right: auto;
  }
}

.catmgr-loading {
  display: flex;
  justify-content: center;
  padding: @sp-8 0;
}

.admin-table-wrap {
  overflow-x: auto;
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;

  th {
    background: @surface-2;
    padding: 10px @sp-3;
    font-size: @fs-xs;
    font-weight: 600;
    color: @ink-3;
    text-transform: uppercase;
    border-bottom: 1px solid @border;
    white-space: nowrap;
  }

  td {
    padding: 10px @sp-3;
    font-size: @fs-sm;
    color: @ink-2;
    border-bottom: 1px solid @border;
    vertical-align: middle;
  }

  tr:last-child td {
    border-bottom: none;
  }

  .text-right { text-align: right; }
  .text-mono { font-family: @font-mono; color: @ink-3; font-size: 13px; }
}

.cell-strong {
  font-weight: 600;
  color: @ink-1;
}

.status-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: @radius-pill;
  font-size: 11px;
  font-weight: 500;

  &.is-on {
    background: fade(@success, 10%);
    color: @success;
  }
  &.is-off {
    background: @surface-2;
    color: @ink-3;
  }
}

.btn--danger {
  color: #C25A5A;
  &:hover {
    background: fade(#C25A5A, 8%);
  }
}

// ============================================================
// 弹窗
// ============================================================
.modal-mask {
  position: fixed;
  inset: 0;
  background: fade(#000, 45%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: @sp-4;
}

.modal-card {
  background: @surface;
  border-radius: @radius-lg;
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  padding: @sp-5;
  box-shadow: @shadow-2;
}

.modal-title {
  margin: 0 0 @sp-4;
  font-size: @fs-lg;
  font-weight: 700;
  color: @ink-1;
}

.modal-field {
  margin-bottom: @sp-3;

  &--inline {
    margin-bottom: 0;
  }
}

.modal-row {
  display: flex;
  align-items: flex-end;
  gap: @sp-4;
  margin-bottom: @sp-4;
}

.modal-label {
  display: block;
  font-size: @fs-sm;
  font-weight: 600;
  color: @ink-2;
  margin-bottom: 4px;
}

.modal-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid @border;
  border-radius: @radius;
  font-size: @fs-sm;
  color: @ink-1;
  background: @surface;

  &--narrow {
    width: 90px;
  }
}

.modal-check {
  display: flex;
  align-items: center;
  gap: @sp-2;
  font-size: @fs-sm;
  color: @ink-2;
  padding-bottom: 8px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: @sp-3;
  margin-top: @sp-5;
}

.required { color: #C25A5A; }
</style>