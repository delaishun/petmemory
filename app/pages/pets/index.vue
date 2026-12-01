<!-- app/pages/pets/index.vue -->
<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

// ============================================================
// 国际化
// ============================================================
const { t } = useI18n()

// ============================================================
// 类型
// ============================================================

interface OwnerBrief {
  id: number
  nickname: string
  avatarUrl: string | null
  isVip?: boolean
  isLifetimeVip?: boolean     // 👈 必须补上
  vipExpiresAt?: string | null // 👈 必须补上
}

interface PetListItem {
  id: number
  slug: string
  name: string
  species: string
  breed: string
  birthday: string | null
  leaveDate: string | null   // 👈 新增：传给 PetCard 用于忌日特效
  avatarUrl: string
  updatedAt: string
  owner: OwnerBrief
}

interface PetListPage {
  items: PetListItem[]
  total: number
}

// ============================================================
// 搜索状态
// ============================================================
const searchInput = ref('')          // 搜索框实时输入
const searchQuery = ref('')          // 实际生效的搜索词（触发请求）

// 防抖：停止输入 400ms 后触发
let debounceTimer: ReturnType<typeof setTimeout> | null = null
function onSearchInput(e: Event) {
  const val = (e.target as HTMLInputElement).value.trim()
  searchInput.value = val
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    if (val !== searchQuery.value) {
      searchQuery.value = val
    }
  }, 400)
}

function clearSearch() {
  searchInput.value = ''
  searchQuery.value = ''
  if (debounceTimer) clearTimeout(debounceTimer)
}

// ============================================================
// 数据获取与分页逻辑
// ============================================================

const { $api } = useNuxtApp()

const PAGE_SIZE = 20

// 构建带搜索参数的 query string
function buildQuery(offset: number): string {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) })
  if (searchQuery.value) params.set('name', searchQuery.value)
  return `/api/pets?${params.toString()}`
}

// 1. 使用 useAsyncData 获取首屏数据（searchQuery 变化自动重请求）
const { data: firstPage, pending, error: fetchError } = await useAsyncData<PetListPage>(
  () => `pets:list:first:${searchQuery.value}`,
  () => $api<PetListPage>(buildQuery(0)),
  { watch: [searchQuery] }
)

// 2. 用于存放"加载更多"的额外数据
const extraPets = ref<PetListItem[]>([])
const extraTotal = ref(0)

// 当 searchQuery 变化时，清空 extra 数据（useAsyncData 自动重请求）
watch(searchQuery, () => {
  extraPets.value = []
  extraTotal.value = 0
})

// 3. 组合所有宠物列表
const pets = computed(() => {
  const firstItems = firstPage.value?.items || []
  return [...firstItems, ...extraPets.value]
})

// 4. 组合总数量
const total = computed(() => {
  // 如果加载过更多，用最新的 total，否则用首屏的 total
  return extraTotal.value || firstPage.value?.total || 0
})

// 5. 是否有更多数据
const hasMore = computed(() => pets.value.length < total.value)

// 加载更多相关状态
const loadingMore = ref(false)
const loadMoreError = ref('')

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  if (!pets.value.length && total.value === 0) return

  loadingMore.value = true
  loadMoreError.value = ''

  try {
    const res = await $api<PetListPage>(buildQuery(pets.value.length))
    extraPets.value = [...extraPets.value, ...res.items]
    extraTotal.value = res.total
  } catch (err: any) {
    loadMoreError.value =
      err?.data?.error ||
      err?.data?.message ||
      err?.message ||
      `${t('common_load_failed')}，${t('common_retry_later')}`
  } finally {
    loadingMore.value = false
  }
}

// ============================================================
// 标题
// ============================================================

useSeoMeta({
  title: 'All Pet Memorials',
  description:
    'Browse all beloved pets remembered on PetMemory. Visit their memorial pages, leave messages, and share in their memory.',
  ogTitle: 'All Pet Memorials - PetMemory',
  ogDescription: 'Browse all beloved pets remembered on PetMemory.',
  ogImage: 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
  ogImageWidth: 1200,
  ogImageHeight: 600,
  ogType: 'website',
  ogUrl: 'https://petmemory.me/pets',
  twitterCard: 'summary_large_image',
  twitterTitle: 'All Pet Memorials - PetMemory',
  twitterDescription: 'Browse all beloved pets remembered on PetMemory.',
  twitterImage: 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
})
useHead({
  link: [
    { rel: 'canonical', href: 'https://petmemory.me/pets' }
  ]
})
</script>

