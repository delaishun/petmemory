<!-- app/pages/index.vue -->
<script setup lang="ts">
import { showToast } from "vant";
import { useI18n } from "~/composables/useI18n";
import type { AuthUser } from "~/types/auth";
import { getPetUrl } from "~/utils/petUrl";
import VideoCoverCard from "~/components/VideoCoverCard.vue";
import VideoPlayerModal from "~/components/VideoPlayerModal.vue";
import AddPetModal from "~/components/AddPetModal.vue";

// ============================================================
// ����
// ============================================================

interface HomePet {
  id: number;
  slug: string;
  name: string;
  species: string;
  breed: string;
  birthday: string | null;
  leaveDate: string | null;
  avatarUrl: string;
  updatedAt: string;
  owner: {
    id: number;
    nickname: string;
    avatarUrl: string | null;
    isVip?: boolean;
    isLifetimeVip?: boolean; // ?? ���벹��
    vipExpiresAt?: string | null; // ?? ���벹��
  };
}

interface PetPublic {
  id: number
  slug: string
  [key: string]: any
}

interface HomeGift {
  id: number;
  createdAt: string;
  gift: {
    code: string;
    name: string;
    imageUrl: string;
    isVip?: boolean;
    bigImageUrl?: string;
  };
  pet: {
    id: number;
    slug: string;
    name: string;
    avatarUrl: string;
  };
  sender: {
    id: number | null;
    nickname: string;
    avatarUrl: string | null;
  };
}

interface HomeMessage {
  id: number;
  content: string;
  createdAt: string;
  pet: {
    id: number;
    slug: string;
    name: string;
    avatarUrl: string;
  };
  author: {
    id: number | null;
    nickname: string;
    avatarUrl: string | null;
  };
}

interface HomeArticle {
  id: number;
  slug: string;
  title: string;
  imageUrl: string;
  createdAt: string;
}

// ?? ��������Ƶ���Ͷ���
interface HomeVideo {
  id: number;
  videoUrl: string;
  aspectRatio: string;
  actionType: string;
  createdAt: string;
  videoStatus: number;
  pet: {
    id: number;
    name: string;
    slug: string;
    ownerId: number;
    avatarUrl: string;
  };
}

// ============================================================
// ���ʻ�
// ============================================================
const { t, locale } = useI18n();

// ============================================================
// ���ݣ������У�
// ============================================================

const { $api } = useNuxtApp();

const HOME_LIMIT = 8;
const ARTICLE_LIMIT = 4;

const { data: recentPets, pending: petsPending } = await useAsyncData<HomePet[]>(
  "home:pets",
  () => $api<HomePet[]>(`/api/home/pets?limit=${HOME_LIMIT}`)
);

const { data: recentGifts, pending: giftsPending } = await useAsyncData<HomeGift[]>(
  "home:gifts",
  () => $api<HomeGift[]>(`/api/home/gifts?limit=${HOME_LIMIT}`)
);

const { data: recentMessages, pending: messagesPending } = await useAsyncData<
  HomeMessage[]
>("home:messages", () => $api<HomeMessage[]>(`/api/home/messages?limit=${HOME_LIMIT}`));

const { data: recentArticles, pending: articlesPending } = await useAsyncData<{
  items: HomeArticle[];
  total: number;
}>("home:articles", () =>
  $api<{ items: HomeArticle[]; total: number }>(`/api/articles?limit=${ARTICLE_LIMIT}`)
);

const { data: videosData, pending: videosPending } = await useAsyncData<{ normal: HomeVideo[]; vip: HomeVideo[] }>(
  "home:videos",
  () => $api<{ normal: HomeVideo[]; vip: HomeVideo[] }>("/api/home/videos?limit=4")
)
const recentVideos = computed(() => videosData.value?.normal ?? [])
const vipVideos = computed(() => videosData.value?.vip ?? []);

// ============================================================
// ?? ��������ҳȨ��Ա�����
// ============================================================
const homeTiers = computed(() => [
  {
    id: "free",
    icon: "smile-o",
    title: t("tier_free_title"),
    features: [
      t("tier_free_f1"),
      t("tier_free_f2"),
      t("tier_free_f3"),
      t("tier_free_f4"),
      t("tier_free_f5"),
      t("tier_free_f6"),
      t("tier_free_f7"),
      t("tier_free_f8"),
      t("tier_free_f9"),
    ],
  },
  {
    id: "plus",
    icon: "✦",
    title: t("tier_plus_title"),
    price: "$9.9 / yr",
    features: [
      t("tier_plus_f1"),
      t("tier_plus_f2"),
      t("tier_plus_f3"),
      t("tier_plus_f4"),
      t("tier_plus_f5"),
      t("tier_plus_f6"),
      t("tier_plus_f7"),
      t("tier_plus_f8"),
    ],
  },
]);

// ============================================================
// ����ͼ������/�û�/���£�
// ============================================================

const defaultPetAvatar =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
       <rect width="120" height="120" fill="#F5EEE4"/>
       <circle cx="60" cy="52" r="22" fill="#DCD0BF"/>
       <path d="M20 110c0-22 18-36 40-36s40 14 40 36z" fill="#DCD0BF"/>
     </svg>`
  );

const defaultUserAvatar =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
       <rect width="40" height="40" fill="#F5EEE4"/>
       <circle cx="20" cy="16" r="7" fill="#DCD0BF"/>
       <path d="M6 40c0-8 6-12 14-12s14 4 14 12z" fill="#DCD0BF"/>
     </svg>`
  );

const defaultArticleCover =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
       <rect width="800" height="450" fill="#F9F7F3"/>
       <path d="M400 225m-40 0a40 40 0 1 0 80 0a40 40 0 1 0 -80 0" fill="#E8E0D5"/>
       <path d="M330 310 C330 270 370 250 400 250 C430 250 470 270 470 310 Z" fill="#E8E0D5"/>
     </svg>`
  );

// ============================================================
// ���ﵯ��
// ============================================================

const giftModalVisible = ref(false);
const currentGift = ref<HomeGift | null>(null);

function handleGiftClick(gift: HomeGift) {
  currentGift.value = gift;
  giftModalVisible.value = true;
}

// ============================================================
// �����ֻ� & ��¼����
// ============================================================
const me = useState<AuthUser | null>("auth:user", () => null);
const loginModalVisible = ref(false);
const customOrderModalVisible = ref(false);

function handleCustomOrder() {
  if (!me.value) {
    showToast(t("msg_please_login") || "���ȵ�¼");
    loginModalVisible.value = true;
    return;
  }
  customOrderModalVisible.value = true;
}

// ============================================================
// ������ס CTA
// ============================================================

const showAddPetBtn = computed(() => {
  if (!me.value) return true
  return (me.value.petCount ?? 0) === 0
})

const showVisitPetBtn = computed(() => {
  return !!me.value && (me.value.petCount ?? 0) > 0
})

const addPetModalVisible = ref(false)

function handleAddPetClick() {
  if (!me.value) {
    loginModalVisible.value = true
    return
  }
  addPetModalVisible.value = true
}

function handleVisitPetClick() {
  const user = me.value
  if (!user) return
  const url = getPetUrl({ name: user.firstPetName ?? undefined, slug: user.firstPetSlug ?? undefined })
  if (url) navigateTo(url)
}

async function onPetCreated(pet: PetPublic) {
  try {
    const fresh = await $api<{ user: AuthUser | null }>('/api/auth/me')
    if (fresh.user) me.value = fresh.user
  } catch {}
  await navigateTo(`/pets/${pet.slug ?? pet.id}`)
}

// ��Ƶ
// ?? ��Ƶ�����뵯������
const activeVideoModal = ref(false);
const activeVideo = ref<HomeVideo | null>(null);

function handlePlayVideo(video: HomeVideo) {
  activeVideo.value = video;
  activeVideoModal.value = true;
}

// ?? ǿ�������߼�
async function handleDownloadVideo(url: string, petName: string) {
  const loadingToast = showToast({
    type: "loading",
    message: t("downloading"),
    duration: 0,
    forbidClick: true,
  });

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Network error");
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `${petName}-memory.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
    loadingToast.close();
    showToast({ type: "success", message: t("download_success") });
  } catch (err) {
    console.error("Download failed:", err);
    loadingToast.close();
    showToast(t("download_failed"));
  }
}

