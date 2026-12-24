<!-- app/pages/petadm/edit.vue -->
<script setup lang="ts">
import { showToast } from 'vant'
import { MdEditor } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import { buildFilename, uploadToOss } from '~/utils/upload'
import type { AuthUser } from '~/types/auth'
import { useI18n } from '~/composables/useI18n'

const { t } = useI18n()
const { $api } = useNuxtApp()
const route = useRoute()
const router = useRouter()

const user = useState<AuthUser | null>('auth:user', () => null)
const isAdmin = computed(() => !!user.value && user.value.isAdmin)

// ============================================================
// 状态
// ============================================================
const articleId = computed(() => Number(route.query.id) || null)
const isEditing = computed(() => !!articleId.value)

const form = reactive({
  title: '',
  imageUrl: '',
  content: '',
  slug: '',
  isPublished: 1, // 1=发布 0=草稿
  categoryId: 1, // 所属分类（仅用于联动过滤主题下拉，提交时不传）
  topicId: 1, // 主题（决定所属分类），默认 general
})

const loading = ref(false)
const submitting = ref(false)

// ============================================================
// 关联宠物（SEO 内链，手工绑定，上限 6 只）
// ============================================================
const MAX_RELATED_PETS = 6

interface BoundPet {
  id: number
  slug?: string
  name: string
  species?: string
  avatarUrl?: string
}

const relatedPets = ref<BoundPet[]>([])
const petSearchName = ref('')
const petSearchResults = ref<BoundPet[]>([])
const petSearching = ref(false)
// 回显失败时置 true，保存时跳过 PUT，避免误清空已有绑定
const relatedLoadFailed = ref(false)

function isPetBound(id: number) {
  return relatedPets.value.some((p) => p.id === id)
}

