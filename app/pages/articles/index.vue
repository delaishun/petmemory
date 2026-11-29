<!-- app/pages/articles/index.vue -->
<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

// ============================================================
// 初始化与类型
// ============================================================
const { t } = useI18n()
const { $api } = useNuxtApp()

const PAGE_SIZE = 20

interface ArticleListItem {
  id: number
  slug: string
  title: string
  imageUrl: string
  createdAt: string
}

interface ArticleListResponse {
  items: ArticleListItem[]
  total: number
}

// ============================================================
// 数据获取与分页逻辑
// ============================================================
// 1. 初始获取第一页数据 (SSR)，解构出 pending 状态
const { data: initialData, pending } = await useAsyncData<ArticleListResponse>(
  'articles:list:first',
  () => $api<ArticleListResponse>(`/api/articles?limit=${PAGE_SIZE}&offset=0`)
)

// 2. 用于存放“加载更多”的额外数据
const extraItems = ref<ArticleListItem[]>([])
const extraTotal = ref(0)

// 3. 组合所有文章列表
const items = computed(() => {
  const firstItems = initialData.value?.items || []
  return [...firstItems, ...extraItems.value]
})

// 4. 组合总数量
const total = computed(() => {
  return extraTotal.value || initialData.value?.total || 0
})

// 加载更多相关状态
const loadingMore = ref(false)

// 5. 是否还有更多数据
const hasMore = computed(() => items.value.length < total.value)

// 加载更多
async function loadMore() {
  if (loadingMore.value || !hasMore.value) return

  loadingMore.value = true
  try {
    const res = await $api<ArticleListResponse>(
      `/api/articles?limit=${PAGE_SIZE}&offset=${items.value.length}`
    )
    // 追加数据（用 ref 追加，不修改 computed）
    extraItems.value = [...extraItems.value, ...res.items]
    extraTotal.value = res.total
  } catch (err: any) {
    // 可以在这里加一个 Toast 提示
    console.error('加载更多文章失败:', err)
  } finally {
    loadingMore.value = false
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
  ogUrl: 'https://www.petmemory.me/articles',

  twitterCard: 'summary_large_image',
  twitterTitle: 'Pet Memorial Articles & Guides - PetMemory',
  twitterDescription:
    'Guides, stories, and resources about pet loss and remembrance.',
  twitterImage: 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
})
useHead({
  link: [
    { rel: 'canonical', href: 'https://www.petmemory.me/articles' }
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
    <div v-else-if="items.length === 0" class="empty-state">
      <van-icon name="notes-o" size="48" class="empty-icon" />
      <p>{{ t('article_empty') }}</p>
    </div>

    <!-- 文章网格列表 -->
    <div v-else class="article-grid">
      <NuxtLink
        v-for="item in items"
        :key="item.id"
        :to="`/articles/${item.slug}`"
        class="article-card"
      >
        <div class="article-card__img-wrap">
          <!-- 👇 替换为 OssImg -->
          <OssImg 
            :src="item.imageUrl || defaultArticleCover" 
            :alt="item.title" 
            :width="600"
            aspect-ratio="16/9"
          />
        </div>
        <div class="article-card__content">
          <h2 class="article-card__title">{{ item.title }}</h2>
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

    <!-- 加载更多 -->
    <div v-if="hasMore" class="load-more-wrap">
      <button 
        type="button"
        class="btn btn--primary btn--lg" 
        :disabled="loadingMore" 
        @click="loadMore"
      >
        {{ loadingMore ? t('pets_loading') : t('article_load_more') }}
      </button>
    </div>
    
    <!-- 底部提示 -->
    <div v-else-if="items.length > 0" class="end-tip">
      - {{ t('article_end_tip') }} -
    </div>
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
// 加载更多
// ============================================================
.load-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: @sp-7;
}

.end-tip {
  text-align: center;
  margin-top: @sp-7;
  font-size: @fs-sm;
  color: @ink-3;
  letter-spacing: 0.1em;
}
</style>