function showVideoRuleDialog() {
  let msgHtml = `<div style="text-align:left; font-size:14px; line-height:1.9; padding: 6px 2px; color: #5D4737;">`;

  msgHtml += `<div style="background:#FFF5EB; border:1px solid #F5D7B8; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:13px; color:#A85A1A; line-height:1.6;">`;
  msgHtml += `<span style="font-size:15px;">⚠️</span> ${t("video_credits_not_purchasable")}`;
  msgHtml += `</div>`;

  msgHtml += `<p style="margin:0 0 10px 0; font-weight:600; color:#3B2E24;">${t("video_credits_ways_to_earn")}</p>`;

  msgHtml += `<ul style="padding:0; margin:0; list-style:none; display:flex; flex-direction:column; gap:10px;">`;
  msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">1</span><span>${t("video_credits_free")}</span></li>`;
  msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">2</span><span>${t("video_credits_plus")}</span></li>`;
  msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">3</span><span>${t("video_credits_gift")}</span></li>`;
  msgHtml += `</ul></div>`;

  showDialog({
    title: t("video_credits_how_to_get_title"),
    message: msgHtml,
    allowHtml: true,
    confirmButtonText: t("video_credits_confirm_btn"),
  });
}

// ============================================================
// ʱ���ʽ��
// ============================================================

function formatTime(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();

  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return t("time_just_now");
  if (diff < hour) return t("time_mins_ago", { n: Math.floor(diff / minute) });
  if (diff < day) return t("time_hours_ago", { n: Math.floor(diff / hour) });
  if (diff < 7 * day) return t("time_days_ago", { n: Math.floor(diff / day) });

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function formatFullTime(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${dd} ${hh}:${mm}`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

// ============================================================
// SEO����Ϊ��Ӧʽ��֧����Ӣ˫�
// ============================================================
const SITE_URL = "https://petmemory.me";
const PRIMARY_IMAGE = "https://img.petmemory.me/pet_bgs/og-cover.jpg";
const BANNER_IMAGE = "https://img.petmemory.me/pet_bgs/banner.jpg";

const HOME_DESCRIPTION =
  'PetMemory is a free online pet memorial platform. Create a virtual pet memorial page, honor your beloved companion with a pet tribute wall, and find comfort in a community of pet lovers. Remembering a pet has never been easier.';

const HOME_KEYWORDS =
  'pet memorial, virtual pet memorial, online pet memorial, create a pet memorial page, free pet memorial, pet tribute wall, remembering a pet, pet memory, in memory of a pet, pet remembrance, rainbow bridge';

useSeoMeta({
  title: () => 'Pet Memorial & Online Pet Memorial | PetMemory',
  description: () => HOME_DESCRIPTION,
  robots: 'index, follow, max-image-preview:large',
  ogTitle: () => 'PetMemory - Online Pet Memorial & Virtual Pet Sanctuary',
  ogDescription: () => HOME_DESCRIPTION,
  ogImage: PRIMARY_IMAGE,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogType: 'website',
  ogUrl: SITE_URL + '/',
  twitterCard: 'summary_large_image',
  twitterTitle: () => 'PetMemory - Online Pet Memorial & Virtual Pet Sanctuary',
  twitterDescription: () => HOME_DESCRIPTION,
  twitterImage: PRIMARY_IMAGE,
});

useHead(() => {
  const organizationSchema = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Pet Memory',
    alternateName: 'PetMemory',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: PRIMARY_IMAGE,
      width: 1200,
      height: 630,
    },
    description: 'A virtual pet memorial platform for honoring beloved companions.',
  };

  const websiteSchema = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'PetMemory',
    alternateName: 'Pet Memory',
    url: SITE_URL,
    description: HOME_DESCRIPTION,
    inLanguage: locale.value,
    publisher: { '@id': `${SITE_URL}/#organization` },
  };

  const webpageSchema = {
    '@type': 'WebPage',
    name: 'Pet Memorial & Online Pet Memorial | PetMemory',
    url: SITE_URL + '/',
    description: HOME_DESCRIPTION,
    keywords: HOME_KEYWORDS,
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: PRIMARY_IMAGE,
      width: 1200,
      height: 630,
    },
    image: PRIMARY_IMAGE,
    inLanguage: locale.value,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
  };

  const faqSchema = {
    '@type': 'FAQPage',
    '@id': `${SITE_URL}/#faq`,
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Is creating a pet memorial page free?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes, creating a pet memorial page on Pet Memory is completely free. You can create a tribute page, upload photos, leave messages, and send virtual gifts at no cost.',
        },
      },
      {
        '@type': 'Question',
        name: 'How do I create an online pet memorial?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Simply sign up for a free account, click "Add a Pet", and fill in your beloved companion\'s name, species, and a photo. Your free online pet memorial page will be ready instantly.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can friends leave messages on the pet tribute wall?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Absolutely. Anyone can visit your pet\'s memorial page and leave heartfelt messages on the pet tribute wall, send virtual gifts, and share their memories.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can I make a free memorial video for my pet?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes! Pet Memory offers a free memorial video generation feature. Upload at least one photo to your pet\'s album, and we will create a beautiful tribute video automatically.',
        },
      },
    ],
  };

  return {
    link: [{ rel: 'canonical', href: SITE_URL + '/' }],
    meta: [{ name: 'keywords', content: HOME_KEYWORDS }],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [organizationSchema, websiteSchema, webpageSchema, faqSchema],
        }),
      },
    ],
  };
});

// ============================================================
// ⭐️🌈 Emoji 随机飘屏动画（与宠物详情页礼物飘屏速率、时长相同）
// ============================================================
type EmojiParticle = {
  id: number;
  emoji: string;
  left: number;
  top: number;
  size: number;
};

const emojiPool = ['⭐️', '🌈'];
const config = useRuntimeConfig();
const giftAnimSpeed = Number(config.public.GIFT_ANIM_SPEED ?? 1);