function addRelatedPet(pet: BoundPet) {
  if (isPetBound(pet.id)) return
  if (relatedPets.value.length >= MAX_RELATED_PETS) {
    showToast(`最多绑定 ${MAX_RELATED_PETS} 只宠物`)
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

// ============================================================
// 分类 / 主题下拉选项（后台 GET /api/articles/admin/categories 与 /admin/topics）
// ============================================================
interface I18nNames {
  zh?: string
  en?: string
  es?: string
}

interface TopicOption {
  id: number
  categoryId: number
  slug: string
  names: I18nNames
}

interface CategoryOption {
  id: number
  slug: string
  names: I18nNames
  isActive: number
}

const topicOptions = ref<TopicOption[]>([])
const categoryOptions = ref<CategoryOption[]>([])

// 当前分类下的启用主题（中文显示）
const topicOptionsForCategory = computed(() =>
  topicOptions.value.filter((tp) => tp.categoryId === form.categoryId)
)

// 分类中文名（找不到时回退英文/西语）
function categoryNameOf(cid: number): string {
  const c = categoryOptions.value.find((x) => x.id === cid)
  return c?.names?.zh || c?.names?.en || c?.names?.es || `#${cid}`
}

// 切换分类时，自动把主题重置为该分类下第一个启用主题
watch(
  () => form.categoryId,
  (cid) => {
    const first = topicOptions.value.find((tp) => tp.categoryId === cid)
    form.topicId = first?.id ?? 1
  }
)

// ============================================================
// 初始化：编辑模式回填数据
// ============================================================
onMounted(async () => {
  if (!isAdmin.value) return

  // 并行拉取分类 + 启用主题（两个下拉都需要）
  try {
    const [catsRes, topicsRes] = await Promise.all([
      $api<{ items: CategoryOption[] }>('/api/articles/admin/categories'),
      $api<{ items: TopicOption[] }>('/api/articles/admin/topics'),
    ])
    // 分类下拉只保留启用中的
    categoryOptions.value = (catsRes.items || []).filter((c) => c.isActive === 1)
    topicOptions.value = topicsRes.items || []
  } catch (err) {
    console.error('加载分类/主题列表失败:', err)
  }

  if (isEditing.value) {
    loading.value = true
    try {
      const res = await $api<{
        title: string
        imageUrl: string
        content: string
        slug: string
        isPublished: number
        topicId?: number
      }>(`/api/articles/admin/${articleId.value}`)
      
      form.title = res.title
      form.imageUrl = res.imageUrl
      form.content = res.content
      form.isPublished = res.isPublished
      form.slug = res.slug
      form.topicId = res.topicId || 1
      // 由主题反推所属分类，让分类下拉正确回显
      const owner = topicOptions.value.find((tp) => tp.id === form.topicId)
      if (owner) form.categoryId = owner.categoryId
    } catch (err: any) {
      showToast(err?.data?.error || '加载文章失败')
      router.push('/petadm')
    } finally {
      loading.value = false
    }

    // 回显已绑定的关联宠物（失败不阻塞编辑，仅标记避免误清空）
    try {
      const res = await $api<{ items: BoundPet[] }>(
        `/api/articles/admin/${articleId.value}/related-pets`
      )
      relatedPets.value = res.items || []
    } catch (err) {
      relatedLoadFailed.value = true
      console.error('加载关联宠物失败:', err)
    }
  }
})

// ============================================================
// 图片上传 (对接 md-editor-v3 的 onUploadImg)
// ============================================================
async function handleUploadImg(
  files: Array<File>,
  callback: (urls: Array<string>) => void
) {
  const urls: string[] = []
  for (const file of files) {
    try {
      const filename = buildFilename(file.name.split('.').pop() || 'jpg')
      const { url } = await uploadToOss(file, filename, { fdir: 'pet_articles' })
      urls.push(url)
    } catch (err) {
      showToast('图片上传失败，请重试')
    }
  }
  callback(urls)
}

// ============================================================
// 提交保存
// ============================================================
function generateSlugFromTitle(title: string): string {
  const baseSlug = title
    .toLowerCase()
    .trim()
    .replace(/[&]/g, ' and ')          // & 替换为 and
    .replace(/[^a-z0-9\s\-]/g, '')     // 去除中文和特殊字符
    .replace(/\s+/g, '-')              // 空格转连字符
    .replace(/-+/g, '-')               // 多个连字符合并
    .replace(/^-|-$/g, '')             // 去掉首尾连字符
  
  return baseSlug || `article-${Date.now()}`
}

async function handleSubmit() {
  if (!form.title.trim()) {
    showToast('请填写文章标题')
    return
  }
  if (!form.content.trim()) {
    showToast('请填写文章内容')
    return
  }

  submitting.value = true
  try {
    let finalSlug = form.slug.trim()
    
    if (!finalSlug) {
      finalSlug = generateSlugFromTitle(form.title)
    }

    const payload = {
      title: form.title.trim(),
      imageUrl: form.imageUrl.trim(),
      content: form.content,
      slug: finalSlug,
      isPublished: form.isPublished,
      topicId: form.topicId,
    }

    if (isEditing.value) {
      await $api(`/api/articles/${articleId.value}`, {
        method: 'PATCH',
        body: payload,
      })
      // 同步保存关联宠物（回显失败时跳过，避免误清空已有绑定）
      if (!relatedLoadFailed.value) {
        await $api(`/api/articles/admin/${articleId.value}/related-pets`, {
          method: 'PUT',
          body: { petIds: relatedPets.value.map((p) => p.id) },
        })
      }
      showToast({ type: 'success', message: '文章已更新' })
    } else {
      const created = await $api<{ id: number }>('/api/articles', {
        method: 'POST',
        body: payload,
      })
      // 新文章仅在管理员已添加关联宠物时才写绑定表
      if (relatedPets.value.length > 0 && created.id) {
        await $api(`/api/articles/admin/${created.id}/related-pets`, {
          method: 'PUT',
          body: { petIds: relatedPets.value.map((p) => p.id) },
        })
      }
      showToast({ type: 'success', message: '文章已发布' })
    }
    router.push('/petadm')
  } catch (err: any) {
    showToast(err?.data?.error || '保存失败，请重试')
  } finally {
    submitting.value = false
  }
}

// ============================================================
// SEO
// ============================================================
useHead({
  title: isEditing.value ? '编辑文章' : '新建文章',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})
</script>

<template>
  <div v-if="!isAdmin" class="forbidden-view container">
    <van-icon name="warning-o" size="48" color="#C25A5A" />
    <h1>403 Forbidden</h1>
    <p>您没有权限访问此页面。</p>
    <NuxtLink to="/" class="btn btn--primary mt-4">返回首页</NuxtLink>
  </div>

  <div v-else class="admin-edit-page">
    <!-- 顶部操作栏 -->
    <header class="edit-header container">
      <div class="edit-header__left">
        <NuxtLink to="/petadm" class="btn btn--sm btn--ghost">
          <van-icon name="arrow-left" /> 返回列表
        </NuxtLink>
        <h1 class="edit-header__title">
          {{ isEditing ? '编辑文章' : '新建文章' }}
        </h1>
      </div>
      <div class="edit-header__right">
        <button
          type="button"
          class="btn btn--lg"
          :disabled="submitting"
          @click="handleSubmit"
        >
          {{ submitting ? '保存中...' : '保存文章' }}
        </button>
      </div>
    </header>

    <!-- 表单主体 -->
    <main class="edit-main container">
      <div v-if="loading" class="loading-state">
        <van-loading type="spinner" color="#A66039" />
        <p>加载文章数据...</p>
      </div>

      <div v-else class="edit-form">
        <!-- 左侧：基础信息 -->
        <aside class="edit-sidebar">
          <div class="field">
            <label class="field__label">标题 <span class="required">*</span></label>
            <input
              v-model="form.title"
              type="text"
              class="input"
              placeholder="输入文章标题"
              maxlength="200"
            />
          </div>

          <div class="field">
            <label class="field__label">所属分类 <span class="required">*</span></label>
            <select v-model="form.categoryId" class="input">
              <option v-for="c in categoryOptions" :key="c.id" :value="c.id">
                {{ c.names?.zh || c.names?.en || c.names?.es }}
              </option>
            </select>
            <p class="field__hint">先选择分类，再从该分类下挑选主题。</p>
          </div>

          <div class="field">
            <label class="field__label">所属主题 <span class="required">*</span></label>
            <select v-model="form.topicId" class="input">
              <option v-for="tp in topicOptionsForCategory" :key="tp.id" :value="tp.id">
                {{ tp.names?.zh || tp.names?.en || tp.names?.es }}
              </option>
            </select>
            <p class="field__hint">主题决定所属分类；未选择时默认归入“全部文章”。</p>
          </div>

          <div class="field">
            <label class="field__label">URL Slug (可选)</label>
            <input
              v-model="form.slug"
              type="text"
              class="input"
              placeholder="例如: my-love-dog"
              maxlength="80"
            />
            <p class="field__hint">留空将根据标题自动生成，单词之间使用连字符 - 分隔。</p>
          </div>

          <div class="field">
            <label class="field__label">封面图</label>
            <div class="cover-upload">
              <img v-if="form.imageUrl" :src="form.imageUrl" alt="cover" class="cover-img" />
              <div v-else class="cover-empty">
                <van-icon name="photograph" size="24" />
                <span>暂无封面</span>
              </div>
              <input
                type="file"
                accept="image/*"
                class="cover-input"
                @change="async (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0]
                  if (!file) return
                  try {
                    const filename = buildFilename(file.name.split('.').pop() || 'jpg')
                    const { url } = await uploadToOss(file, filename, { fdir: 'pet_articles' })
                    form.imageUrl = url
                  } catch { showToast('封面上传失败') }
                }"
              />
            </div>
          </div>

          <div class="field">
            <label class="field__label">发布状态</label>
            <div class="radio-group">
              <label class="radio" :class="{ 'is-active': form.isPublished === 1 }">
                <input v-model="form.isPublished" type="radio" :value="1" />
                立即发布
              </label>
              <label class="radio" :class="{ 'is-active': form.isPublished === 0 }">
                <input v-model="form.isPublished" type="radio" :value="0" />
                存为草稿
              </label>
            </div>
          </div>

          <!-- 关联宠物：SEO 内链，最多 6 只，列表顺序即详情页展示顺序 -->
          <div class="field">
            <label class="field__label">
              关联宠物 <span class="field__count">{{ relatedPets.length }}/{{ MAX_RELATED_PETS }}</span>
            </label>
            <div class="pet-picker">
              <input
                v-model="petSearchName"
                type="text"
                class="input"
                placeholder="输入宠物名搜索"
                @keyup.enter="searchPets"
              />
              <button type="button" class="btn btn--sm" :disabled="petSearching" @click="searchPets">
                {{ petSearching ? '...' : '搜索' }}
              </button>
            </div>

            <!-- 搜索结果 -->
            <ul v-if="petSearchResults.length" class="pet-search-results">
              <li v-for="p in petSearchResults" :key="p.id">
                <span class="pet-search-results__name">{{ p.name }}（{{ p.species || 'pet' }}）</span>
                <button
                  type="button"
                  class="btn btn--sm"
                  :disabled="isPetBound(p.id)"
                  @click="addRelatedPet(p)"
                >
                  {{ isPetBound(p.id) ? '已添加' : '添加' }}
                </button>
              </li>
            </ul>

            <!-- 已绑定列表 -->
            <ul v-if="relatedPets.length" class="related-pet-list">
              <li v-for="(p, index) in relatedPets" :key="p.id" class="related-pet-item">
                <img v-if="p.avatarUrl" :src="p.avatarUrl" class="related-pet-item__avatar" alt="" />
                <span class="related-pet-item__name">{{ p.name }}</span>
                <span class="related-pet-item__ops">
                  <button type="button" :disabled="index === 0" title="上移" @click="moveRelatedPet(index, -1)">↑</button>
                  <button type="button" :disabled="index === relatedPets.length - 1" title="下移" @click="moveRelatedPet(index, 1)">↓</button>
                  <button type="button" class="is-danger" title="移除" @click="removeRelatedPet(p.id)">✕</button>
                </span>
              </li>
            </ul>
            <p class="field__hint">最多绑定 {{ MAX_RELATED_PETS }} 只，按此顺序展示在文章详情页；留空则自动按热度推荐公开宠物。</p>
          </div>
        </aside>

        <!-- 右侧：Markdown 编辑器 -->
        <div class="edit-content">
          <MdEditor
            v-model="form.content"
            :on-upload-img="handleUploadImg"
            :preview="true"
            :toolbars-exclude="['github', 'save']"
            placeholder="开始撰写文章..."
            style="height: calc(100vh - 180px); border-radius: 8px;"
          />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

.forbidden-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: @sp-8 0;
  text-align: center;
  min-height: 60vh;
  h1 { font-size: @fs-xl; color: @ink-1; margin: @sp-3 0 @sp-1; }
  p { color: @ink-3; margin-bottom: @sp-4; }
}

