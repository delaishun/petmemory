<!-- app/pages/petadm/pets/[id].vue -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { showToast } from 'vant'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from '~/composables/useI18n'
import { cropCenter } from '~/utils/oss-crop'

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const petId = Number(route.params.id)

const pet = ref<any>(null)
const loading = ref(false)
const updating = ref(false)

async function loadPet() {
  loading.value = true
  try {
    pet.value = await $api(`/api/pets/admin/${petId}`)
  } catch (err: any) {
    showToast(err?.data?.error || '加载失败')
    router.push('/petadm/pets')
  } finally {
    loading.value = false
  }
}

// 修改状态
async function updateStatus(newStatus: number) {
  if (updating.value || pet.value.status === newStatus) return
  updating.value = true
  try {
    await $api(`/api/pets/admin/${petId}/status`, {
      method: 'PATCH',
      body: { status: newStatus },
    })
    pet.value.status = newStatus
    showToast({ type: 'success', message: '状态已更新' })
  } catch (err: any) {
    showToast(err?.data?.error || '修改失败')
  } finally {
    updating.value = false
  }
}
// ============================================================
// 关联文章 / 关联宠物（SEO 内链手工绑定，上限 6，整体保存）
// ============================================================
const MAX_RELATED = 6

interface BoundArticle {
  id: number
  slug?: string
  title: string
  imageUrl?: string
}

interface BoundPet {
  id: number
  slug?: string
  name: string
  species?: string
  avatarUrl?: string
}

const relatedArticles = ref<BoundArticle[]>([])
const relatedPets = ref<BoundPet[]>([])
const articleSearchTitle = ref('')
const articleSearchResults = ref<BoundArticle[]>([])
const articleSearching = ref(false)
const petSearchName = ref('')
const petSearchResults = ref<BoundPet[]>([])
const petSearching = ref(false)
// 回显失败时置 true，保存时跳过 PUT，避免误清空已有绑定
const relatedLoadFailed = ref(false)
const savingRelations = ref(false)

// 回显接口可能返回裸数组，也可能返回 { items }，统一解包
function unwrapList<T>(res: { items?: T[] } | T[] | undefined): T[] {
  if (!res) return []
  if (Array.isArray(res)) return res
  return res.items || []
}

function isArticleBound(id: number) {
  return relatedArticles.value.some((a) => a.id === id)
}

function addRelatedArticle(article: BoundArticle) {
  if (isArticleBound(article.id)) return
  if (relatedArticles.value.length >= MAX_RELATED) {
    showToast(`最多绑定 ${MAX_RELATED} 篇文章`)
    return
  }
  relatedArticles.value.push(article)
}

function removeRelatedArticle(id: number) {
  relatedArticles.value = relatedArticles.value.filter((a) => a.id !== id)
}

function moveRelatedArticle(index: number, dir: -1 | 1) {
  const target = index + dir
  if (target < 0 || target >= relatedArticles.value.length) return
  const list = [...relatedArticles.value]
  ;[list[index], list[target]] = [list[target], list[index]]
  relatedArticles.value = list
}

// 后台文章列表接口无关键词参数，拉取最近 50 篇后按标题前端过滤
async function searchArticles() {
  const title = articleSearchTitle.value.trim()
  if (!title) {
    showToast('请输入文章标题关键词')
    return
  }
  articleSearching.value = true
  try {
    const res = await $api<{ items: BoundArticle[] }>('/api/articles/admin/list?limit=50&offset=0')
    const kw = title.toLowerCase()
    articleSearchResults.value = (res.items || [])
      .filter((a) => (a.title || '').toLowerCase().includes(kw))
      .slice(0, 10)
  } catch (err: any) {
    showToast(err?.data?.error || '搜索失败')
  } finally {
    articleSearching.value = false
  }
}

function isPetBound(id: number) {
  return relatedPets.value.some((p) => p.id === id)
}

function addRelatedPet(pet: BoundPet) {
  if (isPetBound(pet.id)) return
  if (relatedPets.value.length >= MAX_RELATED) {
    showToast(`最多绑定 ${MAX_RELATED} 只宠物`)
    return
  }
  relatedPets.value.push(pet)
}

function removeRelatedPet(id: number) {
  relatedPets.value = relatedPets.value.filter((p) => p.id !== id)
}