const emojiParticles = ref<EmojiParticle[]>([]);
let emojiAnimTimer: ReturnType<typeof setInterval> | null = null;
let emojiParticleId = 0;

function stopEmojiAnim() {
  if (emojiAnimTimer) { clearInterval(emojiAnimTimer); emojiAnimTimer = null; }
  emojiParticles.value = [];
}

function spawnNextEmoji() {
  const particle: EmojiParticle = {
    id: emojiParticleId++,
    emoji: emojiPool[Math.floor(Math.random() * emojiPool.length)] ?? '⭐️',
    left: 5 + Math.random() * 85,
    top: 10 + Math.random() * 75,
    size: 22 + Math.random() * 12,
  };
  emojiParticles.value.push(particle);
  setTimeout(() => {
    emojiParticles.value = emojiParticles.value.filter(p => p.id !== particle.id);
  }, 4000);
}

function startEmojiAnim() {
  if (import.meta.server) return;
  stopEmojiAnim();
  const baseInterval = 2500;
  const interval = Math.max(400, baseInterval / giftAnimSpeed);
  spawnNextEmoji();
  emojiAnimTimer = setInterval(spawnNextEmoji, interval);
}

onMounted(() => { startEmojiAnim(); });
onBeforeUnmount(() => { stopEmojiAnim(); });
</script>