.admin-edit-page {
  background: #f7f8fa;
  min-height: calc(100vh - 64px);
  padding-bottom: @sp-6;
}

.edit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: @sp-4 0;

  &__left {
    display: flex;
    align-items: center;
    gap: @sp-3;
  }

  &__title {
    margin: 0;
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
  }
}

.edit-main {
  display: flex;
  flex-direction: column;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: @sp-8;
  color: @ink-3;
  p { margin-top: @sp-3; }
}

.edit-form {
  display: flex;
  gap: @sp-5;
  align-items: flex-start;

  @media (max-width: @bp-md) {
    flex-direction: column;
  }
}

.edit-sidebar {
  width: 280px;
  flex-shrink: 0;
  background: @surface;
  padding: @sp-4;
  border-radius: @radius-lg;
  border: 1px solid @border;
  display: flex;
  flex-direction: column;
  gap: @sp-4;

  @media (max-width: @bp-md) {
    width: 100%;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: @sp-1;

  &__label {
    font-size: @fs-sm;
    font-weight: 500;
    color: @ink-2;
  }

  &__hint {
    font-size: @fs-xs;
    color: @ink-3;
    margin: 0;
  }

  .required { color: @danger; }
}

.cover-upload {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: @surface-2;
  border: 1px dashed @border-strong;
  border-radius: @radius;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover { border-color: @accent; }

  .cover-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .cover-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    color: @ink-3;
    font-size: @fs-xs;
  }

  .cover-input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
}

