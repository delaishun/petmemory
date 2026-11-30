<!-- app/pages/bird-memorial.vue -->
<script setup lang="ts">
import type { AuthUser } from "~/types/auth";
import PetCard from "~/components/PetCard.vue";
import LoginModal from "~/components/LoginModal.vue";
import AddPetModal from "~/components/AddPetModal.vue";

interface BirdPet {
  id: number;
  slug: string;
  name: string;
  species: string;
  breed: string;
  birthday: string | null;
  leaveDate: string | null;
  avatarUrl: string;
  updatedAt: string;
  owner?: {
    id: number;
    nickname: string;
    avatarUrl: string | null;
    isVip?: boolean;
    isLifetimeVip?: boolean;
    vipExpiresAt?: string | null;
  };
}

const { t, locale } = useI18n();

const me = useState<AuthUser | null>("auth:user", () => null);
const loginModalVisible = ref(false);
const addPetModalVisible = ref(false);

const { $api } = useNuxtApp();

const PAGE_SIZE = 20;
const pets = ref<BirdPet[]>([]);
const totalCount = ref(0);
const loading = ref(false);
const initialPending = ref(true);
const hasMore = computed(() => pets.value.length < totalCount.value);

async function loadPets(offset = 0) {
  loading.value = true;
  try {
    const data = await $api<{ items: BirdPet[]; total: number }>(
      `/api/pets?species=bird&limit=${PAGE_SIZE}&offset=${offset}`
    );
    if (offset === 0) {
      pets.value = data.items || [];
    } else {
      pets.value.push(...(data.items || []));
    }
    totalCount.value = data.total || 0;
  } catch (e) {
    console.error("Failed to load bird memorial pets:", e);
    if (offset === 0) pets.value = [];
  } finally {
    loading.value = false;
    initialPending.value = false;
  }
}

await loadPets(0);

function handleLoadMore() {
  if (loading.value || !hasMore.value) return;
  loadPets(pets.value.length);
}

function handleAddPetClick() {
  if (!me.value) {
    loginModalVisible.value = true;
    return;
  }
  addPetModalVisible.value = true;
}

interface PetPublic {
  id: number;
  slug: string;
  [key: string]: any;
}

async function onPetCreated(pet: PetPublic) {
  try {
    const fresh = await $api<{ user: AuthUser | null }>("/api/auth/me");
    if (fresh.user) me.value = fresh.user;
  } catch {}
  await loadPets(0);
}

const SITE_URL = "https://www.petmemory.me";
const BANNER_IMAGE = "https://img.petmemory.me/pet_bgs/bird-memorial.jpg";

const PAGE_TITLE =
  "Bird Memorial & Online Bird Heaven - Remember Your Beloved Bird | PetMemory";
const PAGE_DESCRIPTION =
  "Create a free online bird memorial in our peaceful bird heaven. Share photos, write stories, send gifts, and cherish your beloved bird forever.";
const PAGE_KEYWORDS =
  "bird memorial, online bird heaven, bird remembrance, bird tribute, in memory of a bird, pet memorial for birds, bird memory, rainbow bridge birds";

useSeoMeta({
  title: () => PAGE_TITLE,
  description: () => PAGE_DESCRIPTION,
  robots: "index, follow, max-image-preview:large",
  ogTitle: () => PAGE_TITLE,
  ogDescription: () => PAGE_DESCRIPTION,
  ogImage: BANNER_IMAGE,
  ogImageWidth: 1600,
  ogImageHeight: 730,
  ogType: "website",
  ogUrl: SITE_URL + "/bird-memorial",
  twitterCard: "summary_large_image",
  twitterTitle: () => PAGE_TITLE,
  twitterDescription: () => PAGE_DESCRIPTION,
  twitterImage: BANNER_IMAGE,
});

useHead(() => {
  const webpageSchema = {
    "@type": "WebPage",
    name: PAGE_TITLE,
    url: SITE_URL + "/bird-memorial",
    description: PAGE_DESCRIPTION,
    keywords: PAGE_KEYWORDS,
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: BANNER_IMAGE,
      width: 1600,
      height: 730,
    },
    image: BANNER_IMAGE,
    inLanguage: locale.value,
  };

  return {
    link: [{ rel: "canonical", href: SITE_URL + "/bird-memorial" }],
    meta: [{ name: "keywords", content: PAGE_KEYWORDS }],
    script: [
      {
        type: "application/ld+json",
        innerHTML: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [webpageSchema],
        }),
      },
    ],
  };
});
</script>