<template>
  <div class="home-page">
    <div
      v-if="emojiParticles.length"
      class="gift-float-layer"
      aria-hidden="true"
    >
      <span
        v-for="p in emojiParticles"
        :key="p.id"
        class="emoji-float-item"
        :style="{
          left: p.left + '%',
          top: p.top + '%',
          fontSize: p.size + 'px',
        }"
      >{{ p.emoji }}</span>
    </div>
    <div class="container">
      <!-- ������ӭ�� (Banner) -->
      <header class="home-hero">
        <img
          :src="BANNER_IMAGE"
          :alt="`${t('app_name')} - Virtual Pet Memorial and Online Sanctuary`"
          width="1200"
          height="630"
          fetchpriority="high"
          decoding="async"
          class="home-hero__bg"
        />
        <h1 class="home-hero__title">{{ t("home_hero_title") }}</h1>
        <p class="home-hero__subtitle">{{ t("home_hero_subtitle") }}</p>
      </header>

      <!-- ============================================ -->
      <!-- ������ס CTA��δ��¼ or �޳��                -->
      <!-- ============================================ -->
      <section v-if="showAddPetBtn" class="home-section home-section--cta">
        <div class="pet-cta">
          <div class="pet-cta__info">
            <h3 class="pet-cta__title">{{ t('home_add_pet_title') }}</h3>
            <p class="pet-cta__desc">{{ t('home_add_pet_desc') }}</p>
          </div>
          <button
            type="button"
            class="btn btn--primary pet-cta__btn"
            @click="handleAddPetClick"
          >
            {{ t('home_add_pet_cta') }}
            <van-icon name="arrow" />
          </button>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- �ݷó��� CTA���ѵ�¼���г��                  -->
      <!-- ============================================ -->
      <section v-else-if="showVisitPetBtn" class="home-section home-section--cta">
        <div class="pet-cta">
          <div class="pet-cta__info">
            <h3 class="pet-cta__title">{{ t('home_visit_pet_title') }}</h3>
            <p class="pet-cta__desc">{{ t('home_visit_pet_desc') }}</p>
          </div>
          <button
            type="button"
            class="btn btn--primary pet-cta__btn"
            @click="handleVisitPetClick"
          >
            <OssImg
              v-if="me?.firstPetAvatarUrl"
              class="pet-cta__btn-avatar"
              :src="me.firstPetAvatarUrl"
              :alt="me.firstPetName ?? ''"
              :width="24"
              :height="24"
              :crop="24"
              :lazy="false"
            />
            {{ t('home_visit_pet_cta') }}
            <van-icon name="arrow" />
          </button>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- ������ʵĳ���                                 -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="recent-memorials-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="recent-memorials-title" class="section-title__main">{{ t("home_recent_pets") }}</h2>
          </div>
          <NuxtLink to="/pets" class="section-title__more">{{
            t("home_all_pets")
          }}</NuxtLink>
        </div>

        <!-- ������ -->
        <div v-if="petsPending" class="pet-grid">
          <div v-for="i in 4" :key="i" class="pet-card pet-card--skeleton">
            <div class="skeleton pet-card__avatar-skeleton" />
            <div class="skeleton pet-card__name-skeleton" />
          </div>
        </div>

        <!-- ������ -->
        <div v-else-if="recentPets && recentPets.length" class="pet-grid">
          <PetCard v-for="pet in recentPets" :key="pet.id" :pet="pet" />
        </div>

        <!-- ��״̬ -->
        <div v-else class="home-section__empty">
          <p>{{ t("home_empty_pets") }}</p>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- ���ּ���ݵ�����                               -->
      <!-- ============================================ -->
      <nav class="species-nav" aria-label="Memorial navigation">
        <div class="species-nav__list">
          <NuxtLink
            to="/dog-memorial"
            class="species-nav__card species-nav__card--dog"
          >
            <span class="species-nav__emoji">🐶</span>
            <span class="species-nav__info">
              <span class="species-nav__name">{{ t('home_species_nav_dog') }}</span>
              <span class="species-nav__desc">{{ t('home_species_nav_dog_desc') }}</span>
            </span>
            <van-icon name="arrow" class="species-nav__arrow" />
          </NuxtLink>

          <NuxtLink
            to="/cat-memorial"
            class="species-nav__card species-nav__card--cat"
          >
            <span class="species-nav__emoji">🐱</span>
            <span class="species-nav__info">
              <span class="species-nav__name">{{ t('home_species_nav_cat') }}</span>
              <span class="species-nav__desc">{{ t('home_species_nav_cat_desc') }}</span>
            </span>
            <van-icon name="arrow" class="species-nav__arrow" />
          </NuxtLink>

          <NuxtLink
            to="/bird-memorial"
            class="species-nav__card species-nav__card--bird"
          >
            <span class="species-nav__emoji">🐦</span>
            <span class="species-nav__info">
              <span class="species-nav__name">{{ t('home_species_nav_bird') }}</span>
              <span class="species-nav__desc">{{ t('home_species_nav_bird_desc') }}</span>
            </span>
            <van-icon name="arrow" class="species-nav__arrow" />
          </NuxtLink>
        </div>
      </nav>

      <!-- ============================================ -->
      <!-- ?? ������Living Memories ��Ŀ                 -->
      <!-- ============================================ -->
      <section
        class="home-section"
        v-if="videosPending || recentVideos.length > 0 || vipVideos.length > 0"
        aria-labelledby="living-memories-title"
      >
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="living-memories-title" class="section-title__main">{{ t("living_memories") }}</h2>
            <!-- �ʺ�ͼ�� -->
            <van-icon name="question-o" class="help-icon" @click="showVideoRuleDialog" />
          </div>
          <NuxtLink to="/videos" class="section-title__more">
            {{ t("all_videos") }}
            <van-icon name="arrow" />
          </NuxtLink>
        </div>

        <!-- �����йǼ��� -->
        <div v-if="videosPending" class="video-grid-home">
          <div v-for="i in 4" :key="i" class="skeleton video-card-skeleton" />
        </div>

        <!-- ��Ƶ�б� -->
        <div v-else class="video-grid-home">
      <VideoCoverCard
        v-for="video in recentVideos"
        :key="video.id"
        :video-url="video.videoUrl"
        :aspect-ratio="video.aspectRatio"
        :pet-name="video.pet.name"
        @play="handlePlayVideo(video)"
        @download="() => me?.id === video.pet.ownerId ? handleDownloadVideo(video.videoUrl, video.pet.name) : showToast(t('only_owner_can_download'))"
      />
    </div>

    <div v-if="vipVideos.length > 0" class="video-subsection">
      <div class="video-subsection__title">
        <span class="video-subsection__badge">✨</span>
        {{ t("home_vip_videos_title") }}
      </div>
      <div class="video-grid-home">
        <VideoCoverCard
          v-for="video in vipVideos"
          :key="video.id"
          :video-url="video.videoUrl"
          :aspect-ratio="video.aspectRatio"
          :pet-name="video.pet.name"
          @play="handlePlayVideo(video)"
          @download="() => me?.id === video.pet.ownerId ? handleDownloadVideo(video.videoUrl, video.pet.name) : showToast(t('only_owner_can_download'))"
        />
      </div>
    </div>
  </section>

      <!-- ============================================ -->
      <!-- 2. ���ڳ��� & ��ԱȨ��Ա� (������)            -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="about-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="about-title" class="section-title__main">{{ t("home_about_title") }}</h2>
          </div>
        </div>
        <div class="home-about">
          <div class="home-about__image-wrap">
            <OssImg
              src="https://img.petmemory.me/pet_bgs/cat128.gif"
              alt="Cat icon"
              :width="128"
              :height="128"
              :format="undefined"
            />
          </div>
          <p class="home-about__desc">{{ t("home_seo_desc") }}</p>
          <div class="home-about__promo">
            <p class="home-about__promo-video">
              <span class="promo-badge">🎬</span>
              {{ t("home_about_promo_video") }}
            </p>
            <p class="home-about__promo-deadline">
              <span class="promo-badge">🎬</span>
              {{ t("home_about_promo_deadline") }}
            </p>
          </div>
        </div>

        <!-- ?? ��������ҳ����Ȩ�濨Ƭ -->
        <div class="tiers-grid">
          <div
            v-for="tier in homeTiers"
            :key="tier.id"
            class="tier-card"
            :class="`tier-card--${tier.id}`"
          >
            <div class="tier-card__header">
              <div class="tier-card__icon">
                <span v-if="tier.id !== 'free'" style="font-size: 24px">{{
                  tier.icon
                }}</span>
                <van-icon v-else :name="tier.icon" />
              </div>
              <div class="tier-card__info">
                <h3 class="tier-card__title">{{ tier.title }}</h3>
                <p v-if="tier.price" class="tier-card__price">{{ tier.price }}</p>
              </div>
            </div>
            <ul class="tier-card__list">
              <li v-for="(f, i) in tier.features" :key="i">
                <van-icon name="success" class="check-icon" />
                <span>{{ f }}</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- 👇 VIP 专属礼物展示（与 tier 卡片同宽，占前两列） -->
        <div class="vip-gifts-showcase">
          <div class="vip-gift-item">
            <OssImg
              class="vip-gift-item__img"
              src="https://img.petmemory.me/pet_gifts/HolyCross.webp"
              :alt="t('gift_holycross')"
              :width="120"
              :height="120"
              :crop="120"
              :lazy="true"
            />
            <p class="vip-gift-item__label">{{ t('gift_holycross') }}</p>
          </div>
          <div class="vip-gift-item">
            <OssImg
              class="vip-gift-item__img"
              src="https://img.petmemory.me/pet_gifts/HolyDove.webp"
              :alt="t('gift_holydove')"
              :width="120"
              :height="120"
              :crop="120"
              :lazy="true"
            />
            <p class="vip-gift-item__label">{{ t('gift_holydove') }}</p>
          </div>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- 3. ����ͳ�������                             -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="recent-gifts-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="recent-gifts-title" class="section-title__main">{{ t("home_recent_gifts") }}</h2>
          </div>
        </div>

        <!-- ������ -->
        <div v-if="giftsPending" class="gift-strip">
          <div v-for="i in 6" :key="i" class="skeleton gift-chip-skeleton" />
        </div>

        <!-- ������ -->
        <div v-else-if="recentGifts && recentGifts.length" class="gift-strip">
          <button
            v-for="item in recentGifts"
            :key="item.id"
            type="button"
            class="gift-chip"
            :title="
              t('home_gift_tooltip', { sender: item.sender.nickname, pet: item.pet.name })
            "
            @click="handleGiftClick(item)"
          >
            <OssImg
              class="gift-chip__img"
              :src="item.gift.bigImageUrl || item.gift.imageUrl"
              :alt="item.gift.name"
              :width="64"
              :height="64"
            />
            <span v-if="item.gift.isVip" class="gift-chip__vip">VIP</span>
            <span class="gift-chip__pet">
              <OssImg
                :src="item.pet.avatarUrl || defaultPetAvatar"
                :alt="`${item.pet.name} - online pet memorial`"
                :width="22"
                :height="22"
                :crop="22"
              />
            </span>
          </button>
        </div>

        <!-- ��״̬ -->
        <div v-else class="home-section__empty">
          <p>{{ t("home_empty_gifts") }}</p>
        </div>

        <p class="gift-effect-note">{{ t('gift_effect_note') }}</p>
      </section>

      <!-- ============================================ -->
      <!-- 4. ���������                                 -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="tribute-wall-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="tribute-wall-title" class="section-title__main">{{ t("home_tribute_wall_title") }}</h2>
          </div>
        </div>

        <!-- ������ -->
        <div v-if="messagesPending" class="msg-list">
          <div v-for="i in 3" :key="i" class="msg-skeleton">
            <div class="skeleton msg-skeleton__avatar" />
            <div class="msg-skeleton__main">
              <div class="skeleton msg-skeleton__line" />
              <div class="skeleton msg-skeleton__line msg-skeleton__line--short" />
            </div>
          </div>
        </div>

        <!-- ������ -->
        <div v-else-if="recentMessages && recentMessages.length" class="msg-list">
          <div v-for="msg in recentMessages" :key="msg.id" class="msg-item">
            <NuxtLink
              :to="getPetUrl(msg.pet)"
              class="msg-item__pet"
              :aria-label="t('visit_profile', { name: msg.pet.name })"
            >
              <OssImg
                :src="msg.pet.avatarUrl || defaultPetAvatar"
                :alt="`${msg.pet.name} - online pet memorial`"
                :width="48"
                :height="48"
                :crop="48"
              />
            </NuxtLink>

            <div class="msg-item__main">
              <div class="msg-item__head">
                <NuxtLink
                  v-if="msg.author.id"
                  :to="`/users/${msg.author.id}`"
                  class="msg-item__author"
                >
                  {{ msg.author.nickname }}
                </NuxtLink>
                <span v-else class="msg-item__author">
                  {{ msg.author.nickname }}
                </span>

                <span class="msg-item__action">{{ t("msg_to") }}</span>

                <NuxtLink :to="getPetUrl(msg.pet)" class="msg-item__pet-name">
                  {{ msg.pet.name }}
                </NuxtLink>

                <span class="msg-item__action">{{ t("msg_action") }}</span>
                <span class="msg-item__time">
                  {{ formatTime(msg.createdAt) }}
                </span>
              </div>
              <p class="msg-item__content">{{ msg.content }}</p>
            </div>
          </div>
        </div>

        <!-- ��״̬ -->
        <div v-else class="home-section__empty">
          <p>{{ t("home_empty_messages") }}</p>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- 5. �����ֻ�                                   -->
      <!-- ============================================ -->
      <section class="home-section">
        <div class="section-title">
          <div class="section-title__left">
            <h2 class="section-title__main">{{ t("home_drawing_title") }}</h2>
          </div>
        </div>
        <div class="home-drawing">
          <div class="home-drawing__info">
            <p class="home-drawing__desc">{{ t("home_drawing_desc") }}</p>

            <button
              type="button"
              class="btn btn--primary home-drawing__cta"
              @click="handleCustomOrder"
            >
              {{ t("home_drawing_cta") }}
            </button>
          </div>
          <div class="home-drawing__gallery">
            <figure class="home-drawing__item">
              <OssImg
                src="https://img.petmemory.me/pet_bgs/dog61.jpg"
                alt="Hand-drawn example"
                :width="180"
              />
              <figcaption>{{ t("home_drawing_example_label") }}</figcaption>
            </figure>
            <figure class="home-drawing__item">
              <OssImg src="https://img.petmemory.me/pet_bgs/66.jpg" alt="Artist" :width="180" />
              <figcaption>{{ t("home_drawing_artist_label") }}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- 6. �������� (����)                            -->
      <!-- ============================================ -->
      <section
        class="home-section"
        v-if="articlesPending || (recentArticles && recentArticles.items.length > 0)"
        aria-labelledby="pet-loss-support-title"
      >
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="pet-loss-support-title" class="section-title__main">{{ t("home_pet_loss_support_title") }}</h2>
          </div>
          <NuxtLink to="/articles" class="section-title__more">
            {{ t("home_articles_more") }}
            <van-icon name="arrow" />
          </NuxtLink>
        </div>

        <!-- ������ -->
        <div v-if="articlesPending" class="article-grid-home">
          <div
            v-for="i in 4"
            :key="i"
            class="article-card-home article-card-home--skeleton"
          >
            <div class="skeleton article-card-home__img-skeleton" />
            <div class="skeleton article-card-home__title-skeleton" />
          </div>
        </div>

        <!-- ������ -->
        <div v-else class="article-grid-home">
          <NuxtLink
            v-for="item in recentArticles?.items"
            :key="item.id"
            :to="`/articles/${item.slug}`"
            class="article-card-home"
          >
            <div class="article-card-home__img-wrap">
              <OssImg
                :src="item.imageUrl || defaultArticleCover"
                :alt="item.title"
                :width="400"
                aspect-ratio="16/9"
              />
            </div>
            <div class="article-card-home__content">
              <h3 class="article-card-home__title">{{ item.title }}</h3>
              <time class="article-card-home__date">{{
                formatDate(item.createdAt)
              }}</time>
            </div>
          </NuxtLink>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- 7. How Pet Memory Works (SEO Text Block)      -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="how-it-works-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="how-it-works-title" class="section-title__main">{{ t("home_how_it_works_title") }}</h2>
          </div>
        </div>
        <div class="how-it-works">
          <div class="how-step">
            <span class="how-step__num">1</span>
            <h3>{{ t("home_how_step1_title") }}</h3>
            <p>{{ t("home_how_step1_desc") }}</p>
          </div>
          <div class="how-step">
            <span class="how-step__num">2</span>
            <h3>{{ t("home_how_step2_title") }}</h3>
            <p>{{ t("home_how_step2_desc") }}</p>
          </div>
          <div class="how-step">
            <span class="how-step__num">3</span>
            <h3>{{ t("home_how_step3_title") }}</h3>
            <p>{{ t("home_how_step3_desc") }}</p>
          </div>
        </div>
      </section>

      <!-- ============================================ -->
      <!-- 8. FAQ Section (matches FAQPage Schema)        -->
      <!-- ============================================ -->
      <section class="home-section" aria-labelledby="faq-title">
        <div class="section-title">
          <div class="section-title__left">
            <h2 id="faq-title" class="section-title__main">{{ t("home_faq_title") }}</h2>
          </div>
        </div>
        <div class="home-faq">
          <details class="faq-item">
            <summary>{{ t("home_faq_q1") }}</summary>
            <p>{{ t("home_faq_a1") }}</p>
          </details>
          <details class="faq-item">
            <summary>{{ t("home_faq_q2") }}</summary>
            <p>{{ t("home_faq_a2") }}</p>
          </details>
          <details class="faq-item">
            <summary>{{ t("home_faq_q3") }}</summary>
            <p>{{ t("home_faq_a3") }}</p>
          </details>
          <details class="faq-item">
            <summary>{{ t("home_faq_q4") }}</summary>
            <p>{{ t("home_faq_a4") }}</p>
          </details>
        </div>
      </section>
    </div>

    <!-- ============================================ -->
    <!-- ������ϸ����                                   -->
    <!-- ============================================ -->
    <van-popup
      v-model:show="giftModalVisible"
      round
      :style="{ width: 'min(360px, 90%)' }"
      teleport="body"
    >
      <div v-if="currentGift" class="gift-record">
        <div class="gift-record__icon">
          <OssImg
            :src="currentGift.gift.imageUrl"
            :alt="currentGift.gift.name"
            :width="88"
            :height="88"
          />
        </div>
        <p class="gift-record__label">
          {{ t("gift_record_label") }}<strong>{{ currentGift.gift.name }}</strong>
        </p>

        <div class="gift-record__divider" />

        <p class="gift-record__from">{{ t("gift_record_from") }}</p>

        <NuxtLink
          v-if="currentGift.sender.id"
          :to="`/users/${currentGift.sender.id}`"
          class="gift-record__sender"
          @click="giftModalVisible = false"
        >
          <OssImg
            class="gift-record__avatar"
            :src="currentGift.sender.avatarUrl || defaultUserAvatar"
            :alt="currentGift.sender.nickname"
            :width="56"
            :height="56"
          />
          <span class="gift-record__name">
            {{ currentGift.sender.nickname }}
          </span>
        </NuxtLink>
        <div v-else class="gift-record__sender gift-record__sender--anon">
          <OssImg
            class="gift-record__avatar"
            :src="defaultUserAvatar"
            alt="anon"
            :width="56"
            :height="56"
          />
          <span class="gift-record__name">
            {{ currentGift.sender.nickname || t("gift_record_anon") }}
          </span>
        </div>

        <p class="gift-record__to">{{ t("gift_record_to") }}</p>
        <NuxtLink
          :to="getPetUrl(currentGift.pet)"
          class="gift-record__sender"
          @click="giftModalVisible = false"
        >
          <OssImg
            class="gift-record__avatar"
            :src="currentGift.pet.avatarUrl || defaultPetAvatar"
            :alt="currentGift.pet.name"
            :width="56"
            :height="56"
            :crop="56"
          />
          <span class="gift-record__name">
            {{ currentGift.pet.name }}
          </span>
        </NuxtLink>

        <p class="gift-record__time">
          {{ formatFullTime(currentGift.createdAt) }}
        </p>

        <button
          type="button"
          class="btn btn--primary gift-record__close"
          @click="giftModalVisible = false"
        >
          {{ t("btn_close") }}
        </button>
      </div>
    </van-popup>

    <!-- ?? ��Ƶ���ŵ��� -->
    <VideoPlayerModal
      v-if="activeVideo"
      v-model="activeVideoModal"
      :video-url="activeVideo.videoUrl"
      :aspect-ratio="activeVideo.aspectRatio"
      :video-id="activeVideo.id"
      :video-status="activeVideo.videoStatus"
      :pet-name="activeVideo.pet.name"
      :pet-slug="activeVideo.pet.slug"
      :pet-owner-id="activeVideo.pet.ownerId"
      :pet-avatar-url="activeVideo.pet.avatarUrl"
      @download="() => me?.id === activeVideo?.pet.ownerId ? handleDownloadVideo(activeVideo!.videoUrl, activeVideo!.pet.name) : showToast(t('only_owner_can_download'))"
    />

    <!-- �����ֻ浯�� -->
    <CustomOrderModal v-model="customOrderModalVisible" @success="() => {}" />

    <!-- ��¼���� -->
    <LoginModal v-model="loginModalVisible" />

    <!-- ������ӵ��� -->
    <AddPetModal v-model="addPetModalVisible" @success="onPetCreated" />
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// ???? Emoji Ʈ��������������ҳ gift-float ͬԴ��
// ============================================================
.gift-float-layer {
  position: fixed;
  inset: 0;
  z-index: 90;
  pointer-events: none;
  overflow: hidden;
}