function moveRelatedPet(index: number, dir: -1 | 1) {
  const target = index + dir
  if (target < 0 || target >= relatedPets.value.length) return
  const list = [...relatedPets.value]
  ;[list[index], list[target]] = [list[target], list[index]]
  relatedPets.value = list
}

async function searchPets() {
  const name = petSearchName.value.trim()
  if (!name) {
    showToast('请输入宠物名字')
    return
  }
  petSearching.value = true
  try {
    petSearchResults.value = await $api<BoundPet[]>(
      `/api/pets/admin/search?name=${encodeURIComponent(name)}`
    )
  } catch (err: any) {
    showToast(err?.data?.error || '搜索失败')
  } finally {
    petSearching.value = false
  }
}

async function loadRelations() {
  try {
    const res = await $api<{ items?: BoundArticle[] } | BoundArticle[]>(
      `/api/pets/admin/${petId}/related-articles`
    )
    relatedArticles.value = unwrapList<BoundArticle>(res)
  } catch (err) {
    relatedLoadFailed.value = true
    console.error('加载关联文章失败:', err)
  }
  try {
    const res = await $api<{ items?: BoundPet[] } | BoundPet[]>(
      `/api/pets/admin/${petId}/related-pets`
    )
    relatedPets.value = unwrapList<BoundPet>(res)
  } catch (err) {
    relatedLoadFailed.value = true
    console.error('加载关联宠物失败:', err)
  }
}

async function saveRelations() {
  if (savingRelations.value) return
  if (relatedLoadFailed.value) {
    showToast('回显已绑定数据失败，为避免误清空，未执行保存')
    return
  }
  savingRelations.value = true
  try {
    await Promise.all([
      $api(`/api/pets/admin/${petId}/related-articles`, {
        method: 'PUT',
        body: { articleIds: relatedArticles.value.map((a) => a.id) },
      }),
      $api(`/api/pets/admin/${petId}/related-pets`, {
        method: 'PUT',
        body: { petIds: relatedPets.value.map((p) => p.id) },
      }),
    ])
    showToast({ type: 'success', message: '关联设置已保存' })
  } catch (err: any) {
    showToast(err?.data?.error || '保存失败，请重试')
  } finally {
    savingRelations.value = false
  }
}
onMounted(() => {
  loadPet()
  loadRelations()
})
</script>

