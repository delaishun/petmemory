<!-- app/pages/articles/index.vue -->
<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

// ============================================================
// 初始化与类型
// ============================================================
const { t, locale } = useI18n()
const { $api } = useNuxtApp()

const PER_TOPIC = 10

// ============================================================
// 类型：分类 → 主题 → 文章
// ============================================================
interface Names { zh?: string; en?: string; es?: string }

interface ArticleListItem {
  id: number
  slug: string
  title: string
  imageUrl: string
  createdAt: string
}

// 主题节点：后端 GET /api/articles?perTopic=10 返回的结构
interface TopicNode {
  id: number
  slug: string
  names: Names
  items: ArticleListItem[]
  total: number
  hasMore: boolean
}

interface CategoryNode {
  id: number
  slug: string
  names: Names
  topics: TopicNode[]
}

interface CategoriesResponse {
  categories: CategoryNode[]
}

// 后端 names 是 {zh,en,es}；前端 locale 是 en|es|cn，做一次映射
const NAME_KEY_MAP: Record<string, 'zh' | 'en' | 'es'> = { en: 'en', es: 'es', cn: 'zh' }
function localizeNames(names: Names): string {
  return names?.[NAME_KEY_MAP[locale.value]] || names?.en || names?.zh || ''
}

// ============================================================
// SSR 初始数据：一次性拿到 分类 → 主题 → 每主题前 10 篇
// ============================================================
const { data, pending } = await useAsyncData<CategoriesResponse>(
  'articles:tree',
  () => $api<CategoriesResponse>(`/api/articles?perTopic=${PER_TOPIC}`)
)

const categories = computed(() => data.value?.categories ?? [])

// 只展示有文章的主题；主题全部为空的分类也一并隐藏
const visibleCategories = computed(() =>
  categories.value
    .map((c) => ({ ...c, topics: c.topics.filter((tp) => tp.items.length > 0) }))
    .filter((c) => c.topics.length > 0)
)

// 全空：所有主题都没有文章时显示空状态
const isCompletelyEmpty = computed(
  () => !pending.value && visibleCategories.value.length === 0
)

// ============================================================
// 每个主题独立的“加载更多”（按主题调 /topics/:id/more）
// ============================================================
const loadingTopicIds = ref<number[]>([])

async function loadMore(topic: TopicNode) {
  if (loadingTopicIds.value.includes(topic.id) || !topic.hasMore) return
  loadingTopicIds.value.push(topic.id)
  try {
    const res = await $api<{ items: ArticleListItem[]; hasMore: boolean }>(
      `/api/articles/topics/${topic.id}/more`,
      { params: { offset: topic.items.length, limit: PER_TOPIC } }
    )
    // ref 内嵌套对象是响应式的，直接往 items 追加即可
    topic.items.push(...res.items)
    topic.hasMore = res.hasMore
  } catch (err) {
    console.error('加载更多文章失败:', err)
  } finally {
    loadingTopicIds.value = loadingTopicIds.value.filter((id) => id !== topic.id)
  }
}