<template>
  <div class="pets-page">
    <div class="container">
      <!-- 页头 -->
      <header class="pets-header">
        <h1 class="pets-header__title serif">{{ t('pets_title') }}</h1>
        <p class="pets-header__subtitle">
          <template v-if="!pending && searchQuery">
            '{{ searchQuery }}' — {{ t('pets_count_pre') }} <strong>{{ total }}</strong> {{ t('pets_count_suf') }}
          </template>
          <template v-else-if="!pending && total > 0">
            {{ t('pets_count_pre') }} <strong>{{ total }}</strong> {{ t('pets_count_suf') }}
          </template>
          <template v-else-if="!pending">
            {{ t('home_empty_pets') }}
          </template>
          <template v-else>&nbsp;</template>
        </p>
      </header>

      <!-- 搜索框 -->
      <div class="pets-search">
        <div class="pets-search__inner">
          <van-icon name="search" class="pets-search__icon" />
          <input
            type="search"
            class="pets-search__input"
            :value="searchInput"
            @input="onSearchInput"
            placeholder="Search pet names..."
            maxlength="50"
          />
          <button
            v-if="searchInput"
            type="button"
            class="pets-search__clear"
            @click="clearSearch"
            aria-label="Clear search"
          >
            <van-icon name="clear" />
          </button>
        </div>
      </div>

      <!-- 加载失败（首屏） -->
      <div v-if="fetchError" class="empty">
        <p class="empty__title">{{ t('common_load_failed') }}</p>
        <p class="empty__desc">{{ t('common_retry_later') }}</p>
      </div>

      <!-- 首屏骨架屏 👇 用 pending 替代 initialLoading -->
      <div v-else-if="pending" class="pet-grid">
        <div
          v-for="i in 4"
          :key="i"
          class="pet-card-skeleton"
        >
          <div class="skeleton pet-card-skeleton__avatar" />
          <div class="skeleton pet-card-skeleton__name" />
        </div>
      </div>

      <!-- 空状态（搜索无结果） -->
      <div v-else-if="searchQuery && pets.length === 0" class="empty">
        <p class="empty__title">No pets found for "{{ searchQuery }}"</p>
        <p class="empty__desc">Try a different name or <button type="button" class="pets-search__link" @click="clearSearch">clear search</button></p>
      </div>

      <!-- 空状态（全站无数据） -->
      <div v-else-if="pets.length === 0" class="empty">
        <p class="empty__title">{{ t('pets_empty') }}</p>
        <p class="empty__desc">{{ t('pets_empty_desc') }}</p>
        <NuxtLink to="/" class="btn btn--primary mt-4">{{ t('btn_back_home') }}</NuxtLink>
      </div>

      <!-- 宠物网格 -->
      <template v-else>
        <div class="pet-grid">
          <PetCard v-for="pet in pets" :key="pet.id" :pet="pet" />
        </div>

        <!-- 加载更多 -->
        <div class="pets-more">
          <template v-if="hasMore">
            <button
              type="button"
              class="btn btn--lg"
              :disabled="loadingMore"
              @click="loadMore"
            >
              {{ loadingMore ? t('pets_loading') : t('pets_load_more') }}
            </button>
            <p v-if="loadMoreError" class="pets-more__error">
              {{ loadMoreError }}
            </p>
          </template>

          <p v-else class="pets-more__end">{{ t('pets_no_more') }}</p>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// 页面骨架
// ============================================================
.pets-page {
  padding-bottom: @sp-8;
}

// ============================================================
// 页头
// ============================================================
.pets-header {
  text-align: center;
  padding: @sp-7 @sp-4 @sp-5;

  @media (max-width: @bp-sm) {
    padding: @sp-5 @sp-4 @sp-4;
  }

  &__title {
    margin: 0;
    font-size: @fs-2xl;
    font-weight: 700;
    color: @ink-1;
    letter-spacing: .04em;
  }

  &__subtitle {
    margin: @sp-3 0 0;
    font-size: @fs-sm;
    color: @ink-3;
    line-height: @lh-base;

    strong {
      color: @accent;
      font-weight: 700;
      margin: 0 2px;
    }
  }
}

// ============================================================
// 宠物网格 (仅保留网格布局)
// ============================================================
.pet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: @sp-5;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
    gap: @sp-4;
  }
}

// ============================================================
// 骨架屏 (保留在页面中，因为它是页面加载状态)
// ============================================================
.pet-card-skeleton {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: @sp-4;
  padding: @sp-5 @sp-4;
  min-height: 240px;
  background-color: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  pointer-events: none;

  &__avatar {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    flex-shrink: 0;
    margin-bottom: @sp-2;
  }

  &__name {
    width: 60%;
    height: 20px;
    border-radius: @radius-sm;
  }
}

// ============================================================
// 搜索框
// ============================================================
.pets-search {
  max-width: 480px;
  margin: 0 auto @sp-5;

  &__inner {
    position: relative;
    display: flex;
    align-items: center;
    background: @surface;
    border: 1px solid @border-strong;
    border-radius: @radius-lg;
    padding: 0 @sp-4;
    transition: border-color .15s ease, box-shadow .15s ease;

    &:focus-within {
      border-color: @accent;
      box-shadow: 0 0 0 3px @accent-soft;
    }
  }

  &__icon {
    color: @ink-3;
    font-size: 18px;
    margin-right: @sp-2;
    flex-shrink: 0;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 11px 0;
    font-size: @fs-sm;
    color: @ink-1;
    background: transparent;
    border: none;
    outline: none;

    &::placeholder { color: @ink-3; }
  }

  &__clear {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    background: @surface-2;
    border: none;
    border-radius: 50%;
    color: @ink-3;
    cursor: pointer;
    flex-shrink: 0;
    transition: color .15s ease, background .15s ease;

    &:hover { color: @ink-1; background: @border-strong; }
  }

  &__link {
    background: none;
    border: none;
    padding: 0;
    color: @link;
    cursor: pointer;
    text-decoration: underline;
    font: inherit;

    &:hover { color: @accent; }
  }
}

// ============================================================
// 加载更多区
// ============================================================
.pets-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: @sp-3;
  margin-top: @sp-7;
  padding-top: @sp-5;

  &__error {
    margin: 0;
    font-size: @fs-sm;
    color: @danger;
  }

  &__end {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-3;
    letter-spacing: .04em;

    &::before,
    &::after {
      content: '·';
      padding: 0 @sp-2;
      color: @border-strong;
    }
  }
}
</style>