<template>
  <div class="admin-pet-detail">
    <header class="admin-header">
      <div class="admin-header__left">
        <NuxtLink to="/petadm/pets" class="btn btn--sm btn--ghost">
          <van-icon name="arrow-left" /> 返回列表
        </NuxtLink>
        <h1 class="admin-header__page-title">宠物详情管理</h1>
      </div>
    </header>

    <div v-if="loading" class="admin-loading">
      <van-loading type="spinner" color="#A66039" />
    </div>

    <div v-else-if="pet" class="detail-card">
      <!-- 基础信息 -->
      <div class="pet-info">
        <img :src="cropCenter(pet.avatarUrl)" class="pet-avatar" />
        <div class="pet-text">
          <h2>{{ pet.name }} (ID: {{ pet.id }})</h2>
          <p>物种：{{ pet.species }} / {{ pet.breed || '未填' }}</p>
          <p>主人：{{ pet.owner.nickname }} (ID: {{ pet.owner.id }})</p>
        </div>
      </div>

      <div class="divider"></div>

      <!-- 状态管理 -->
      <div class="status-manage">
        <h3 class="section-title">状态设置</h3>
        <p class="section-desc">封禁后，宠物将从公共列表消失，且主人无法自行解除，无法在页面进行操作。</p>
        
        <div class="status-options">
          <button 
            class="status-btn" 
            :class="{ 'is-active': pet.status === 1 }"
            @click="updateStatus(1)"
            :disabled="updating"
          >
            <span class="dot is-green"></span> 正常
          </button>
          
          <button 
            class="status-btn" 
            :class="{ 'is-active': pet.status === 0 }"
            @click="updateStatus(0)"
            :disabled="updating"
          >
            <span class="dot is-gray"></span> 隐藏
          </button>

          <button 
            class="status-btn" 
            :class="{ 'is-active': pet.status === 2 }"
            @click="updateStatus(2)"
            :disabled="updating"
          >
            <span class="dot is-red"></span> 封禁
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- 关联文章（SEO 内链手工绑定，按顺序展示在该宠物的相关文章列表）     -->
    <!-- ============================================================ -->
    <div v-if="pet" class="detail-card relation-card">
      <h3 class="section-title">关联文章</h3>
      <p class="section-desc">
        绑定后，这些文章会优先出现在该宠物详情页的"相关文章"内链中（最多展示 6 篇）。
        不绑定则由系统按反向绑定 / 最新发布自动补齐。
      </p>

      <!-- 搜索添加 -->
      <div class="search-row">
        <input
          v-model="articleSearchTitle"
          class="input"
          placeholder="输入文章标题关键词"
          @keyup.enter="searchArticles"
        />
        <button class="btn-primary" :disabled="articleSearching" @click="searchArticles">
          {{ articleSearching ? '搜索中…' : '搜索' }}
        </button>
      </div>

      <div v-if="articleSearchResults.length" class="search-results">
        <div v-for="a in articleSearchResults" :key="a.id" class="search-item">
          <span class="search-item__title">{{ a.title }}</span>
          <button
            class="btn-small"
            :disabled="isArticleBound(a.id)"
            @click="addRelatedArticle(a)"
          >
            {{ isArticleBound(a.id) ? '已绑定' : '添加' }}
          </button>
        </div>
      </div>

      <!-- 已绑定列表 -->
      <div v-if="relatedArticles.length" class="bound-list">
        <div v-for="(a, i) in relatedArticles" :key="a.id" class="bound-item">
          <span class="bound-item__title">{{ a.title }}</span>
          <span class="bound-item__ops">
            <button class="op-btn" :disabled="i === 0" @click="moveRelatedArticle(i, -1)">↑</button>
            <button
              class="op-btn"
              :disabled="i === relatedArticles.length - 1"
              @click="moveRelatedArticle(i, 1)"
            >↓</button>
            <button class="op-btn op-btn--danger" @click="removeRelatedArticle(a.id)">✕</button>
          </span>
        </div>
      </div>
      <p v-else class="empty-hint">暂未绑定文章</p>
    </div>

    <!-- ============================================================ -->
    <!-- 关联宠物（SEO 内链手工绑定）                                    -->
    <!-- ============================================================ -->
    <div v-if="pet" class="detail-card relation-card">
      <h3 class="section-title">关联宠物</h3>
      <p class="section-desc">
        绑定后，这些宠物会优先出现在该宠物详情页的"相关宠物"内链中（最多展示 6 只）。
        不绑定则由系统按反向绑定 / 同主人 / 同品种 / 热度自动补齐。
      </p>

      <div class="search-row">
        <input
          v-model="petSearchName"
          class="input"
          placeholder="输入宠物名字搜索"
          @keyup.enter="searchPets"
        />
        <button class="btn-primary" :disabled="petSearching" @click="searchPets">
          {{ petSearching ? '搜索中…' : '搜索' }}
        </button>
      </div>

      <div v-if="petSearchResults.length" class="search-results">
        <div v-for="p in petSearchResults" :key="p.id" class="search-item">
          <span class="search-item__title">{{ p.name }}（#{{ p.id }}）</span>
          <button
            class="btn-small"
            :disabled="isPetBound(p.id)"
            @click="addRelatedPet(p)"
          >
            {{ isPetBound(p.id) ? '已绑定' : '添加' }}
          </button>
        </div>
      </div>

      <div v-if="relatedPets.length" class="bound-list">
        <div v-for="(p, i) in relatedPets" :key="p.id" class="bound-item">
          <span class="bound-item__title">{{ p.name }}（#{{ p.id }}）</span>
          <span class="bound-item__ops">
            <button class="op-btn" :disabled="i === 0" @click="moveRelatedPet(i, -1)">↑</button>
            <button
              class="op-btn"
              :disabled="i === relatedPets.length - 1"
              @click="moveRelatedPet(i, 1)"
            >↓</button>
            <button class="op-btn op-btn--danger" @click="removeRelatedPet(p.id)">✕</button>
          </span>
        </div>
      </div>
      <p v-else class="empty-hint">暂未绑定宠物</p>
    </div>

    <!-- 保存按钮 -->
    <div v-if="pet" class="relation-save-bar">
      <button
        class="btn-primary btn-primary--lg"
        :disabled="savingRelations"
        @click="saveRelations"
      >
        {{ savingRelations ? '保存中…' : '保存关联设置' }}
      </button>
    </div>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