.emoji-float-item {
  position: absolute;
  user-select: none;
  pointer-events: none;
  line-height: 1;
  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.18));
  animation: gift-float-inout 4s ease-in-out forwards;
}

@keyframes gift-float-inout {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(-12deg);
  }
  20% {
    opacity: 1;
    transform: scale(1.1) rotate(5deg);
  }
  50% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  80% {
    opacity: 1;
    transform: scale(1.05) rotate(-3deg);
  }
  100% {
    opacity: 0;
    transform: scale(0.8) rotate(0deg);
  }
}

// ============================================================
// ҳ��Ǽ�
// ============================================================
.home-page {
  padding-bottom: @sp-8;
}

// ============================================================
// ������ӭ�������ͼ�������֣��������ƣ�
// ============================================================
.home-hero {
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

    white-space: nowrap;

    @media (max-width: @bp-sm) {
      font-size: clamp(20px, 7.5vw, 30px);
      letter-spacing: 0.03em;
      margin-top: -10px;
    }
  }

  &__subtitle {
    position: relative;
    z-index: 1;
    margin: @sp-2 auto 0;
    max-width: 620px;
    font-size: @fs-sm;
    color: @ink-3;
    line-height: 1.6;
    text-shadow: 0 1px 6px rgba(255, 255, 255, 0.9);

    @media (max-width: @bp-sm) {
      font-size: 11px;
      padding: 0 @sp-4;
      line-height: 1.5;
      letter-spacing: -0.01em;
    }
  }

  @media (max-width: @bp-sm) {
    min-height: 320px;
    padding: @sp-6 @sp-4 100px;

    .home-hero__bg {
      object-position: center bottom;
    }
  }
}