<template>
  <div class="bird-memorial-page">
    <div class="container">
      <header class="bm-hero">
        <img
          :src="BANNER_IMAGE"
          :alt="t('bird_memorial_h1')"
          width="1600"
          height="730"
          fetchpriority="high"
          decoding="async"
          class="bm-hero__bg"
        />
        <h1 class="bm-hero__title">{{ t("bird_memorial_h1") }}</h1>
      </header>

      <section class="bm-subtitle">
        <p class="bm-subtitle__text">{{ t("bird_memorial_subtitle") }}</p>
      </section>

      <section class="bm-section">
        <div v-if="initialPending" class="pet-grid">
          <div v-for="i in 8" :key="i" class="pet-card pet-card--skeleton">
            <div class="skeleton pet-card__avatar-skeleton" />
            <div class="skeleton pet-card__name-skeleton" />
          </div>
        </div>

        <div v-else-if="pets.length" class="pet-grid">
          <PetCard v-for="pet in pets" :key="pet.id" :pet="pet" />
        </div>

        <div v-else class="bm-empty">
          <p>{{ t("bird_memorial_empty") }}</p>
        </div>

        <div v-if="pets.length && hasMore" class="bm-load-more-wrap">
          <button
            type="button"
            class="btn btn--ghost bm-load-more-btn"
            :disabled="loading"
            @click="handleLoadMore"
          >
            {{ loading ? t("bird_memorial_loading") : t("bird_memorial_load_more") }}
            <van-icon v-if="!loading" name="arrow" />
          </button>
        </div>
        <div v-else-if="pets.length && !hasMore && totalCount > 0" class="bm-end-tip">
          {{ t("bird_memorial_no_more") }}
        </div>
      </section>

      <section class="bm-bottom-text">
        <h2 class="bm-bottom-text__h2">{{ t("bird_memorial_bottom_h2") }}</h2>
      </section>

      <section class="bm-cta-section">
        <div class="bm-cta">
          <div class="bm-cta__info">
            <h3 class="bm-cta__title">{{ t("bird_memorial_cta") }}</h3>
            <p class="bm-cta__desc">{{ t("bird_memorial_cta_desc") }}</p>
          </div>
          <button
            type="button"
            class="btn btn--primary bm-cta__btn"
            @click="handleAddPetClick"
          >
            {{ t("bird_memorial_cta_btn") }}
            <van-icon name="arrow" />
          </button>
        </div>
      </section>
    </div>

    <LoginModal v-model="loginModalVisible" />
    <AddPetModal v-model="addPetModalVisible" @success="onPetCreated" />
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

.bird-memorial-page {
  padding-bottom: @sp-8;
}

.bm-hero {
  position: relative;
  text-align: center;
  padding: @sp-8 @sp-4 160px;
  min-height: 420px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  overflow: hidden;

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 80%;
    z-index: 0;
    pointer-events: none;
  }

  &::after {
    content: "";
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 100px;
    background: linear-gradient(to bottom, transparent, @paper);
    z-index: 0;
    pointer-events: none;
  }

  &__title {
    position: relative;
    z-index: 1;
    margin: 0;
    margin-top: -30px;
    font-size: 52px;
    font-family: "Comic Sans MS", "Chalkboard SE", "YouYuan", "PingFang SC", sans-serif;
    font-weight: 800;
    color: @ink-1;
    letter-spacing: 0.08em;
    text-shadow: 0 2px 10px rgba(255, 255, 255, 0.8), 0 1px 2px rgba(255, 255, 255, 0.9);

    @media (max-width: @bp-sm) {
      font-size: 40px;
    }
  }

  @media (max-width: @bp-sm) {
    min-height: 320px;
    padding: @sp-6 @sp-4 100px;

    .bm-hero__bg {
      object-position: center bottom;
    }
  }
}

.bm-subtitle {
  margin-top: @sp-6;
  text-align: center;

  &__text {
    max-width: 720px;
    margin: 0 auto;
    font-size: @fs-md;
    color: @ink-2;
    line-height: 1.8;

    @media (max-width: @bp-sm) {
      font-size: @fs-base;
      padding: 0 @sp-4;
    }
  }
}

.bm-section {
  margin-top: @sp-7;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  &:first-of-type {
    border-top: none;
    margin-top: @sp-5;
    padding-top: 0;
  }
}

.pet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: @sp-5;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
    gap: @sp-4;
  }
}

.pet-card--skeleton {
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

  .pet-card__avatar-skeleton {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    flex-shrink: 0;
    margin-bottom: @sp-2;
  }

  .pet-card__name-skeleton {
    width: 60%;
    height: 20px;
    border-radius: @radius-sm;
  }
}

.bm-empty {
  padding: @sp-7 @sp-4;
  text-align: center;
  color: @ink-3;
  font-size: @fs-sm;
  background: @surface-2;
  border-radius: @radius-lg;
  border: 1px dashed @border;

  p {
    margin: 0;
  }
}

.bm-load-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: @sp-6;
}

.bm-load-more-btn {
  display: inline-flex;
  align-items: center;
  gap: @sp-1;

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.bm-end-tip {
  text-align: center;
  margin-top: @sp-6;
  font-size: @fs-sm;
  color: @ink-3;
}

.bm-bottom-text {
  margin-top: @sp-8;
  padding: @sp-7 @sp-4;
  text-align: center;

  &__h2 {
    font-size: 28px;
    font-weight: 700;
    color: @ink-1;
    margin: 0;
    letter-spacing: 0.04em;

    @media (max-width: @bp-sm) {
      font-size: 22px;
    }
  }
}

.bm-cta-section {
  margin-top: @sp-4;
  padding-top: @sp-5;
  border-top: 1px solid @border;
}

.bm-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: @sp-5;
  padding: @sp-6 @sp-5;
  background: linear-gradient(135deg, @surface 0%, @surface-2 100%);
  border: 1px solid @border;
  border-radius: @radius-lg;
  box-shadow: @shadow-1;

  @media (max-width: @bp-sm) {
    flex-direction: column;
    gap: @sp-4;
    padding: @sp-5 @sp-4;
    text-align: center;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
    margin: 0 0 @sp-2;
  }

  &__desc {
    font-size: @fs-sm;
    color: @ink-3;
    margin: 0;
    line-height: 1.6;
  }

  &__btn {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: @sp-1;
  }
}
</style>