// ============================================================
// 兜底图片
// ============================================================
const defaultArticleCover = 
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
       <rect width="800" height="450" fill="#F9F7F3"/>
       <path d="M400 225m-40 0a40 40 0 1 0 80 0a40 40 0 1 0 -80 0" fill="#E8E0D5"/>
       <path d="M330 310 C330 270 370 250 400 250 C430 250 470 270 470 310 Z" fill="#E8E0D5"/>
     </svg>`
  )

// ============================================================
// SEO
// ============================================================
useSeoMeta({
  title: 'Pet Memorial Articles & Guides',

  description:
    'Guides, stories, and resources about pet loss, remembrance, and creating meaningful memorials for your beloved companions.',

  ogTitle: 'Pet Memorial Articles & Guides - PetMemory',
  ogDescription:
    'Guides, stories, and resources about pet loss and remembrance.',
  ogImage: 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
  ogImageWidth: 1200,
  ogImageHeight: 600,
  ogType: 'website',
  ogUrl: 'https://petmemory.me/articles',

  twitterCard: 'summary_large_image',
  twitterTitle: 'Pet Memorial Articles & Guides - PetMemory',
  twitterDescription:
    'Guides, stories, and resources about pet loss and remembrance.',
  twitterImage: 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
})
useHead({
  link: [
    { rel: 'canonical', href: 'https://petmemory.me/articles' }
  ]
})
</script>

<template>
  <div class="page container section articles-page">
    <!-- 页面头部 -->
    <header class="page-header">
      <h1 class="page-title">{{ t('articles_title') }}</h1>
      <p class="page-desc">{{ t('article_page_desc') }}</p>
    </header>

    <!-- 👇 首屏加载中 -->
    <div v-if="pending" class="loading-state">
      <van-loading type="spinner" color="#A66039" size="32" />
    </div>

    <!-- 空状态 -->
    <div v-else-if="isCompletelyEmpty" class="empty-state">
      <van-icon name="notes-o" size="48" class="empty-icon" />
      <p>{{ t('article_empty') }}</p>
    </div>

    <!-- 分类 → 主题 → 文章 -->
    <template v-else>
      <section v-for="category in visibleCategories" :key="category.id" class="category-block">
        <h2 class="category-title">{{ localizeNames(category.names) }}</h2>

        <div v-for="topic in category.topics" :key="topic.id" class="topic-block">
          <h3 class="topic-title">{{ localizeNames(topic.names) }}</h3>

          <div class="article-grid">
            <NuxtLink
              v-for="item in topic.items"
              :key="item.id"
              :to="`/articles/${item.slug}`"
              class="article-card"
            >
              <div class="article-card__img-wrap">
                <OssImg
                  :src="item.imageUrl || defaultArticleCover"
                  :alt="item.title"
                  :width="600"
                  aspect-ratio="16/9"
                />
              </div>
              <div class="article-card__content">
                <h4 class="article-card__title">{{ item.title }}</h4>
                <div class="article-card__footer">
                  <time class="article-card__date">
                    {{ new Date(item.createdAt).toLocaleDateString() }}
                  </time>
                  <span class="article-card__read-more">
                    {{ t('article_read') }} <van-icon name="arrow" />
                  </span>
                </div>
              </div>
            </NuxtLink>
          </div>

          <!-- 主题级“更多”按钮：该主题文章超过 10 篇时显示 -->
          <div v-if="topic.hasMore" class="topic-more-wrap">
            <button
              type="button"
              class="btn btn--primary btn--sm"
              :disabled="loadingTopicIds.includes(topic.id)"
              @click="loadMore(topic)"
            >
              <van-loading
                v-if="loadingTopicIds.includes(topic.id)"
                size="14"
                color="#fff"
              />
              {{ t('article_topic_more') }}
            </button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// 页面骨架
// ============================================================
.articles-page {
  max-width: 1080px;
  margin: 0 auto;
  padding-top: @sp-6;
  padding-bottom: @sp-8;
  min-height: 80vh;
}

// ============================================================
// 头部
// ============================================================
.page-header {
  text-align: center;
  margin-bottom: @sp-7;
}

.page-title {
  font-family: @font-serif;
  font-size: @fs-2xl;
  font-weight: 700;
  color: @ink-1;
  margin: 0 0 @sp-2;
}

.page-desc {
  font-size: @fs-base;
  color: @ink-3;
  margin: 0;
}

// ============================================================
// 状态（加载中 / 空）
// ============================================================
.loading-state {
  text-align: center;
  padding: @sp-8 0;
}

.empty-state {
  text-align: center;
  padding: @sp-8 0;
  color: @ink-3;

  .empty-icon {
    color: @border-strong;
    margin-bottom: @sp-3;
  }
}

// ============================================================
// 网格列表
// ============================================================
.article-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: @sp-6 @sp-5;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
    gap: @sp-4;
  }
}

// ============================================================
// 文章卡片
// ============================================================
.article-card {
  display: flex;
  flex-direction: column;
  background: @surface;
  border-radius: @radius-lg;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  box-shadow: @shadow-1;
  transition: transform @dur-base ease, box-shadow @dur-base ease;

  &:hover {
    transform: translateY(-4px);
    box-shadow: @shadow-2;

    .article-card__img-wrap img {
      transform: scale(1.05);
    }
    
    .article-card__title {
      color: @accent;
    }
  }

  &__img-wrap {
    aspect-ratio: 16 / 9;
    background: @surface-2;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.4s @ease-out;
      display: block;
    }
  }

  &__content {
    padding: @sp-4;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  &__title {
    font-family: @font-serif;
    font-size: @fs-lg;
    font-weight: 600;
    color: @ink-1;
    margin: 0 0 @sp-3;
    line-height: 1.4;
    transition: color @dur-fast ease;
    .line-2();
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
    padding-top: @sp-2;
    border-top: 1px dashed @border;
  }

  &__date {
    font-size: @fs-xs;
    color: @ink-3;
    font-family: @font-mono;
  }

  &__read-more {
    font-size: @fs-xs;
    color: @accent;
    display: flex;
    align-items: center;
    gap: 2px;
  }
}

// ============================================================
// 分类 / 主题 标题
// ============================================================
.category-block {
  margin-bottom: @sp-8;
}

.category-title {
  font-family: @font-serif;
  font-size: @fs-xl;
  font-weight: 700;
  color: @ink-1;
  margin: 0 0 @sp-5;
  padding-bottom: @sp-2;
  border-bottom: 2px solid @accent;
  display: inline-block;
}

.topic-block {
  margin-bottom: @sp-6;
}

.topic-title {
  font-size: @fs-base;
  font-weight: 600;
  color: @ink-2;
  margin: 0 0 @sp-3;
  padding-left: @sp-2;
  border-left: 3px solid @accent;
}

.topic-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: @sp-5;
}
</style>