// ============================================================
// ���ּ���ݵ�����
// ============================================================
.species-nav {
  margin-top: 10px;
  margin-bottom: @sp-2;

  &__title {
    margin-bottom: @sp-3;

    h2 {
      margin: 0;
      font-size: @fs-lg;
      font-weight: 700;
      color: @ink-1;
      text-align: center;
    }
  }

  &__list {
    display: flex;
    flex-wrap: nowrap;
    gap: @sp-3;

    @media (max-width: @bp-sm) {
      flex-wrap: wrap;
      gap: @sp-2;
    }
  }

  &__card {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: @sp-3;
    padding: @sp-3 @sp-5;
    background: @surface;
    border: 1px solid @border;
    border-radius: @radius-lg;
    text-decoration: none;
    color: @ink-1;
    transition: transform @dur-fast ease, box-shadow @dur-fast ease,
      border-color @dur-fast ease;

    &:hover {
      border-color: @accent;
      box-shadow: @shadow-1;
      transform: translateY(-2px);
    }

    &:active {
      transform: translateY(0) scale(0.98);
    }
  }

  &__card--dog {
    background: linear-gradient(135deg, #FFF5EB 0%, @surface 60%);
    border-color: #F5D7B8;
  }

  &__card--cat {
    background: linear-gradient(135deg, #FCEFF9 0%, @surface 60%);
    border-color: #E9C5DE;
  }

  &__card--bird {
    background: linear-gradient(135deg, #EAF4FF 0%, @surface 60%);
    border-color: #B8D4EC;
  }

  &__emoji {
    font-size: 28px;
    line-height: 1;
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__name {
    font-size: @fs-base;
    font-weight: 700;
    color: @ink-1;
  }

  &__desc {
    font-size: @fs-xs;
    color: @ink-3;
  }

  &__arrow {
    color: @ink-3;
    font-size: 16px;
    margin-left: @sp-1;
  }

  @media (max-width: @bp-sm) {
    &__title h2 {
      font-size: @fs-base;
    }

    &__list {
      gap: @sp-2;
    }

    &__card {
      flex: none;
      width: 100%;
      padding: @sp-3 @sp-4;
    }

    &__desc {
      display: none;
    }
  }
}

// ============================================================
// ͨ�� section
// ============================================================
.home-section {
  margin-top: @sp-7;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  &:first-of-type {
    .section-title {
      border-bottom: none;
    }
  }

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }

  &__empty {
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
}

// ============================================================
// 1. ���￨Ƭ����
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

// ============================================================
// 2. ������
// ============================================================
.gift-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: @sp-3;

  @media (max-width: @bp-sm) {
    gap: @sp-2;
  }
}

.gift-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  padding: 8px;
  background: @surface-2;
  border: 1px solid @border;
  border-radius: 50%;
  cursor: pointer;
  transition: transform @dur-fast ease, box-shadow @dur-fast ease,
    border-color @dur-fast ease;

  &:hover {
    border-color: @accent;
    box-shadow: @shadow-1;
    transform: translateY(-2px);

    .gift-chip__pet {
      border-color: @accent;
    }
  }

  &:active {
    transform: translateY(0) scale(0.96);
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  &__vip {
    position: absolute;
    top: -4px;
    left: -4px;
    padding: 0 5px;
    font-size: 10px;
    font-weight: 700;
    line-height: 16px;
    color: #fff;
    background: linear-gradient(135deg, #c9a24b, #e6c876);
    border-radius: @radius-pill;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
  }

  &__pet {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: @surface;
    border: 2px solid @surface;
    box-shadow: 0 0 0 1px @border;
    overflow: hidden;
    transition: border-color @dur-fast ease;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  @media (max-width: @bp-sm) {
    width: 56px;
    height: 56px;
    padding: 6px;

    &__pet {
      width: 20px;
      height: 20px;
    }
  }
}

.gift-chip-skeleton {
  width: 64px;
  height: 64px;
  border-radius: 50%;

  @media (max-width: @bp-sm) {
    width: 56px;
    height: 56px;
  }
}

// ============================================================
// 3. �����б�
// ============================================================
.msg-list {
  display: flex;
  flex-direction: column;
  gap: @sp-4;
}

.msg-item {
  display: flex;
  gap: @sp-3;
  padding: @sp-3;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  transition: border-color @dur-fast ease, box-shadow @dur-base ease;

  &:hover {
    border-color: @border-strong;
    box-shadow: @shadow-1;
  }

  &__pet {
    flex-shrink: 0;
    display: inline-block;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    overflow: hidden;
    background: @surface-2;
    border: 1px solid @border;
    transition: transform @dur-fast ease, box-shadow @dur-fast ease;

    &:hover {
      transform: scale(1.05);
      box-shadow: 0 0 0 3px @accent-soft;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px @sp-1;
    margin-bottom: 4px;
  }

  &__author {
    font-size: @fs-sm;
    font-weight: 600;
    color: @ink-1;
    text-decoration: none;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }
  }

  &__pet-name {
    font-size: @fs-sm;
    font-weight: 600;
    color: @ink-1;
    text-decoration: none;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }
  }

  &__action {
    font-size: @fs-xs;
    color: @ink-3;
  }

  &__time {
    margin-left: auto;
    font-size: @fs-xs;
    color: @ink-3;
  }

  &__content {
    margin: 0;
    font-size: @fs-base;
    color: @ink-2;
    line-height: @lh-base;
    word-break: break-word;
    .line-2();
  }
}

.msg-skeleton {
  display: flex;
  gap: @sp-3;
  padding: @sp-3;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;

  &__avatar {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: @sp-2;
    padding-top: 4px;
  }

  &__line {
    height: 14px;
    border-radius: @radius-sm;

    &--short {
      width: 60%;
    }
  }
}

// ============================================================
// 4. ���ڳ���
// ============================================================
.home-about {
  padding: @sp-6 @sp-5;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  box-shadow: @shadow-1;

  display: flex;
  align-items: center;
  justify-content: center;
  gap: @sp-5;

  @media (max-width: @bp-sm) {
    flex-direction: column;
    gap: @sp-3;
    padding: @sp-5 @sp-4;
  }

  &__image-wrap {
    flex-shrink: 0;
    width: 128px;
    height: 128px;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
  }

  &__desc {
    margin: 0;
    max-width: 700px;
    font-size: @fs-base;
    color: @ink-2;
    line-height: @lh-loose;
    white-space: pre-line;
    text-align: justify;
    text-justify: inter-ideograph;

    @media (max-width: @bp-sm) {
      text-align: left;
    }
  }

  &__promo {
    margin-top: @sp-4;
    padding: @sp-3 @sp-4;
    background: linear-gradient(135deg, #FFF7EC 0%, #FFF0F5 100%);
    border: 1px solid #F5D7B8;
    border-radius: @radius;
    display: flex;
    flex-direction: column;
    gap: @sp-2;

    p {
      margin: 0;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: @fs-sm;
      line-height: 1.6;
    }

    .promo-badge {
      flex-shrink: 0;
      font-size: 15px;
      line-height: 1.6;
    }
  }

  &__promo-video {
    color: #A85A1A;
    font-weight: 500;
  }

  &__promo-deadline {
    color: #C0392B;
    font-weight: 600;
  }
}

// ============================================================
// ?? ��������ҳȨ�濨Ƭ����
// ============================================================
.tiers-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: @sp-4;
  margin-top: @sp-5;

  @media (max-width: @bp-md) {
    grid-template-columns: 1fr; // խ��ʱ��������
  }
}

.vip-gifts-showcase {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: @sp-4;
  margin-top: @sp-4;

  @media (max-width: @bp-md) {
    grid-template-columns: 1fr;
  }
}

.vip-gift-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: @sp-2;

  &__img {
    width: 120px;
    height: 120px;
    border-radius: @radius-lg;
    background: @surface-2;
    padding: @sp-2;
  }

  &__label {
    font-size: @fs-sm;
    font-weight: 600;
    color: #b48c28;
  }
}

.tier-card {
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  padding: @sp-4;
  box-shadow: @shadow-1;
  display: flex;
  flex-direction: column;
  transition: transform @dur-fast ease, box-shadow @dur-fast ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: @shadow-2;
  }

  &--free {
    .tier-card__icon {
      color: @ink-2;
      background: @surface-2;
    }
  }

  &--plus {
    border-color: fade(#f1c40f, 30%);
    background: linear-gradient(180deg, fade(#f1c40f, 3%) 0%, @surface 100%);
    .tier-card__icon {
      background: fade(#f1c40f, 10%);
    }
    .check-icon {
      color: #f1c40f;
    }
  }

  &__header {
    display: flex;
    align-items: center;
    gap: @sp-3;
    margin-bottom: @sp-3;
    padding-bottom: @sp-3;
    border-bottom: 1px dashed @border;
  }

  &__icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    font-size: 20px;
    border-radius: 50%;
    box-shadow: @shadow-1;
    background: @surface;
  }

  &__info {
    flex: 1;
  }

  &__title {
    margin: 0 0 2px;
    font-family: @font-serif;
    font-size: @fs-base;
    font-weight: 700;
    color: @ink-1;
  }

  &__price {
    margin: 0;
    font-family: @font-mono;
    font-size: @fs-sm;
    font-weight: 600;
    color: @accent;
  }

  &__list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;

    li {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      font-size: @fs-xs;
      color: @ink-2;
      line-height: 1.4;
    }

    .check-icon {
      font-size: 14px;
      margin-top: 2px;
      flex-shrink: 0;
    }
  }
}

// ============================================================
// 5. �����ֻ�
// ============================================================
.home-drawing {
  padding: @sp-6;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  box-shadow: @shadow-1;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: @sp-6;

  @media (max-width: @bp-sm) {
    flex-direction: column;
    padding: @sp-4;
    gap: @sp-4;
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  &__desc {
    margin: 0;
    font-size: @fs-base;
    color: @ink-2;
    line-height: @lh-loose;
    white-space: pre-line;
  }

  &__cta {
    margin-top: @sp-4;
    letter-spacing: 0.05em;
  }

  &__gallery {
    display: flex;
    gap: @sp-4;
    flex-shrink: 0;

    @media (max-width: @bp-sm) {
      width: 100%;
      justify-content: space-between;
      gap: @sp-3;
    }
  }

  &__item {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: @sp-2;
    width: 180px;

    @media (max-width: @bp-sm) {
      width: 100%;
    }

    img {
      width: 100%;
      aspect-ratio: 1 / 1;
      object-fit: cover;
      border-radius: @radius;
      border: 1px solid @border;
      box-shadow: @shadow-1;
      transition: transform @dur-base ease, box-shadow @dur-base ease;

      &:hover {
        transform: scale(1.02);
        box-shadow: @shadow-2;
      }
    }

    figcaption {
      font-size: @fs-xs;
      color: @ink-3;
      text-align: center;
    }
  }
}

// ============================================================
// 6. ��������
// ============================================================
.article-grid-home {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: @sp-4;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
  }
}

.article-card-home {
  display: flex;
  flex-direction: column;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  box-shadow: @shadow-1;
  transition: transform @dur-fast ease, box-shadow @dur-fast ease,
    border-color @dur-fast ease;

  &:hover {
    transform: translateY(-3px);
    box-shadow: @shadow-2;
    border-color: @accent-soft;

    .article-card-home__img-wrap img {
      transform: scale(1.05);
    }

    .article-card-home__title {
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
      display: block;
      transition: transform 0.4s ease;
    }
  }

  &__content {
    padding: @sp-3 @sp-4;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  &__title {
    font-family: @font-serif;
    font-size: @fs-base;
    font-weight: 600;
    color: @ink-1;
    margin: 0 0 @sp-2;
    line-height: 1.4;
    transition: color @dur-fast ease;
    .line-2();
  }

  &__date {
    font-size: @fs-xs;
    color: @ink-3;
    font-family: @font-mono;
    margin-top: auto;
  }

  // �Ǽ�����ʽ
  &--skeleton {
    pointer-events: none;

    .article-card-home__img-skeleton {
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 0;
    }

    .article-card-home__title-skeleton {
      margin: @sp-4;
      height: 20px;
      border-radius: @radius-sm;
      width: 70%;
    }
  }
}

// ============================================================
// ������ϸ����
// ============================================================
.gift-record {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: @sp-6 @sp-5 @sp-5;
  text-align: center;

  &__icon {
    width: 88px;
    height: 88px;
    padding: @sp-3;
    display: flex;
    align-items: center;
    justify-content: center;
    background: @surface-2;
    border: 1px solid @border;
    border-radius: 50%;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
  }

  &__label {
    margin: @sp-3 0 0;
    font-size: @fs-base;
    color: @ink-2;

    strong {
      color: @accent;
      font-weight: 700;
      margin: 0 2px;
    }
  }

  &__divider {
    width: 40px;
    height: 1px;
    margin: @sp-4 0;
    background: @border;
  }

  &__from,
  &__to {
    margin: 0 0 @sp-2;
    font-size: @fs-xs;
    color: @ink-3;
    letter-spacing: 0.1em;
  }

  &__from + .gift-record__sender {
    margin-bottom: @sp-3;
  }

  &__sender {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: @sp-2;
    padding: @sp-2 @sp-3;
    text-decoration: none;
    color: inherit;
    border-radius: @radius;
    transition: background @dur-fast ease;

    &:hover:not(&--anon) {
      background: @accent-soft;

      .gift-record__name {
        color: @accent;
      }
    }

    &--anon {
      cursor: default;
    }
  }

  &__avatar {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    object-fit: cover;
    background: @surface-2;
    border: 2px solid @surface;
    box-shadow: 0 0 0 1px @border;
  }

  &__name {
    font-size: @fs-base;
    font-weight: 500;
    color: @ink-1;
    transition: color @dur-fast ease;
    max-width: 200px;
    .line-1();
  }

  &__time {
    margin: @sp-4 0 0;
    font-size: @fs-sm;
    color: @ink-3;
    font-family: @font-mono;
  }

  &__close {
    margin-top: @sp-5;
    width: 100%;
  }
}

// ============================================================
// ?? ������Living Memories ��ҳ��ʽ
// ============================================================
.help-icon {
  font-size: 18px;
  color: @ink-3;
  border: 1px solid @border-strong;
  border-radius: 50%;
  padding: 2px;
  cursor: pointer;
  transition: all @dur-fast ease;

  &:hover {
    color: @accent;
    border-color: @accent;
  }
}

.video-grid-home {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: @sp-4;
  margin-top: @sp-3;

  @media (max-width: @bp-md) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: @bp-sm) {
    grid-template-columns: repeat(1, 1fr);
  }
}

.video-subsection {
  margin-top: @sp-5;

  &__title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: @fs-sm;
    font-weight: 600;
    color: #b48c28;
  }

  .video-grid-home {
    margin-top: @sp-2;
  }
}

.video-card-skeleton {
  aspect-ratio: 1 / 1;
  border-radius: @radius-lg;
  width: 100%;
}

// ============================================================
// ������ס CTA
// ============================================================
.pet-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: @sp-5;
  padding: @sp-6 @sp-7;
  background: linear-gradient(135deg, #FFF8F0 0%, #F5EDE0 100%);
  border: 1px solid @border;
  border-radius: @radius-xl;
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
    margin: 0 0 @sp-2;
    font-family: @font-serif;
    font-size: @fs-xl;
    font-weight: 700;
    color: @ink-1;
  }

  &__desc {
    margin: 0;
    font-size: @fs-base;
    color: @ink-2;
    line-height: @lh-loose;
  }

  &__btn {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: @sp-2;
    padding: @sp-3 @sp-6;
    font-size: @fs-md;
    font-weight: 600;
    letter-spacing: 0.03em;
  }

  &__btn-avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85);
  }
}