.radio-group {
  display: flex;
  gap: @sp-2;
}

.radio {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border: 1px solid @border;
  border-radius: @radius-sm;
  font-size: @fs-sm;
  color: @ink-2;
  cursor: pointer;
  transition: all 0.2s;

  input { display: none; }

  &.is-active {
    border-color: @accent;
    background: @accent-soft;
    color: @accent;
    font-weight: 500;
  }
}

.edit-content {
  flex: 1;
  min-width: 0;
  background: @surface;
  border-radius: @radius-lg;
  border: 1px solid @border;
  overflow: hidden;

  :deep(.md-editor) {
    border: none;
    background: @surface;
  }
}

// ============================================================
// 关联宠物选择器
// ============================================================
.field__count {
  font-weight: 400;
  color: @ink-3;
  font-family: @font-mono;
  font-size: @fs-xs;
  margin-left: @sp-1;
}

.pet-picker {
  display: flex;
  gap: @sp-2;

  .input { flex: 1; min-width: 0; }
}

.pet-search-results {
  list-style: none;
  margin: @sp-2 0 0;
  padding: 0;
  border: 1px solid @border;
  border-radius: @radius-sm;
  max-height: 180px;
  overflow-y: auto;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: @sp-2;
    padding: @sp-1 @sp-2;
    font-size: @fs-sm;

    & + li { border-top: 1px dashed @border; }
  }

  &__name { color: @ink-2; }
}

.related-pet-list {
  list-style: none;
  margin: @sp-2 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: @sp-1;
}

.related-pet-item {
  display: flex;
  align-items: center;
  gap: @sp-2;
  padding: @sp-1 @sp-2;
  background: @surface-2;
  border-radius: @radius-sm;

  &__avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    object-fit: cover;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: @fs-sm;
    color: @ink-1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__ops {
    display: inline-flex;
    gap: 2px;

    button {
      border: none;
      background: none;
      color: @ink-3;
      cursor: pointer;
      padding: 2px 6px;
      font-size: 12px;
      border-radius: @radius-sm;

      &:hover:not(:disabled) { background: @border; color: @ink-1; }
      &:disabled { opacity: 0.4; cursor: default; }
      &.is-danger { color: @danger; }
    }
  }
}
</style>