.admin-pet-detail {
  max-width: 800px;
}

.detail-card {
  background: @surface;
  border-radius: @radius-lg;
  border: 1px solid @border;
  padding: @sp-5;
  box-shadow: @shadow-1;
}

.pet-info {
  display: flex;
  align-items: center;
  gap: @sp-4;
  
  .pet-avatar {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid @border;
  }
  
  .pet-text h2 {
    margin: 0 0 8px;
    color: @ink-1;
  }
  
  .pet-text p {
    margin: 4px 0;
    color: @ink-2;
    font-size: @fs-sm;
  }
}

.divider {
  height: 1px;
  background: @border;
  margin: @sp-6 0;
}

.status-manage {
  .section-title {
    margin: 0 0 8px;
    font-size: @fs-lg;
    color: @ink-1;
  }
  
  .section-desc {
    color: @ink-3;
    font-size: @fs-sm;
    margin-bottom: @sp-4;
  }
}

.status-options {
  display: flex;
  gap: @sp-3;
}

.status-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: 1px solid @border;
  background: @surface;
  border-radius: @radius;
  cursor: pointer;
  font-size: @fs-base;
  transition: all 0.2s;

  &:hover {
    background: @surface-2;
  }

  &.is-active {
    border-color: @accent;
    background: @accent-soft;
    color: @accent;
    font-weight: 600;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    
    &.is-green { background: #5D8A66; }
    &.is-gray { background: #999; }
    &.is-red { background: @danger; }
  }
}
.relation-card {
  margin-top: @sp-5;

  .section-title {
    margin: 0 0 8px;
    font-size: @fs-lg;
    color: @ink-1;
  }

  .section-desc {
    color: @ink-3;
    font-size: @fs-sm;
    margin-bottom: @sp-4;
    line-height: 1.6;
  }
}

.search-row {
  display: flex;
  gap: @sp-2;
  margin-bottom: @sp-3;

  .input {
    flex: 1;
    padding: 8px 12px;
    border: 1px solid @border;
    border-radius: @radius;
    font-size: @fs-sm;
  }
}

.search-results {
  border: 1px solid @border;
  border-radius: @radius;
  margin-bottom: @sp-3;
  overflow: hidden;

  .search-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    border-bottom: 1px solid @border;
    font-size: @fs-sm;

    &:last-child { border-bottom: none; }

    &__title {
      color: @ink-1;
      flex: 1;
      margin-right: @sp-2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.btn-primary {
  padding: 8px 16px;
  border: none;
  border-radius: @radius;
  background: @accent;
  color: #fff;
  font-size: @fs-sm;
  cursor: pointer;
  white-space: nowrap;

  &:disabled { opacity: 0.6; cursor: not-allowed; }
  &--lg { padding: 10px 24px; font-size: @fs-base; }
}

.btn-small {
  padding: 4px 10px;
  border: 1px solid @accent;
  border-radius: @radius-sm;
  background: transparent;
  color: @accent;
  font-size: @fs-xs;
  cursor: pointer;

  &:disabled { opacity: 0.5; cursor: not-allowed; }
}

.bound-list {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .bound-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    background: @surface-2;
    border: 1px solid @border;
    border-radius: @radius;
    font-size: @fs-sm;

    &__title {
      color: @ink-1;
      flex: 1;
      margin-right: @sp-2;
    }

    &__ops {
      display: flex;
      gap: 4px;
    }
  }
}

.op-btn {
  width: 26px;
  height: 26px;
  border: 1px solid @border;
  border-radius: @radius-sm;
  background: @surface;
  cursor: pointer;
  font-size: 12px;
  line-height: 1;

  &:disabled { opacity: 0.4; cursor: not-allowed; }
  &--danger { color: @danger; border-color: @danger; }
}

.empty-hint {
  color: @ink-3;
  font-size: @fs-sm;
  text-align: center;
  padding: @sp-3;
}

.relation-save-bar {
  margin-top: @sp-5;
  display: flex;
  justify-content: center;
}</style>