.how-it-works {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: @sp-5;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
    gap: @sp-4;
  }
}

.how-step {
  padding: @sp-5;
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  position: relative;

  &__num {
    display: inline-flex;
    width: 32px;
    height: 32px;
    align-items: center;
    justify-content: center;
    background: @accent;
    color: #fff;
    font-weight: 700;
    border-radius: 50%;
    margin-bottom: @sp-3;
  }

  h3 {
    margin: 0 0 @sp-2;
    font-size: @fs-md;
    font-weight: 700;
    color: @ink-1;
  }

  p {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-2;
    line-height: 1.7;
  }
}

.home-faq {
  display: flex;
  flex-direction: column;
  gap: @sp-3;
}

.faq-item {
  background: @surface;
  border: 1px solid @border;
  border-radius: @radius-lg;
  padding: @sp-4 @sp-5;
  cursor: pointer;
  transition: border-color @dur-fast ease;

  &:hover {
    border-color: @accent;
  }

  summary {
    font-weight: 600;
    color: @ink-1;
    font-size: @fs-md;
    list-style: none;
    display: flex;
    align-items: center;
    gap: @sp-2;
    outline: none;

    &::-webkit-details-marker {
      display: none;
    }

    &::before {
      content: "+";
      display: inline-flex;
      width: 24px;
      height: 24px;
      align-items: center;
      justify-content: center;
      background: @surface-2;
      color: @accent;
      font-weight: 700;
      border-radius: 50%;
      font-size: 16px;
      flex-shrink: 0;
    }
  }

  &[open] summary::before {
    content: "?";
  }

  p {
    margin: @sp-3 0 0 28px;
    font-size: @fs-sm;
    color: @ink-2;
    line-height: 1.7;
  }
}
</style>