<!-- app/pages/pets/[id].vue -->
<script setup lang="ts">
import type { AuthUser, MeResponse } from "~/types/auth";
import type { EditablePet } from "~/components/EditPetModal.vue";
import type { PetGiftSummary } from "~/components/GiftModal.vue";
import UpgradeVipModal from "~/components/UpgradeVipModal.vue";
import { showDialog, showConfirmDialog, showToast, showImagePreview } from "vant";
import { useI18n } from "~/composables/useI18n";
import { useEffectBackgrounds } from "~/composables/usePetEffect";
import { getPetUrl, parseSlugFromParam } from "~/utils/petUrl";
import html2canvas from "html2canvas";
import JSZip from "jszip";
import GenerateVideoModal from "~/components/GenerateVideoModal.vue";
import VideoCoverCard from "~/components/VideoCoverCard.vue";
import VideoPlayerModal from "~/components/VideoPlayerModal.vue";
import { uploadToOss, buildFilename } from "~/utils/upload";
import AddPetModal from "~/components/AddPetModal.vue";

// ============================================================
// 国际化 & 特效逻辑
// ============================================================
const { t, locale } = useI18n();
const { getEffectClass, getEffectStyle, getCurrentFestivalName } = useEffectBackgrounds();

// ============================================================
// 类型
// ============================================================

interface OwnerBrief {
  id: number;
  nickname: string;
  avatarUrl: string | null;
  isVip?: boolean;
  isLifetimeVip?: boolean;
  vipExpiresAt?: string | null;
}

interface PetDetail {
  id: number;
  slug: string;
  name: string;
  species: string;
  breed: string;
  gender: number;
  birthday: string | null;
  leaveDate: string | null;
  hometown: string;
  avatarUrl: string;
  bio: string;
  personality: string;
  soundEffect: string;
  status: number;
  createdAt: string;
  owner: OwnerBrief;
  moodScore: number;
  currentExpressionUrl: string | null;
  isGenerating?: boolean;
  likeCount: number;
  favoriteCount?: number;
  bgpic?: string | null;
  bgpicTempUrl?: string | null;
  bgpicTempExpiresAt?: string | null;
  // SEO 内链（后端 GET /api/pets/:slug 返回，旧后端可能缺省）
  relatedArticles?: RelatedArticle[];
  relatedPets?: RelatedPet[];
}

// 相关文章卡片：标题即锚文本，链接 /articles/:slug
interface RelatedArticle {
  id: number;
  slug: string;
  title: string;
  imageUrl: string;
}

// 相关宠物卡片：宠物名即锚文本，链接该宠物纪念馆页
interface RelatedPet {
  id: number;
  slug: string;
  name: string;
  species: string;
  avatarUrl: string;
}

interface PetPublic {
  id: number;
  slug: string;
  name: string;
  species: string;
  breed: string;
  gender: number;
  birthday: string | null;
  leaveDate: string | null;
  hometown: string;
  avatarUrl: string;
  bio: string;
  personality: string;
  soundEffect: string;
  status?: number;
  createdAt: string;
}

interface PhotoPublic {
  id: number;
  imageUrl: string;
  caption: string;
  sortOrder: number;
  createdAt: string;
}

interface MessagePublic {
  id: number;
  content: string;
  createdAt: string;
  earnedBonus?: boolean;
  author: {
    id: number | null;
    nickname: string;
    avatarUrl: string | null;
    isOwner: boolean;
  };
}

interface MessagePage {
  items: MessagePublic[];
  total: number;
}

interface GiftRecordPublic {
  id: number;
  giftId: number;
  giftCode: string;
  giftName: string;
  giftImageUrl: string;
  bigImageUrl?: string;
  isVip?: boolean;
  expireSeconds: number;
  sender: {
    id: number | null;
    nickname: string;
    avatarUrl: string | null;
  };
  createdAt: string;
}

interface ChatMessagePublic {
  id: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

interface PublicChatResponse {
  hasConversation: boolean;
  isPublic: boolean;
  messages: ChatMessagePublic[];
  petName: string;
  ownerNickname: string;
}

interface PetVideoPublic {
  id: number;
  videoUrl: string;
  imageUrl: string;
  bgCode: string;
  actionType: string;
  aspectRatio: string;
  status: number; // 👈 新增
  createdAt: string;
}

// ============================================================
// 数据
// ============================================================

const route = useRoute();
const slug = computed(() => parseSlugFromParam(String(route.params.id || "")));

const { $api } = useNuxtApp();

const PAGE_SIZE = 20;

const { data: pet, pending, error, refresh: refreshPet } = await useAsyncData<PetDetail>(
  () => `pet:${slug.value}`,
  () => $api<PetDetail>(`/api/pets/${slug.value}`)
);

const { data: photos, refresh: refreshPhotos } = useAsyncData<PhotoPublic[]>(
  () => `pet:${slug.value}:photos`,
  () => $api<PhotoPublic[]>(`/api/pets/${slug.value}/photos`)
);

const { data: messages, refresh: refreshMessages } = useAsyncData<MessagePage>(
  () => `pet:${slug.value}:messages`,
  () => $api<MessagePage>(`/api/pets/${slug.value}/messages?limit=${PAGE_SIZE}&offset=0`)
);

const { data: giftSummary } = useAsyncData<PetGiftSummary[]>(
  () => `pet:${slug.value}:gifts`,
  () => $api<PetGiftSummary[]>(`/api/pets/${slug.value}/gifts`)
);

const { data: giftRecords, refresh: refreshGiftRecords } = useAsyncData<
  GiftRecordPublic[]
>(
  () => `pet:${slug.value}:gift-records`,
  () => $api<GiftRecordPublic[]>(`/api/pets/${slug.value}/gift-records`)
);

const {
  data: publicChat,
  refresh: refreshPublicChat,
} = useAsyncData<PublicChatResponse>(
  () => `pet:${slug.value}:public-chat`,
  () => $api<PublicChatResponse>(`/api/pets/${slug.value}/public-chat`)
);

const { data: petVideos, refresh: refreshPetVideos } = useAsyncData<
  PetVideoPublic[]
>(
  () => `pet:${slug.value}:videos`,
  () => $api<PetVideoPublic[]>(`/api/pets/${slug.value}/videos`)
);

const totalGiftCount = computed(
  () => giftSummary.value?.reduce((s, g) => s + g.count, 0) ?? 0
);

const giftItems = computed<GiftRecordPublic[]>(() => giftRecords.value ?? []);

// ============================================================
// 心情状态文本
// ============================================================
const moodStatusText = computed(() => {
  if (!pet.value) return "";
  const score = pet.value.moodScore;
  if (score >= 100) return t("mood_happy");
  if (score > 0) return t("mood_smile");
  return t("mood_calm");
});

// ============================================================
// 礼物透明度计算
// ============================================================
function getGiftOpacity(item: GiftRecordPublic) {
  if (!item.expireSeconds || !item.createdAt) return 1;
  const sentTime = new Date(item.createdAt).getTime();
  const elapsedSeconds = (Date.now() - sentTime) / 1000;
  const ratio = elapsedSeconds / item.expireSeconds;

  if (ratio < 1 / 3) return 1;
  if (ratio < 2 / 3) return 0.6;
  return 0.3;
}

// ============================================================
// 登录 & 主人判断
// ============================================================

const me = useState<AuthUser | null>("auth:user", () => null);

const isLoggedIn = computed(() => !!me.value);

const isOwner = computed(
  () => !!me.value && !!pet.value && me.value.id === pet.value.owner.id
);

// 管理员标识（登录信息 AuthUser 中已包含 isAdmin 字段）
const isAdmin = computed(() => !!me.value?.isAdmin);

// 动态视频管理：主人或管理员均可进入。
// 管理员生成视频时，后端扣减的是管理员自己（request.user.id）的 vnum，与宠物主人无关。
const canManageVideos = computed(() => isOwner.value || isAdmin.value);

// ============================================================
// 宠物入住 / 拜访宠物 CTA（参考首页）
// 自己的宠物页不显示这两个按钮
// 未登录 或 已登录但没有宠物 → 显示「宠物入住」
// 已登录且已有宠物（且不是自己的宠物页） → 显示「拜访宠物」
// ============================================================
const showAddPetBtn = computed(() => !isOwner.value && (!me.value || (me.value.petCount ?? 0) === 0));
const showVisitPetBtn = computed(() => !isOwner.value && !!me.value && (me.value.petCount ?? 0) > 0);
const loginModalVisible = ref(false);
const addPetModalVisible = ref(false);

function handleAddPetClick() {
  if (!me.value) {
    loginModalVisible.value = true;
    return;
  }
  addPetModalVisible.value = true;
}

function handleVisitPetClick() {
  const user = me.value;
  if (!user) return;
  const url = getPetUrl({
    name: user.firstPetName ?? undefined,
    slug: user.firstPetSlug ?? undefined,
  });
  if (url) navigateTo(url);
}

async function onPetCreated(pet: PetPublic) {
  try {
    const fresh = await $api<{ user: AuthUser | null }>("/api/auth/me");
    if (fresh.user) me.value = fresh.user;
  } catch {}
  await navigateTo(`/pets/${pet.slug ?? pet.id}`);
}

// 背景/特效/音乐已下放给所有用户，始终启用
const isLifetimeVipPet = computed(() => true);

const myPoint = computed<number | undefined>(() => me.value?.point);

// ============================================================
// 👇 新增：视频生成与播放控制
// ============================================================
const generateVideoModalVisible = ref(false);
const activeVideoModal = ref(false);
const activeVideo = ref<PetVideoPublic | null>(null);

// 处理视频生成成功的回调
async function onVideoGenerated() {
  pendingVideoData.value = null; // 清空
  await refreshPetVideos();
  await refreshMe(); // 刷新用户 vnum
}

// 处理点击生成视频按钮
function handleCreateVideo() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }

  // 先检查相册照片（头像太小，千问不认）
  if (!photos.value || photos.value.length === 0) {
    showDialog({
      title: t("no_album_photos_title"),
      message: t("no_album_photos_msg"),
      confirmButtonText: t("btn_i_know"),
    });
    return;
  }

  if ((me.value.vnum || 0) <= 0) {
    let msgHtml = `<div style="text-align:left; font-size:14px; line-height:1.9; padding: 6px 2px; color: #5D4737;">`;

    msgHtml += `<div style="background:#FFF5EB; border:1px solid #F5D7B8; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:13px; color:#A85A1A; line-height:1.6;">`;
    msgHtml += `<span style="font-size:15px;">💡</span> ${t("video_credits_not_purchasable")}`;
    msgHtml += `</div>`;
    msgHtml += `<p style="margin:0 0 10px 0; font-weight:600; color:#3B2E24;">${t("video_credits_ways_to_earn")}</p>`;
    msgHtml += `<ul style="padding:0; margin:0; list-style:none; display:flex; flex-direction:column; gap:10px;">`;

    msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">1</span><span>${t("video_credits_free")}</span></li>`;
    msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">2</span><span>${t("video_credits_plus")}</span></li>`;
    msgHtml += `<li style="display:flex; align-items:flex-start; gap:10px;"><span style="flex-shrink:0; width:22px; height:22px; border-radius:50%; background:#FFE4CC; color:#C46B2C; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:center;">3</span><span>${t("video_credits_gift")}</span></li>`;
    msgHtml += `</ul></div>`;

    showDialog({
      title: t("video_credits_insufficient_title"),
      message: msgHtml,
      allowHtml: true,
      confirmButtonText: t("btn_i_know"),
    });
    return;
  }

  // 有次数，直接打开生成弹窗
  generateVideoModalVisible.value = true;
}

// 处理播放视频
function handlePlayVideo(video: PetVideoPublic) {
  activeVideo.value = video;
  activeVideoModal.value = true;
}

// 处理强制下载视频
async function handleDownloadVideo(videoId: number) {
  if (!pet.value) return;
  const video = petVideos.value?.find((v) => v.id === videoId);
  if (!video || !video.videoUrl) {
    showToast(t("video_not_found"));
    return;
  }

  const loadingToast = showToast({
    type: "loading",
    message: t("downloading"),
    duration: 0,
    forbidClick: true,
  });

  try {
    const response = await fetch(video.videoUrl);
    if (!response.ok) throw new Error("Network error");

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `${pet.value.name}-memory.mp4`;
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

// ============================================================
// 👇 新增：送礼后视频播放逻辑
// ============================================================
// 计算当前要播放的视频（优先开心，否则随机）
const targetGiftVideo = computed(() => {
  if (!petVideos.value || petVideos.value.length === 0) return null;

  // 1. 优先寻找动作类型为“开心”的视频 (根据你的动作ID joyful_sweet 匹配)
  const happyVideo = petVideos.value.find(
    (v) => v.actionType === "joyful_sweet" || v.actionType.includes("开心")
  );
  if (happyVideo) return happyVideo;

  // 2. 没有开心的，则随机选一个
  const randomIndex = Math.floor(Math.random() * petVideos.value.length);
  return petVideos.value[randomIndex];
});

// 预加载视频到浏览器缓存
function preloadGiftVideo() {
  const video = targetGiftVideo.value;
  if (!video || !video.videoUrl) return;

  // 创建一个隐藏的 video 标签，让浏览器提前拉取数据
  const preloadPlayer = document.createElement("video");
  preloadPlayer.src = video.videoUrl;
  preloadPlayer.preload = "auto";
  preloadPlayer.muted = true; // 静音预加载，防止自动播放声音
  preloadPlayer.style.display = "none";
  document.body.appendChild(preloadPlayer);
  preloadPlayer.load();

  // 预热完成后清理 DOM（数据已进缓存）
  setTimeout(() => {
    document.body.removeChild(preloadPlayer);
  }, 10000); // 10秒后清理，给足下载时间
}

// 👇 新增：待保存视频状态
const pendingVideoData = ref<{ id: number; tempUrl: string; aspectRatio: string } | null>(
  null
);

async function checkPendingVideo() {
  if (!canManageVideos.value) return;
  try {
    const res = await $api<{ data: any }>(`/api/pets/${slug.value}/videos/pending`);
    if (res?.data) {
      pendingVideoData.value = res.data;
      generateVideoModalVisible.value = true; // 自动弹窗
    }
  } catch (err) {
    console.warn("检查待保存视频失败", err);
  }
}

// ============================================================
// 👇 合成背景图逻辑（不进入 SSR，onMounted 中触发）
// ============================================================
const bgpicLoading = ref(false);
const bgpicIsError = ref(false);
const bgpicTimedOut = ref(false);
const heroBgpic = computed(() => pet.value?.bgpic || "");

let bgpicPollTimer: ReturnType<typeof setInterval> | null = null;
const BGPIC_CHECK_TIMEOUT_MS = 45000;
const BGPIC_POLL_INTERVAL_MS = 5000;
const BGPIC_POLL_MAX_TIMES = 36;

function clearBgpicPolling() {
  if (bgpicPollTimer) { clearInterval(bgpicPollTimer); bgpicPollTimer = null; }
}

async function runBgpicPipeline(tempUrl: string) {
  const response = await fetch(tempUrl);
  if (!response.ok) throw new Error(`下载失败: ${response.status}`);
  const rawBlob = await response.blob();
  const webpBlob = await blobToWebpBlob(rawBlob);
  const filename = buildFilename("webp");
  const { url: ossUrl } = await uploadToOss(webpBlob, filename, {
    fdir: "pet_pbgs",
  });
  await $api(`/api/pets/${slug.value}/bgpic`, {
    method: "POST",
    body: { bgpicUrl: ossUrl },
  });
  if (pet.value) pet.value.bgpic = ossUrl;
  await refreshPet();
  bgpicLoading.value = false;
  bgpicTimedOut.value = false;
}

async function startBgpicPolling(checkUrl: string) {
  clearBgpicPolling();
  bgpicLoading.value = false;
  bgpicTimedOut.value = true;
  let polls = 0;
  let inFlight = false;
  bgpicPollTimer = setInterval(async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      polls++;
      const res = await $api<{ tempUrl?: string; expiresAt?: string; generating?: boolean }>(checkUrl, {
        method: "GET",
      });
      if (res?.tempUrl) {
        clearBgpicPolling();
        bgpicTimedOut.value = false;
        bgpicLoading.value = true;
        await runBgpicPipeline(res.tempUrl);
        return;
      }
      if (!res?.generating) {
        clearBgpicPolling();
        bgpicTimedOut.value = false;
        try { await refreshPet(); } catch { /* 刷新失败留给用户手动刷新 */ }
        return;
      }
      if (polls >= BGPIC_POLL_MAX_TIMES) {
        clearBgpicPolling();
        bgpicTimedOut.value = false;
        bgpicIsError.value = true;
        setTimeout(() => (bgpicIsError.value = false), 1500);
      }
    } catch (err: any) {
      const status = err?.statusCode ?? err?.response?.status;
      if (status) {
        clearBgpicPolling();
        bgpicTimedOut.value = false;
        bgpicIsError.value = true;
        setTimeout(() => (bgpicIsError.value = false), 1500);
      }
    } finally {
      inFlight = false;
    }
  }, BGPIC_POLL_INTERVAL_MS);
}

/** 将下载到的图片 Blob 转为 webp Blob */
async function blobToWebpBlob(blob: Blob, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");
    ctx.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
        "image/webp",
        quality
      );
    });
  } finally {
    bitmap.close();
  }
}

const canGenerateBgpic = computed(() => {
  if (!pet.value) return false;
  // 已有背景图：仅管理员可见（用于重新生成替换）
  if (pet.value.bgpic) return isAdmin.value;
  // 无背景图：主人或管理员均可生成
  return isOwner.value || isAdmin.value;
});

async function initBgpic() {
  if (import.meta.server) return;
  await nextTick();
  if (!pet.value) return;
  // 已有背景图时，仅管理员可重新生成（覆盖）
  if (pet.value.bgpic && !isAdmin.value) return;

  // 管理员覆盖现有背景图前二次确认，避免误触
  if (pet.value.bgpic && isAdmin.value) {
    try {
      await showConfirmDialog({
        title: t("bgpic_confirm_title"),
        message: t("bgpic_confirm_msg"),
        confirmButtonText: t("rainbow_bg_btn_regen"),
        cancelButtonText: t("btn_cancel"),
      });
    } catch {
      return;
    }
  }

  bgpicLoading.value = true;
  bgpicIsError.value = false;
  bgpicTimedOut.value = false;

  // 2) 管理员重新生成（已有 bgpic）：跳过本地临时图复用，强制后端全新合成
  const isRegen = isAdmin.value && !!pet.value.bgpic;
  let tempUrl = pet.value.bgpicTempUrl || "";
  const expiresAt = pet.value.bgpicTempExpiresAt;
  const hasValidTemp =
    !isRegen &&
    tempUrl &&
    expiresAt &&
    new Date(expiresAt).getTime() > Date.now();

  if (!hasValidTemp) {
    // 3) 没有有效临时 URL → 调后端合成（管理员带 force=1 触发覆盖式重合成）
    const checkUrl = isRegen
      ? `/api/pets/${slug.value}/bgpic/check?force=1`
      : `/api/pets/${slug.value}/bgpic/check`;

    // 带 45s 超时：移动端长连接可能被网关静默掐断，Promise 永不返回
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), BGPIC_CHECK_TIMEOUT_MS);

    try {
      const res = await $api<{ tempUrl?: string; expiresAt?: string; generating?: boolean }>(checkUrl, {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res?.tempUrl) {
        tempUrl = res.tempUrl;
      } else if (res?.generating) {
        await startBgpicPolling(checkUrl);
        return;
      } else {
        bgpicLoading.value = false;
        try { await refreshPet(); } catch { /* ignore */ }
        return;
      }
    } catch (err) {
      clearTimeout(timeoutId);
      // 超时(abort)不报错：后端仍在生成，改轮询 check 直到拿到结果
      if (controller.signal.aborted) {
        await startBgpicPolling(checkUrl);
      } else {
        console.error("合成背景图失败:", err);
        bgpicLoading.value = false;
        bgpicIsError.value = true;
        setTimeout(() => (bgpicIsError.value = false), 1000);
      }
      return;
    }
  }

  try {
    await runBgpicPipeline(tempUrl);
  } catch (err) {
    console.error("合成背景图失败:", err);
    bgpicLoading.value = false;
    bgpicTimedOut.value = false;
    bgpicIsError.value = true;
    setTimeout(() => (bgpicIsError.value = false), 1000);
  }
}

// ============================================================
// 👇 新增：点赞逻辑
// ============================================================
const hasLiked = ref(false);
const isLiking = ref(false);

const memoirModalVisible = ref(false);

const clientReady = ref(false);

onMounted(() => {
  clientReady.value = true;
  if (import.meta.client && slug.value) {
    const liked = localStorage.getItem(`liked_pet_${slug.value}`);
    if (liked === "true") {
      hasLiked.value = true;
    }
  }

  if (import.meta.client) {
    const runAfterLoad = () => {
      setTimeout(() => {
        checkPendingVideo();
        maybePromptCompleteProfile();
      }, 300);
    };
    if (document.readyState === "complete") {
      runAfterLoad();
    } else {
      window.addEventListener("load", runAfterLoad, { once: true });
    }
  }
});

async function handleLike() {
  if (hasLiked.value || isLiking.value || !pet.value) return;

  isLiking.value = true;
  try {
    const res = await $api<{ likeCount: number }>(`/api/pets/${slug.value}/like`, {
      method: "POST",
    });
    pet.value.likeCount = res.likeCount;
    hasLiked.value = true;
    localStorage.setItem(`liked_pet_${slug.value}`, "true");
  } catch (err: any) {
    showToast(err?.data?.error || t("like_failed"));
  } finally {
    isLiking.value = false;
  }
}

const isFavoriting = ref(false);

async function handleFavorite() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  if (isFavoriting.value || !pet.value) return;

  isFavoriting.value = true;
  try {
    const res = await $api<{ favorited: boolean; favoriteCount: number }>(`/api/pets/${slug.value}/favorite`, { method: "POST" });
    pet.value.favoriteCount = res.favoriteCount;
    showToast(res.favorited ? t("pet_favorited_success") : t("pet_unfavorited_success"));
  } catch (err: any) {
    showToast(err?.data?.error || t("msg_operation_failed"));
  } finally {
    isFavoriting.value = false;
  }
}

// ============================================================
// 礼物循环飘屏动画（任何宠物有未过期礼物都生效，仅客户端）
// ============================================================
type GiftParticle = {
  id: number;
  giftIndex: number;
  left: number;
  top: number;
  size: number;
};

const config = useRuntimeConfig();
const giftAnimSpeed = Number(config.public.GIFT_ANIM_SPEED ?? 1);

const giftParticles = ref<GiftParticle[]>([]);
let giftAnimTimer: ReturnType<typeof setInterval> | null = null;
let giftParticleId = 0;
let currentGiftIdx = 0;

const activeGifts = computed(() => {
  const records = giftRecords.value ?? [];
  const seen = new Set<number>();
  const result: { giftId: number; name: string; imageUrl: string; bigImageUrl: string; isVip: boolean }[] = [];
  for (const r of records) {
    if (r.expireSeconds && r.createdAt) {
      const sentTime = new Date(r.createdAt).getTime();
      const elapsed = (Date.now() - sentTime) / 1000;
      if (elapsed >= r.expireSeconds) continue;
    }
    if (!seen.has(r.giftId)) {
      seen.add(r.giftId);
      result.push({
        giftId: r.giftId,
        name: r.giftName,
        imageUrl: r.giftImageUrl,
        bigImageUrl: r.bigImageUrl || '',
        isVip: !!r.isVip,
      });
    }
  }
  return result;
});

// 普通礼物（非 VIP 大图）：继续走随机位置小图标粒子
const activeNormalGifts = computed(() =>
  activeGifts.value.filter((g) => !(g.isVip && g.bigImageUrl))
);

// ---------- VIP 大图"神迹浮现"：每条记录展示一次，播完即止 ----------
type VipQueueItem = {
  recordId: number;
  name: string;
  bigImageUrl: string;
  imageUrl: string;
};
const vipGiftQueue = computed<VipQueueItem[]>(() => {
  const records = giftRecords.value ?? [];
  const now = Date.now();
  return records
    .filter((r) => r.isVip && r.bigImageUrl)
    .filter((r) => {
      if (r.expireSeconds && r.createdAt) {
        const sentTime = new Date(r.createdAt).getTime();
        if (now - sentTime >= r.expireSeconds * 1000) return false;
      }
      return true;
    })
    .map((r) => ({
      recordId: r.id,
      name: r.giftName,
      bigImageUrl: r.bigImageUrl || "",
      imageUrl: r.giftImageUrl,
    }));
});

type VipShowcase = { id: number; queueIndex: number };
const vipGiftShowcases = ref<VipShowcase[]>([]);
let vipShowcaseId = 0;
let vipQueueTimer: ReturnType<typeof setTimeout> | null = null;
let vipQueueIndex = 0;
const VIP_SHOWCASE_DURATION = 8000;

function stopGiftAnim() {
  if (giftAnimTimer) { clearInterval(giftAnimTimer); giftAnimTimer = null; }
  giftParticles.value = [];
  stopVipShowcase();
}

type ActiveGift = { name?: string; bigImageUrl?: string; isVip?: boolean };
function isPremiumGift(gift?: ActiveGift) {
  if (!gift) return false;
  if (!gift.name) return false;
  const lower = gift.name.toLowerCase();
  return lower.includes("wings") || lower.includes("crown") || lower.includes("天使之翼") || lower.includes("王冠");
}

function spawnNextGiftParticle() {
  const gifts = activeNormalGifts.value;
  if (!gifts || gifts.length === 0) return;
  const giftIdx = currentGiftIdx % gifts.length;
  const currentGift = gifts[giftIdx];
  if (!currentGift) return;
  const premium = isPremiumGift(currentGift);
  const particle: GiftParticle = {
    id: giftParticleId++,
    giftIndex: giftIdx,
    left: 5 + Math.random() * 85,
    top: 10 + Math.random() * 75,
    size: premium ? 96 + Math.random() * 32 : 48 + Math.random() * 24,
  };
  giftParticles.value.push(particle);
  setTimeout(() => { giftParticles.value = giftParticles.value.filter(p => p.id !== particle.id); }, premium ? 5500 : 4000);
  currentGiftIdx++;
}

function playNextFromQueue() {
  const queue = vipGiftQueue.value;
  if (vipQueueIndex >= queue.length) return;
  const showcase: VipShowcase = { id: vipShowcaseId++, queueIndex: vipQueueIndex };
  vipGiftShowcases.value.push(showcase);
  setTimeout(() => { vipGiftShowcases.value = vipGiftShowcases.value.filter(s => s.id !== showcase.id); }, VIP_SHOWCASE_DURATION);
  vipQueueIndex++;
  vipQueueTimer = setTimeout(playNextFromQueue, VIP_SHOWCASE_DURATION);
}

function startVipShowcase() {
  if (import.meta.server) return;
  stopVipShowcase();
  const queue = vipGiftQueue.value;
  if (queue.length === 0) return;
  vipQueueIndex = 0;
  playNextFromQueue();
}

function stopVipShowcase() {
  if (vipQueueTimer) { clearTimeout(vipQueueTimer); vipQueueTimer = null; }
  vipGiftShowcases.value = [];
}

function startGiftAnim() {
  if (import.meta.server) return;
  stopGiftAnim();
  const gifts = activeNormalGifts.value;
  if (gifts && gifts.length > 0) {
    const baseInterval = gifts.length >= 3 ? 1000 : gifts.length === 2 ? 1500 : 3000;
    const interval = Math.max(400, baseInterval / giftAnimSpeed);
    spawnNextGiftParticle();
    giftAnimTimer = setInterval(spawnNextGiftParticle, interval);
  }
  startVipShowcase();
}

onMounted(() => { startGiftAnim(); });
watch(() => activeGifts.value.length, () => startGiftAnim());
onBeforeUnmount(() => { stopGiftAnim(); });

// ============================================================
// 背景音乐逻辑 (全交互触发)
// ============================================================
const audio = ref<HTMLAudioElement | null>(null);
const isMusicPlaying = ref(false);
const isMusicEnded = ref(false);
let hasBoundEvents = false;

function handleUserInteraction() {
  if (!audio.value || isMusicPlaying.value) return;
  audio.value
    .play()
    .then(() => {
      isMusicPlaying.value = true;
      removeGlobalEvents();
    })
    .catch((e) => {
      console.warn("交互触发播放失败，等待下次操作", e);
    });
}

function bindGlobalEvents() {
  if (hasBoundEvents || import.meta.server) return;
  hasBoundEvents = true;
  window.addEventListener("pointerdown", handleUserInteraction, { passive: true });
  window.addEventListener("mousedown", handleUserInteraction, { passive: true });
  window.addEventListener("scroll", handleUserInteraction, { passive: true });
  window.addEventListener("wheel", handleUserInteraction, { passive: true });
  window.addEventListener("keydown", handleUserInteraction, { passive: true });
  window.addEventListener("click", handleUserInteraction, { passive: true });
}

function removeGlobalEvents() {
  if (!hasBoundEvents || import.meta.server) return;
  hasBoundEvents = false;
  window.removeEventListener("pointerdown", handleUserInteraction);
  window.removeEventListener("mousedown", handleUserInteraction);
  window.removeEventListener("scroll", handleUserInteraction);
  window.removeEventListener("wheel", handleUserInteraction);
  window.removeEventListener("keydown", handleUserInteraction);
  window.removeEventListener("click", handleUserInteraction);
}

function initBackgroundMusic() {
  if (import.meta.server) return;
  if (audio.value) return;

  let musicUrl = "";
  const festivalName = getCurrentFestivalName();
  if (festivalName) {
    musicUrl = `https://music.petmemory.me/${festivalName}.mp3`;
  } else {
    const randomIndex = Math.floor(Math.random() * 10) + 1;
    musicUrl = `https://music.petmemory.me/heaven${randomIndex}.mp3`;
  }

  audio.value = new Audio(musicUrl);
  audio.value.volume = 0.5;
  audio.value.loop = false;

  audio.value.addEventListener("ended", () => {
    isMusicPlaying.value = false;
    isMusicEnded.value = true;
  });

  audio.value
    .play()
    .then(() => {
      isMusicPlaying.value = true;
    })
    .catch((err) => {
      console.log("等待用户交互以播放背景音乐", err);
      bindGlobalEvents();
    });
}

function toggleMusic() {
  if (!audio.value) return;
  removeGlobalEvents();

  if (isMusicPlaying.value) {
    audio.value.pause();
    isMusicPlaying.value = false;
  } else {
    if (isMusicEnded.value) {
      audio.value.currentTime = 0;
      isMusicEnded.value = false;
    }
    audio.value
      .play()
      .then(() => {
        isMusicPlaying.value = true;
      })
      .catch((err) => {
        console.error("播放失败", err);
        showToast(t("audio_play_failed"));
      });
  }
}

watch(
  () => pet.value,
  () => {
    if (import.meta.client) initBackgroundMusic();
  },
  { immediate: true }
);

// ============================================================
// 心情表情字符映射
// ============================================================
const moodEmoji = computed(() => {
  if (!pet.value) return "🙂";
  const score = pet.value.moodScore;
  if (score >= 100) return "😁";
  if (score > 0) return "😊";
  return "🙂";
});

onBeforeUnmount(() => {
  removeGlobalEvents();
  clearBgpicPolling();
  if (audio.value) {
    audio.value.pause();
    audio.value.src = "";
    audio.value = null;
  }
});

// ============================================================
// VIP 权益弹窗 & 编辑弹窗
// ============================================================
const lifetimeVipModalVisible = ref(false);
const subVipModalVisible = ref(false);
const editPetModalVisible = ref(false);

const editablePet = computed<EditablePet | null>(() => {
  if (!pet.value) return null;
  return {
    id: pet.value.id,
    slug: pet.value.slug,
    name: pet.value.name,
    species: pet.value.species,
    breed: pet.value.breed,
    hometown: pet.value.hometown,
    personality: pet.value.personality,
    soundEffect: pet.value.soundEffect,
    birthday: pet.value.birthday,
    leaveDate: pet.value.leaveDate,
    status: pet.value.status ?? 1,
  };
});

function handleEdit() {
  editPetModalVisible.value = true;
}

// ============================================================
// 缺失非必填字段检测 & 自动提示
// ============================================================

const missingOptionalCount = computed(() => {
  const p = pet.value
  if (!p) return 0
  let n = 0
  if (!p.breed?.trim()) n++
  if (!p.hometown?.trim()) n++
  if (!p.personality?.trim()) n++
  if (!p.birthday) n++
  if (!p.leaveDate) n++
  return n
})

const PROMPT_DISMISSED_KEY = () => `pet_prompt_dismissed_${slug.value}`

function maybePromptCompleteProfile() {
  if (import.meta.server) return
  if (!isOwner.value || !pet.value) return
  if (missingOptionalCount.value === 0) return
  if (localStorage.getItem(PROMPT_DISMISSED_KEY()) === '1') return

  showConfirmDialog({
    title: t('profile_complete_title'),
    message: t('profile_complete_msg', { count: missingOptionalCount.value }),
    confirmButtonText: t('btn_go_fill'),
    cancelButtonText: t('btn_later'),
  })
    .then(() => { editPetModalVisible.value = true })
    .catch(() => { localStorage.setItem(PROMPT_DISMISSED_KEY(), '1') })
}

async function onPetUpdated(updated: PetPublic) {
  if (!pet.value) return;
  pet.value = { ...pet.value, ...updated };
  try {
    const freshData = await $api<PetDetail>(`/api/pets/${slug.value}`);
    pet.value = freshData;
  } catch (err) {
    console.warn("拉取最新数据失败，使用局部更新", err);
  }
  localStorage.removeItem(PROMPT_DISMISSED_KEY())
}

// ============================================================
// 相册上传及管理
// ============================================================
const uploadPhotoModalVisible = ref(false);

function handleUploadPhoto() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  uploadPhotoModalVisible.value = true;
}

function onPhotosUploaded(list: PhotoPublic[]) {
  photos.value = list;
}

const editMode = ref(false);

function toggleEditMode() {
  editMode.value = !editMode.value;
}

watch(
  () => photos.value?.length ?? 0,
  (len) => {
    if (len === 0) editMode.value = false;
  }
);

const videoEditMode = ref(false);

function toggleVideoEditMode() {
  videoEditMode.value = !videoEditMode.value;
}

watch(
  () => petVideos.value?.length ?? 0,
  (len) => {
    if (len === 0) videoEditMode.value = false;
  }
);

async function handleDeletePhoto(photo: PhotoPublic) {
  if (!pet.value) return;
  try {
    await showConfirmDialog({
      title: t("dialog_delete_photo_title"),
      message: t("dialog_delete_photo_desc"),
      confirmButtonText: t("btn_delete"),
      cancelButtonText: t("btn_cancel"),
      confirmButtonColor: "#C25A5A",
    });
  } catch {
    return;
  }
  try {
    await $api(`/api/pets/${pet.value.slug}/photos/${photo.id}`, {
      method: "DELETE",
    });
    photos.value = (photos.value ?? []).filter((p) => p.id !== photo.id);
    showToast({ type: "success", message: t("msg_deleted") });
  } catch (err: any) {
    showToast(
      err?.data?.error || err?.data?.message || err?.message || t("msg_delete_failed")
    );
  }
}

function handlePhotoClick(photo: PhotoPublic) {
  if (editMode.value) return;
  if (!photos.value || photos.value.length === 0) return;
  showImagePreview({
    images: photos.value.map((p) => p.imageUrl),
    startPosition: photos.value.findIndex((p) => p.id === photo.id),
    closeable: true,
    loop: false,
  });
}

// ============================================================
// 留言、赠礼、对话
// ============================================================
const messageModalVisible = ref(false);

function handleMessage() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  messageModalVisible.value = true;
}

async function onMessageCreated(message: MessagePublic) {
  if (!messages.value) return;
  messages.value = {
    items: [message, ...messages.value.items],
    total: messages.value.total + 1,
  };
  if (message.earnedBonus) {
    showToast({ type: "success", message: t("msg_bonus_earned") });
    await refreshMe();
  }
}

async function handleDeleteMessage(message: MessagePublic) {
  if (!pet.value) return;
  try {
    await showConfirmDialog({
      title: t("dialog_delete_msg_title"),
      message: t("dialog_delete_msg_desc"),
      confirmButtonText: t("btn_delete"),
      cancelButtonText: t("btn_cancel"),
      confirmButtonColor: "#C25A5A",
    });
  } catch {
    return;
  }
  try {
    await $api(`/api/pets/${pet.value.slug}/messages/${message.id}`, {
      method: "DELETE",
    });
    if (messages.value) {
      messages.value = {
        items: messages.value.items.filter((m) => m.id !== message.id),
        total: messages.value.total - 1,
      };
    }
    showToast({ type: "success", message: t("msg_deleted") });
  } catch (err: any) {
    showToast(
      err?.data?.error || err?.data?.message || err?.message || t("msg_delete_failed")
    );
  }
}

const loadingMoreMessages = ref(false);
const hasMoreMessages = computed(
  () => !!messages.value && messages.value.items.length < messages.value.total
);

async function loadMoreMessages() {
  if (
    !pet.value ||
    !messages.value ||
    loadingMoreMessages.value ||
    !hasMoreMessages.value
  )
    return;
  loadingMoreMessages.value = true;
  try {
    const more = await $api<MessagePage>(
      `/api/pets/${pet.value.slug}/messages?limit=${PAGE_SIZE}&offset=${messages.value.items.length}`
    );
    messages.value = {
      items: [...messages.value.items, ...more.items],
      total: more.total,
    };
  } catch (err: any) {
    showToast(err?.data?.error || t("common_load_failed"));
  } finally {
    loadingMoreMessages.value = false;
  }
}

const giftModalVisible = ref(false);
const buyGiftModalVisible = ref(false);

function handleGift() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  // 👇 点击赠礼按钮时，立刻开始后台缓存视频
  preloadGiftVideo();
  giftModalVisible.value = true;
}

function handleGoBuy() {
  giftModalVisible.value = false;
  buyGiftModalVisible.value = true;
}

async function refreshMe() {
  if (!me.value) return;
  try {
    const res = await $api<MeResponse>("/api/auth/me");
    if (res?.user) me.value = res.user;
  } catch {}
}

async function onBuyGiftSuccess() {
  await refreshMe();
}

async function onGiftsSent(summary: PetGiftSummary[]) {
  giftSummary.value = summary;
  // 提前缓存宠物快照：弱网下 refreshPet 失败时 Nuxt 会置 error/清空 pet，
  // 导致内容区被切走（白屏）、弹窗文案缺名字
  const petSnapshot = pet.value;
  const petName = pet.value?.name || "";
  await Promise.allSettled([
    refreshGiftRecords(),
    refreshPet(),
    refreshMe(),
    refreshMessages(),
    refreshPublicChat(),
  ]);
  // 礼物已送达，刷新失败不应踢出页面：清掉 refresh 产生的 error，必要时恢复旧数据
  error.value = undefined;
  if (!pet.value && petSnapshot) pet.value = petSnapshot;
  showToast({ type: "success", message: t("gift_bonus_points") });

  // 播放宠物叫声
  if (pet.value?.soundEffect) {
    const soundUrl = `https://music.petmemory.me/${pet.value.soundEffect}.mp3`;
    const soundAudio = new Audio(soundUrl);
    soundAudio.volume = 0.8;
    soundAudio.play().catch((err) => {
      console.warn("播放宠物叫声失败 (可能是浏览器自动播放策略限制):", err);
    });
  }

  // 👇 新增：判断是否有视频
  const hasVideos = petVideos.value && petVideos.value.length > 0;
  // 手机端不自动播放视频（iOS autoplay 限制 + 避免媒体叠加白屏），统一弹窗感谢
  const isMobileDevice =
    import.meta.client && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (hasVideos && !isMobileDevice) {
    // 如果有视频，走之前的逻辑：弹出并播放视频
    const videoToPlay = targetGiftVideo.value;
    if (videoToPlay) {
      setTimeout(() => {
        activeVideo.value = videoToPlay;
        activeVideoModal.value = true;
      }, 600);
    }
  } else {
    // 👇 如果还没有视频，弹出情感化提示语
    const title = t("gift_received_title");
    let msgHtml = `<div style="text-align:center; font-size: 15px; line-height: 1.6; padding: 10px 0;">`;

    msgHtml += `<p>${t("gift_received_msg", { name: petName })}</p>`;
    if (isOwner.value) {
      msgHtml += `<p style="margin-top:12px; font-size:13px; color:#7A6C61;">${t("gift_received_hint")}</p>`;
    }
    msgHtml += `</div>`;

    const confirmBtnText = isOwner.value ? t("go_generate_video") : t("btn_i_know");
    const cancelBtnText = t("btn_cancel");

    // 👇 使用 showDialog 替代原生弹窗
    showDialog({
      title,
      message: msgHtml,
      allowHtml: true,
      showCancelButton: isOwner.value, // 如果是主人，显示取消按钮
      confirmButtonText: confirmBtnText,
      cancelButtonText: cancelBtnText,
    })
      .then(() => {
        // 👇 只有主人点击了“去生成视频”，才打开生成弹窗
        if (isOwner.value) {
          generateVideoModalVisible.value = true;
        } else {
          // 非主人：点 "I got it" 后强制刷新页面，兜底恢复手机端白屏
          window.location.reload();
        }
      })
      .catch(() => {
        // 用户点击了取消或关闭弹窗，静默处理
      });
  }
}

const giftRecordModalVisible = ref(false);
const currentGiftRecord = ref<GiftRecordPublic | null>(null);

function handleGiftClick(record: GiftRecordPublic) {
  currentGiftRecord.value = record;
  giftRecordModalVisible.value = true;
}

const chatModalVisible = ref(false);

function handleChat() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  if (!isOwner.value) {
    showDialog({ message: t("vip_feature_chat_owner_only") });
    return;
  }
  const isSubVip = me.value.vipExpiresAt && new Date(me.value.vipExpiresAt) > new Date();
  chatModalVisible.value = true;
}

watch(chatModalVisible, async (visible) => {
  if (!visible) {
    await refreshPublicChat();
    showToast({ type: "success", message: t("chat_bonus_earned") });
    await refreshMe();
  }
});

// ============================================================
// 时间格式化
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

// ============================================================
// 兜底头像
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

const defaultOwnerAvatar =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
       <rect width="40" height="40" fill="#F5EEE4"/>
       <circle cx="20" cy="16" r="7" fill="#DCD0BF"/>
       <path d="M6 40c0-8 6-12 14-12s14 4 14 12z" fill="#DCD0BF"/>
     </svg>`
  );

// ============================================================
// 物种聚合页链接（用于空 bio 时的内部链接）
// ============================================================
const speciesMemorialLink = computed(() => {
  const s = pet.value?.species?.toLowerCase() || '';
  if (s === 'dog') return '/dog-memorial';
  if (s === 'cat') return '/cat-memorial';
  if (['bird', 'rabbit', 'hamster', 'fish'].includes(s)) return '/bird-memorial';
  return '';
});

// ============================================================
// 简介拼接
// ============================================================
const genderText = computed(() => {
  if (!pet.value) return "";
  return pet.value.gender === 1
    ? t("gender_boy")
    : pet.value.gender === 2
    ? t("gender_girl")
    : "";
});

const introParts = computed(() => {
  if (!pet.value) return [];
  const p = pet.value;
  const parts: string[] = [];
  const isEn = locale.value === "en";

  if (p.species && p.breed)
    parts.push(`${t("intro_is_a")} ${p.species}${t("intro_breed_is")}${isEn ? " " : ""}${p.breed}`);
  else if (p.species) parts.push(`${t("intro_is_a")} ${p.species}`);
  else if (p.breed) parts.push(`${t("intro_breed_only")}${isEn ? " " : ""}${p.breed}`);

  if (genderText.value) parts.push(genderText.value);
  if (p.hometown) parts.push(`${t("from")}${isEn ? " " : ""}${p.hometown}`);
  if (p.birthday) parts.push(isEn ? `${t("intro_born_on")} ${p.birthday}` : `${p.birthday} ${t("intro_born_on")}`);
  if (p.leaveDate) parts.push(t("intro_leave_date", { date: p.leaveDate }));

  return parts;
});

// ============================================================
// 分享功能（仅主人可见）
// ============================================================
const shareModalVisible = ref(false);

const shareUrl = computed(() => {
  if (!pet.value) return "";
  return `https://petmemory.me${getPetUrl(pet.value)}`;
});

const shareText = computed(() => {
  if (!pet.value) return "";
  return `Visit the memorial page of ${pet.value.name} on PetMemory`;
});

function handleShare() {
  shareModalVisible.value = true;
}

function shareToX() {
  const url = encodeURIComponent(shareUrl.value);
  const text = encodeURIComponent(shareText.value);
  window.open(`https://x.com/intent/tweet?url=${url}&text=${text}`, "_blank");
  shareModalVisible.value = false;
}

function shareToFacebook() {
  const url = encodeURIComponent(shareUrl.value);
  window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank");
  shareModalVisible.value = false;
}

function shareToReddit() {
  const url = encodeURIComponent(shareUrl.value);
  const title = encodeURIComponent(shareText.value);
  window.open(`https://www.reddit.com/submit?url=${url}&title=${title}`, "_blank");
  shareModalVisible.value = false;
}

function shareToPinterest() {
  const url = encodeURIComponent(shareUrl.value);
  const media = encodeURIComponent(pet.value?.avatarUrl || "");
  const description = encodeURIComponent(shareText.value);
  window.open(
    `https://www.pinterest.com/pin/create/button/?url=${url}&media=${media}&description=${description}`,
    "_blank"
  );
  shareModalVisible.value = false;
}

function shareToTelegram() {
  const url = encodeURIComponent(shareUrl.value);
  const text = encodeURIComponent(shareText.value);
  window.open(`https://t.me/share/url?url=${url}&text=${text}`, "_blank");
  shareModalVisible.value = false;
}

async function copyShareLink() {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(shareUrl.value);
      showToast({
        type: "success",
        message: t("share_link_copied") || "Link copied to clipboard",
      });
      return;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = shareUrl.value;
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    showToast(ok ? t("share_link_copied") : t("copy_failed"));
  } catch {
    showToast(t("copy_failed"));
  }
}

// ============================================================
// 👇 新增：回忆录和 VIP 升级逻辑
// ============================================================
const upgradeVipModalVisible = ref(false);

const isSubVipActive = computed(() => {
  if (!me.value) return false;
  return !!me.value.vipExpiresAt && new Date(me.value.vipExpiresAt) > new Date();
});

function handleMemoir() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  memoirModalVisible.value = true;
}

async function onUpgradeVipSuccess() {
  showToast({
    type: "success",
    message: t("vip_subscribe_success") || "支付成功！正在同步 VIP 状态...",
    duration: 3000,
  });
  let attempts = 0;
  const timer = setInterval(async () => {
    attempts++;
    await refreshMe();
    if (isSubVipActive.value) {
      clearInterval(timer);
      showToast({ type: "success", message: "VIP 特权已生效！" });
    }
    if (attempts >= 15) {
      clearInterval(timer);
    }
  }, 2000);
}

// ============================================================
// 👇 新增：导出图片与 HTML 逻辑
// ============================================================
const posterBase64 = reactive({
  avatar: "",
  photos: [] as string[],
  gifts: [] as string[],
});

const convertUrlToBase64 = async (url: string): Promise<string> => {
  if (!url) return "";
  try {
    const timeStampedUrl = url.includes("?")
      ? `${url}&_t=${Date.now()}`
      : `${url}?_t=${Date.now()}`;
    const response = await fetch(timeStampedUrl, { mode: "cors" });
    if (!response.ok) throw new Error("Fetch failed");
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/jpeg", 0.9));
            return;
          }
        } catch (err) {}
        resolve(url);
      };
      img.onerror = () => resolve(url);
      img.src = url;
    });
  }
};

const exportingImage = ref(false);

async function waitImagesDecoded(container: HTMLElement) {
  const imgs = Array.from(container.querySelectorAll("img"));
  const promises = imgs.map((img) => {
    if (img.complete && img.naturalHeight > 0) return Promise.resolve();
    return img.decode().catch(() => Promise.resolve());
  });
  await Promise.all(promises);
}

async function handleExportImage() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }
  exportingImage.value = true;
  const loadingToast = showToast({
    type: "loading",
    message: t("export_generating"),
    duration: 0,
    forbidClick: true,
  });
  try {
    const defaultSvgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#F5EEE4" /><circle cx="60" cy="52" r="22" fill="#DCD0BF" /><path d="M20 110c0-22 18-36 40-36s40 14 40 36z" fill="#DCD0BF" /></svg>`;
    const fallbackAvatar =
      "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(defaultSvgStr)));

    const avatarB64 = await convertUrlToBase64(pet.value?.avatarUrl || fallbackAvatar);
    const photosToConvert = photos.value?.slice(0, 3) || [];
    const photosB64 = await Promise.all(
      photosToConvert.map((p) => convertUrlToBase64(p.imageUrl))
    );
    const giftsToConvert = giftItems.value.slice(0, 6);
    const giftsB64 = await Promise.all(
      giftsToConvert.map((g) => convertUrlToBase64(g.giftImageUrl))
    );

    posterBase64.avatar = avatarB64;
    posterBase64.photos = photosB64;
    posterBase64.gifts = giftsB64;

    await nextTick();
    const node = document.getElementById("export-image-container") as HTMLElement;
    if (!node) throw new Error("Container not found");

    await waitImagesDecoded(node);
    await document.fonts.ready;
    await new Promise((resolve) => setTimeout(resolve, 200));

    const canvas = await html2canvas(node, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#F9F7F3",
      logging: false,
      imageTimeout: 15000,
      windowWidth: node.scrollWidth,
      windowHeight: node.scrollHeight,
    });

    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `${pet.value?.name || "pet"}-memorial.png`;
    link.href = dataUrl;
    link.click();
    showToast({ type: "success", message: t("export_success") });
  } catch (err) {
    console.error("导出图片失败", err);
    showToast({ type: "fail", message: t("export_failed") });
  } finally {
    loadingToast.close();
    exportingImage.value = false;
    posterBase64.avatar = "";
    posterBase64.photos = [];
    posterBase64.gifts = [];
  }
}

async function handleExportHtml() {
  if (!me.value) {
    showDialog({ message: t("msg_please_login") });
    return;
  }

  const loadingToast = showToast({
    type: "loading",
    message: t("packing_html"),
    duration: 0,
    forbidClick: true,
  });

  try {
    const documentClone = document.documentElement.cloneNode(true) as HTMLElement;
    documentClone.querySelectorAll("script").forEach((s) => s.remove());
    const exportLayer = documentClone.querySelector("#export-image-container");
    if (exportLayer) exportLayer.remove();

    const collectedCss: string[] = [];
    for (const styleLink of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
      const href = styleLink.getAttribute("href");
      if (!href) continue;
      try {
        const absolute = new URL(href, location.href).href;
        const res = await fetch(absolute, { mode: "cors" });
        if (!res.ok) continue;
        const text = (await res.text()).replace(
          /url\(\s*(['"]?)([^'"\)]+)\1\s*\)/g,
          (_m, _q: string, u: string) => {
            if (u.startsWith("data:") || /^https?:\/\//i.test(u)) return `url(${u})`;
            try {
              return `url("${new URL(u, absolute).href}")`;
            } catch {
              return `url(${u})`;
            }
          }
        );
        collectedCss.push(`/* ${absolute} */\n${text}`);
      } catch (err) {
        console.warn("导出：抓取 CSS 失败", href, err);
      }
    }
    document.querySelectorAll("style").forEach((s) => {
      if (s.textContent) collectedCss.push(s.textContent);
    });

    const headClone = documentClone.querySelector("head");
    headClone?.querySelectorAll('link[rel="stylesheet"], style').forEach((el) => el.remove());
    if (headClone && collectedCss.length) {
      const styleEl = document.createElement("style");
      styleEl.setAttribute("data-exported", "true");
      // 导出修复样式：OssImg 默认 width:100%/height:100% 在合并 CSS 后会覆盖
      // 父组件给头像限定的固定尺寸（如聊天气泡 32px 头像），导致头像以固有宽度
      // 参与 flex 布局（min-width:auto 阻止压缩），把气泡挤成逐字竖排。
      // 这里用 !important 强制固定尺寸的头像在导出页中正确生效。
      const exportFixCss = `
/* === 导出修复（export fix）=== */
.chat-msg__avatar {
  width: 32px !important;
  height: 32px !important;
  flex-shrink: 0 !important;
}
.chat-msg {
  width: 100% !important;
  max-width: 100% !important;
}
.chat-msg__bubble {
  min-width: 0 !important;
}
`;
      styleEl.textContent = collectedCss.join("\n") + "\n" + exportFixCss;
      headClone.insertBefore(styleEl, headClone.firstChild);
    }

    const zip = new JSZip();
    const imgFolder = zip.folder("images");
    const images = Array.from(documentClone.querySelectorAll("img"));
    let imgIndex = 0;

    for (const img of images) {
      const src = img.getAttribute("src");
      if (!src || src.startsWith("data:") || src.startsWith("./")) continue;

      try {
        const dataUrl = await convertUrlToBase64(src);
        if (dataUrl.startsWith("data:")) {
          const arr = dataUrl.split(",");
          const mimeMatch = arr[0]?.match(/:(.*?);/);
          const mime = mimeMatch ? mimeMatch[1] : "image/png";
          const bstr = atob(arr[1] || "");
          let n = bstr.length;
          const u8arr = new Uint8Array(n);
          while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
          }
          const blob = new Blob([u8arr], { type: mime });

          let ext = "png";
          if (mime === "image/jpeg") ext = "jpg";
          else if (mime === "image/webp") ext = "webp";
          else if (mime === "image/gif") ext = "gif";

          const filename = `img_${imgIndex++}.${ext}`;
          imgFolder?.file(filename, blob);
          img.setAttribute("src", `./images/${filename}`);
          img.removeAttribute("srcset");
        }
      } catch (err) {
        console.warn("部分图片下载失败，将保留原链接", src, err);
      }
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="${locale.value}">
      ${documentClone.innerHTML}
      </html>
    `;
    zip.file("index.html", htmlContent);

    const content = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(content);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${pet.value?.name || "pet"}-memorial.zip`;
    link.click();
    URL.revokeObjectURL(url);

    loadingToast.close();
    showToast({ type: "success", message: t("export_html_success") });
  } catch (err) {
    console.error("导出 HTML 打包失败", err);
    loadingToast.close();
    showToast({ type: "fail", message: t("export_failed") });
  }
}

// ============================================================
// SEO
// ============================================================
useSeoMeta({
  title: () =>
    pet.value
      ? `In Memory of ${pet.value.name} - ${pet.value.species || 'Pet'} Memorial | PetMemory`
      : 'Pet Memorial Page | PetMemory',
  description: () =>
    pet.value
      ? `${pet.value.name}'s ${pet.value.species?.toLowerCase() || 'pet'} memorial page. Honor and remember ${pet.value.name} with photos, stories, and a loving tribute. ${pet.value.bio || 'Visit this beautiful memorial created with love.'}`
      : 'A memorial page for a beloved pet on PetMemory.',
  ogTitle: () =>
    pet.value
      ? `In Memory of ${pet.value.name} - Pet Memorial`
      : 'Pet Memorial | PetMemory',
  ogDescription: () =>
    pet.value
      ? `${pet.value.name}'s memorial page on PetMemory. Honor and remember a beloved ${pet.value.species?.toLowerCase() || 'companion'}.`
      : 'A memorial page for a beloved pet on PetMemory.',
  ogImage: () => pet.value?.avatarUrl || 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
  ogType: 'profile',
  ogUrl: () => `https://petmemory.me/pets/${route.params.id}`,
  twitterCard: 'summary_large_image',
  twitterTitle: () =>
    pet.value
      ? `In Memory of ${pet.value.name} - Pet Memorial`
      : 'Pet Memorial | PetMemory',
  twitterDescription: () =>
    pet.value
      ? `${pet.value.name}'s memorial page on PetMemory. Honor and remember a beloved ${pet.value.species?.toLowerCase() || 'companion'}.`
      : 'A memorial page for a beloved pet on PetMemory.',
  twitterImage: () => pet.value?.avatarUrl || 'https://img.petmemory.me/pet_bgs/og-cover.jpg',
  robots: () => {
    const s = pet.value?.status;
    if (s === 0 || s === 2) return 'noindex, nofollow';
    return 'index, follow, max-image-preview:large';
  },
});
useHead(() => {
  let canonicalUrl = `https://petmemory.me/pets/${route.params.id}`;
  if (pet.value) {
    canonicalUrl = `https://petmemory.me${getPetUrl(pet.value)}`;
  }

  const ldJson = pet.value
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Animal',
            '@id': canonicalUrl,
            name: pet.value.name,
            species: pet.value.species || undefined,
            description: pet.value.bio || undefined,
            image: pet.value.avatarUrl
              ? { '@type': 'ImageObject', url: pet.value.avatarUrl }
              : undefined,
            url: canonicalUrl,
            identifier: pet.value.slug || String(pet.value.id || ''),
            category: 'memorial',
            isPartOf: {
              '@type': 'WebSite',
              name: 'PetMemory',
              url: 'https://petmemory.me',
            },
          },
          {
            '@type': 'WebPage',
            name: `In Memory of ${pet.value.name} - ${pet.value.species || 'Pet'} Memorial`,
            url: canonicalUrl,
            description: `${pet.value.name}'s memorial page on PetMemory. Honor and remember a beloved ${(pet.value.species || 'pet').toLowerCase()}.`,
            primaryImageOfPage: pet.value.avatarUrl || undefined,
            datePublished: pet.value.createdAt || undefined,
            about: {
              '@type': 'Animal',
              name: pet.value.name,
              species: pet.value.species || undefined,
            },
          },
        ],
      }
    : null;

  return {
    link: [{ rel: 'canonical', href: canonicalUrl }],
    script: ldJson
      ? [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(ldJson),
          },
        ]
      : [],
  };
});
</script>

<template>
  <div class="page">
    <!-- 普通礼物：随机位置小图标飘屏（保持原生 img，避免骨架屏闪烁） -->
    <div
      v-if="giftParticles.length && activeNormalGifts.length"
      class="gift-float-layer"
      aria-hidden="true"
    >
      <img
        v-for="p in giftParticles"
        :key="p.id"
        class="gift-float-item"
        :class="{ 'gift-float-item--premium': isPremiumGift(activeNormalGifts[p.giftIndex]) }"
        :src="activeNormalGifts[p.giftIndex]?.bigImageUrl || activeNormalGifts[p.giftIndex]?.imageUrl"
        :alt="activeNormalGifts[p.giftIndex]?.name"
        :style="{
          left: p.left + '%',
          top: p.top + '%',
          width: p.size + 'px',
          height: p.size + 'px',
        }"
        draggable="false"
      />
    </div>

    <!-- VIP 礼物：全屏居中大图"神迹浮现"（用 OssImg 享受 OSS 压缩/Retina srcset） -->
    <div
      v-if="vipGiftShowcases.length"
      class="vip-showcase-layer"
      aria-hidden="true"
    >
      <div
        v-for="s in vipGiftShowcases"
        :key="s.id"
        class="vip-showcase-item"
      >
        <div class="vip-showcase-glow" />
        <OssImg
          class="vip-showcase-img"
          :src="vipGiftQueue[s.queueIndex]?.bigImageUrl || vipGiftQueue[s.queueIndex]?.imageUrl || ''"
          :alt="vipGiftQueue[s.queueIndex]?.name"
          :width="460"
          :lazy="false"
        />
      </div>
    </div>

    <!-- 悬浮音乐开关 -->
    <button
      v-if="audio"
      class="music-toggle"
      :class="{ 'is-playing': isMusicPlaying }"
      @click.stop="toggleMusic"
      :title="isMusicPlaying ? t('music_pause') : isMusicEnded ? t('music_replay') : t('music_play')"
    >
      <van-icon :name="isMusicPlaying ? 'music-o' : 'volume-o'" />
    </button>

    <div class="container section pet-page">
      <!-- 加载中 -->
      <div v-if="pending" class="pet-hero pet-hero--skeleton">
        <div class="skeleton pet-hero__avatar-skeleton" />
        <div class="skeleton pet-hero__name-skeleton" />
        <div class="skeleton pet-hero__intro-skeleton" />
      </div>

      <!-- 加载失败 -->
      <div v-else-if="error || !pet" class="empty">
        <p class="empty__title">{{ t("pet_not_found") }}</p>
        <p class="empty__desc">{{ t("pet_not_found_desc") }}</p>
        <NuxtLink to="/" class="btn btn--primary mt-4">{{ t("btn_back_home") }}</NuxtLink>
      </div>

      <!-- 宠物主页 -->
      <template v-else>
        <!-- 头部：绑定动态样式和特效类名；合成背景图优先级高于节日背景 -->
        <div
          class="pet-hero"
          :style="heroBgpic ? { backgroundImage: `url(${heroBgpic})` } : {}"
          :class="{ 'is-vip-panel': !!heroBgpic }"
          <!-- 头像包裹层 -->
          <div
            class="pet-hero__avatar-wrap avatar-effect"
            :class="getEffectClass(true)"
          >
            <OssImg
              class="pet-hero__avatar"
              :src="pet.avatarUrl || defaultPetAvatar"
              :alt="`${pet.name} - in memory of ${pet.species || 'pet'} memorial`"
              :width="140"
              :height="140"
              :crop="140"
            />
          </div>

          <!-- 名字 + 副标题（无背景，直接浮在背景图上） -->
          <h1 class="pet-hero__name">
            <span class="pet-hero__name-row">
              {{ pet.name }}
              <span
                v-if="pet.status === 2"
                class="pet-hero__hidden-tag pet-hero__hidden-tag--banned"
              >
                {{ t("pet_banned") }}
              </span>
              <span v-else-if="pet.status === 0" class="pet-hero__hidden-tag">
                {{ t("pet_hidden") }}
              </span>
            </span>
            <span class="pet-hero__subtitle">
              In Memory of {{ pet.name }} — {{ pet.species || "Pet" }} Memorial & Tribute
            </span>
          </h1>

          <!-- 内容面板（不含名字、不含心情） -->
          <div class="pet-hero__content">
            <p v-if="introParts.length" class="pet-hero__intro">
              {{ pet.name
              }}<span v-for="(part, i) in introParts" :key="i"
                >{{ i === 0 ? " " : locale === "en" ? ", " : "，" }}{{ part }}</span
              >{{ locale === "en" ? "." : "。" }}
            </p>
            <p v-else class="pet-hero__intro pet-hero__intro--empty">
              {{ locale === 'en'
                ? `${pet.name} was a beloved ${(pet.species || 'pet').toLowerCase()} who brought joy and warmth to every heart around them. Their memory lives on forever in this quiet, loving memorial space.`
                : `${pet.name} 是一只可爱的${pet.species || '宠物'}，曾给身边的人带来无数温暖与欢乐。愿这份温柔的回忆，在此永远被珍藏。` }}
              <NuxtLink
                v-if="speciesMemorialLink"
                :to="speciesMemorialLink"
                class="pet-hero__intro-link"
              >
                {{ locale === 'en' ? `More ${pet.species || 'Pet'} Memorials →` : `更多${pet.species || '宠物'}纪念馆 →` }}
              </NuxtLink>
            </p>

            <!-- 性格爱好 -->
            <div v-if="pet.personality" class="pet-hero__personality">
              <van-icon name="smile-o" class="pet-hero__personality-icon" />
              <p class="pet-hero__personality-text">{{ pet.personality }}</p>
            </div>

            <!-- 主人信息区 -->
            <div class="pet-hero__owner">
              {{ t("pet_owner") }}{{ locale === "en" ? ": " : "：" }}
              <NuxtLink :to="`/users/${pet.owner.id}`" class="pet-hero__owner-link">
                {{ pet.owner.nickname }}
              </NuxtLink>
              <div
                v-if="
                  clientReady &&
                  pet.owner.vipExpiresAt &&
                  new Date(pet.owner.vipExpiresAt) > new Date()
                "
                style="display: flex; align-items: center; gap: 4px; margin-left: 4px"
              >
                <span
                  :title="t('title_subscription_vip')"
                  style="font-size: 16px; cursor: pointer"
                  @click="subVipModalVisible = true"
                  >✦</span
                >
              </div>
            </div>

            <!-- 点赞 & 收藏按钮 -->
            <div class="pet-hero__like-wrap">
              <button
                type="button"
                class="pet-like-btn"
                :class="{ 'is-liked': hasLiked }"
                :disabled="isLiking"
                @click="handleLike"
              >
                <span class="heart-icon">❤️</span>
                <span class="like-count">{{ pet.likeCount || 0 }}</span>
              </button>
              <button
                type="button"
                class="pet-favorite-btn is-favorited"
                :disabled="isFavoriting"
                :title="t('pet_add_favorite')"
                @click="handleFavorite"
              >
                <span class="star-icon">⭐</span>
                <span class="favorite-count">{{ pet.favoriteCount || 0 }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 相册区：有照片或当前用户是主人时才显示 -->
        <section v-if="(photos && photos.length > 0) || isOwner" class="pet-album">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_album") }}</h2>
              <button
                v-if="isOwner && photos && photos.length"
                type="button"
                class="pet-album__edit-btn"
                :class="{ 'is-active': editMode }"
                :aria-label="editMode ? t('album_exit_edit') : t('album_edit')"
                @click="toggleEditMode"
              >
                <van-icon :name="editMode ? 'cross' : 'edit'" />
              </button>
            </div>

            <span v-if="photos && photos.length" class="pet-album__count">
              {{ photos.length }} / 20
              {{ locale === "en" ? "photos" : "张" }}
            </span>
          </div>

          <div v-if="photos && photos.length" class="photo-grid">
            <div v-if="isOwner && editMode" class="photo-item photo-item--upload" @click="handleUploadPhoto">
              <van-icon name="plus" class="upload-icon" />
              <span class="upload-text">{{ t('pet_upload_photo') }}</span>
            </div>

            <div
              v-for="photo in photos"
              :key="photo.id"
              class="photo-item"
              :class="{ 'photo-item--editing': editMode }"
              @click="handlePhotoClick(photo)"
            >
              <OssImg
                :src="photo.imageUrl"
                :alt="photo.caption ? `${photo.caption} - ${pet.name} memorial photo` : `${pet.name} memorial photo`"
                :width="300"
                aspect-ratio="1/1"
              />
              <span v-if="photo.caption" class="photo-item__caption">
                {{ photo.caption }}
              </span>

              <button
                v-if="editMode"
                type="button"
                class="photo-item__remove"
                :aria-label="t('btn_delete')"
                @click.stop="handleDeletePhoto(photo)"
              >
                <van-icon name="close" />
              </button>
            </div>
          </div>

          <div v-else class="pet-album__empty">
            <p class="pet-album__empty-text">
              {{ isOwner ? t("pet_album_empty_owner") : t("pet_album_empty_guest") }}
            </p>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--primary btn--sm pet-album__upload-btn"
              @click="handleUploadPhoto"
            >
              <van-icon name="plus" />
              <span>{{ t("pet_upload_photo") }}</span>
            </button>
          </div>
        </section>

        <!-- Living Memories 动态回忆区 -->
        <section
          v-if="canManageVideos || (petVideos && petVideos.length > 0)"
          class="pet-living-memories"
        >
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("living_memories") }}</h2>
              <button
                v-if="canManageVideos && petVideos && petVideos.length"
                type="button"
                class="pet-album__edit-btn"
                :class="{ 'is-active': videoEditMode }"
                :aria-label="videoEditMode ? t('album_exit_edit') : t('album_edit')"
                @click="toggleVideoEditMode"
              >
                <van-icon :name="videoEditMode ? 'cross' : 'edit'" />
              </button>
            </div>
          </div>

          <div class="video-grid">
            <div v-if="canManageVideos && (!petVideos || petVideos.length === 0 || videoEditMode)" class="video-create-card" @click="handleCreateVideo">
              <van-icon name="plus" class="create-icon" />
              <span>{{ t('create_memory_video') }}</span>
            </div>

            <!-- 视频列表（使用组件） -->
            <!-- 👇 核心修改：把 v-for 循环放在最外层的包裹 div 上 -->
            <div
              v-for="video in petVideos"
              :key="video.id"
              class="video-item-wrapper"
            >
              <VideoCoverCard
                :video-url="video.videoUrl"
                :aspect-ratio="video.aspectRatio"
                :pet-name="pet.name"
                @play="handlePlayVideo(video)"
                @download="() => handleDownloadVideo(video.id)"
              />
              <!-- 👇 现在这里的 video 就能正常访问了 -->
              <div v-if="video.status === 4" class="status-badge status-hidden">{{ t('video_status_hidden') }}</div>
              <div v-if="video.status === 5" class="status-badge status-banned">{{ t('video_status_banned') }}</div>
            </div>
          </div>
        </section>

        <!-- 礼物陈列区（即使无礼物也显示，末尾提供 + 入口） -->
        <section class="pet-gifts">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_gifts") }}</h2>
              <p class="gift-effect-note">{{ t('gift_effect_note') }}</p>
            </div>
            <span v-if="totalGiftCount" class="pet-gifts__total">
              {{ t("pet_gifts_total", { n: totalGiftCount }) }}
            </span>
          </div>

          <div class="gift-grid">
            <button
              v-for="item in giftItems"
              :key="item.id"
              type="button"
              class="gift-cell"
              :title="item.giftName"
              :style="{ opacity: clientReady ? getGiftOpacity(item) : 1 }"
              @click="handleGiftClick(item)"
            >
              <OssImg
                :src="item.giftImageUrl"
                :alt="item.giftName"
                :width="56"
                :height="56"
              />
            </button>
            <!-- 带圆圈的 + 按钮：点击打开赠送礼物面板 -->
            <button
              type="button"
              class="gift-cell gift-cell--add"
              :title="t('pet_send_gift')"
              @click="handleGift"
            >
              <van-icon name="plus" size="26" color="#5D8A66" />
            </button>
          </div>
        </section>

        <!-- 对话展示区 -->
        <section class="pet-public-chat">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_chat_title") }}</h2>
              <button
                v-if="isOwner && publicChat?.hasConversation && publicChat?.messages.length"
                type="button"
                class="section-action"
                @click="handleChat"
              >
                <van-icon name="chat-o" />
                <span>{{ t("pet_chat_action") }}</span>
              </button>
            </div>
          </div>

          <div class="pet-expression">
            <div class="pet-expression__top">
              <div class="pet-expression__circle">
                <OssImg
                  :src="pet.avatarUrl || defaultPetAvatar"
                  :alt="`${pet.name} avatar`"
                  :width="120"
                  :height="120"
                  :crop="120"
                />
              </div>
              <span class="pet-expression__emoji">{{ moodEmoji }}</span>

              <div class="pet-expression__right">
                <div class="pet-expression__hint">
                  {{ t("pet_expression_mood_hint", { name: pet.name }) }}
                </div>
                <div
                  v-if="isOwner && !pet.personality"
                  class="pet-expression__personality-hint"
                >
                  <span>{{ t("personality_hint") }}</span>
                  <button
                    class="pet-expression__personality-hint__btn"
                    @click="handleEdit"
                  >
                    {{ t("go_edit") }}
                  </button>
                </div>
              </div>
            </div>

            <div class="pet-mood pet-expression__mood">
              <div class="pet-mood__label">
                {{ moodStatusText }}
                <span class="pet-mood__score">{{ pet.moodScore }} / 300</span>
              </div>
              <div class="pet-mood__bar">
                <div
                  class="pet-mood__fill"
                  :style="{ width: `${(pet.moodScore / 300) * 100}%` }"
                />
              </div>
            </div>
          </div>

          <div
            v-if="publicChat?.hasConversation && publicChat?.messages.length"
            class="pet-public-chat__list"
          >
            <div
              v-for="msg in publicChat.messages"
              :key="msg.id"
              class="chat-msg"
              :class="`chat-msg--${msg.role}`"
            >
              <OssImg
                v-if="msg.role === 'assistant'"
                class="chat-msg__avatar"
                :src="pet.avatarUrl || defaultPetAvatar"
                :alt="`${pet.name} (AI memorial companion)`"
                :width="32"
                :height="32"
                :crop="32"
              />
              <div class="chat-msg__bubble">
                <p class="chat-msg__text">{{ msg.content }}</p>
                <time class="chat-msg__time">{{ formatTime(msg.createdAt) }}</time>
              </div>
            </div>
          </div>

          <div v-else class="pet-public-chat__empty">
            <p class="pet-public-chat__empty-text">
              {{
                t("pet_public_chat_empty", {
                  petName: publicChat?.petName || "",
                  ownerNickname: publicChat?.ownerNickname || "",
                })
              }}
              <button
                v-if="isOwner"
                type="button"
                class="pet-empty-link"
                @click="handleChat"
              >
                <van-icon name="chat-o" />
                <span>{{ t("pet_chat_action") }}</span>
              </button>
            </p>
          </div>
        </section>

        <!-- 留言区 -->
        <section class="pet-messages">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_messages") }}</h2>
              <button
                v-if="messages && messages.items.length"
                type="button"
                class="section-action"
                @click="handleMessage"
              >
                <van-icon name="edit" />
                <span>{{ t("pet_write_action") }}</span>
              </button>
            </div>
            <div class="section-title__right">
              <span v-if="messages && messages.total" class="pet-messages__count">
                {{ t("pet_messages_count", { n: messages.total }) }}
              </span>
            </div>
          </div>

          <div v-if="messages && messages.items.length" class="msg-list">
            <div v-for="msg in messages.items" :key="msg.id" class="msg-item">
              <NuxtLink
                v-if="msg.author.id"
                :to="`/users/${msg.author.id}`"
                class="msg-item__avatar-link"
                :aria-label="`Visit ${msg.author.nickname}'s profile`"
              >
                <OssImg
                  class="msg-item__avatar"
                  :src="msg.author.avatarUrl || defaultOwnerAvatar"
                  :alt="msg.author.nickname"
                  :width="48"
                  :height="48"
                />
              </NuxtLink>
              <OssImg
                v-else
                class="msg-item__avatar"
                :src="msg.author.avatarUrl || defaultOwnerAvatar"
                :alt="msg.author.nickname"
                :width="48"
                :height="48"
              />
              <div class="msg-item__main">
                <div class="msg-item__head">
                  <NuxtLink
                    v-if="msg.author.id"
                    :to="`/users/${msg.author.id}`"
                    class="msg-item__name msg-item__name--link"
                  >
                    {{ msg.author.nickname }}
                  </NuxtLink>
                  <span v-else class="msg-item__name">
                    {{ msg.author.nickname }}
                  </span>
                  <span v-if="msg.author.isOwner" class="msg-item__tag">
                    {{ t("pet_owner_tag") }}
                  </span>
                  <span class="msg-item__time">
                    {{ formatTime(msg.createdAt) }}
                  </span>
                </div>
                <p class="msg-item__text">{{ msg.content }}</p>
              </div>

              <button
                v-if="isOwner"
                type="button"
                class="msg-item__remove"
                :aria-label="t('btn_delete')"
                @click="handleDeleteMessage(msg)"
              >
                <van-icon name="cross" />
              </button>
            </div>

            <div v-if="hasMoreMessages" class="pet-messages__more">
              <button
                type="button"
                class="btn btn--sm"
                :disabled="loadingMoreMessages"
                @click="loadMoreMessages"
              >
                {{ loadingMoreMessages ? t("pets_loading") : t("pet_load_more_msg") }}
              </button>
            </div>
          </div>

          <div v-else class="pet-messages__empty">
            <p class="pet-messages__empty-text">
              {{ isLoggedIn ? t("pet_msg_empty_owner") : t("pet_msg_empty_guest") }}
              <button type="button" class="pet-empty-link" @click="handleMessage">
                <van-icon name="edit" />
                <span>{{ t("pet_write_action") }}</span>
              </button>
            </p>
          </div>
        </section>
        <!-- 操作区 -->
        <div class="pet-actions">
          <div class="pet-actions__row">
            <button
              v-if="canGenerateBgpic"
              type="button"
              class="btn btn--lg"
              :disabled="bgpicLoading"
              @click="initBgpic"
            >
              🌈 {{ pet.bgpic ? t("rainbow_bg_btn_regen") : t("rainbow_bg_btn") }}
            </button>
            <button v-if="isOwner" type="button" class="btn btn--lg" @click="handleEdit">
              {{ t("pet_edit_info") }}
            </button>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--primary btn--lg"
              @click="handleUploadPhoto"
            >
              {{ t("pet_upload_photo") }}
            </button>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--lg pet-actions__share"
              @click="handleShare"
            >
              <van-icon name="share-o" />
              <span>{{ t("pet_share") || "分享" }}</span>
            </button>
          </div>

          <div class="pet-actions__row">
            <button
              v-if="showAddPetBtn"
              type="button"
              class="btn btn--lg"
              @click="handleAddPetClick"
            >
              {{ t("home_add_pet_cta") }}
            </button>
            <button
              v-else-if="showVisitPetBtn"
              type="button"
              class="btn btn--lg"
              @click="handleVisitPetClick"
            >
              <OssImg
                v-if="me?.firstPetAvatarUrl"
                class="visit-btn__avatar"
                :src="me.firstPetAvatarUrl"
                :alt="me.firstPetName ?? ''"
                :width="24"
                :height="24"
                :crop="24"
                :lazy="false"
              />
              {{ t("home_visit_pet_cta") }}
            </button>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--lg"
              :disabled="exportingImage"
              @click="handleExportImage"
            >
              <van-icon name="down" />
              <span>{{
                exportingImage ? t("export_generating") : t("export_image_btn")
              }}</span>
            </button>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--lg"
              @click="handleExportHtml"
            >
              <van-icon name="description" />
              <span>{{ t("export_html_btn") }}</span>
            </button>
            <button
              v-if="isOwner"
              type="button"
              class="btn btn--lg"
              @click="handleMemoir"
            >
              <van-icon name="bookmark-o" />
              <span>{{ t("generate_memoir") || "专属回忆录" }}</span>
            </button>
          </div>
        </div>

        <!-- ============================================ -->
        <!-- SEO 内链：相关文章（SSR 直出，真实可爬链接）     -->
        <!-- ============================================ -->
        <section v-if="pet.relatedArticles?.length" class="pet-related">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_related_articles") }}</h2>
            </div>
          </div>
          <div class="related-grid">
            <NuxtLink
              v-for="a in pet.relatedArticles"
              :key="a.id"
              :to="`/articles/${a.slug}`"
              class="related-card"
            >
              <div v-if="a.imageUrl" class="related-card__img">
                <OssImg :src="a.imageUrl" :alt="a.title" :width="200" aspect-ratio="16/9" />
              </div>
              <span class="related-card__title">{{ a.title }}</span>
            </NuxtLink>
          </div>
        </section>

        <!-- ============================================ -->
        <!-- SEO 内链：相关宠物纪念馆                        -->
        <!-- ============================================ -->
        <section v-if="pet.relatedPets?.length" class="pet-related">
          <div class="section-title">
            <div class="section-title__left">
              <h2 class="section-title__main">{{ t("pet_related_pets") }}</h2>
            </div>
          </div>
          <div class="related-grid related-grid--pets">
            <NuxtLink
              v-for="p in pet.relatedPets"
              :key="p.id"
              :to="getPetUrl(p)"
              class="related-card related-card--pet"
            >
              <OssImg
                class="related-card__avatar"
                :src="p.avatarUrl || defaultPetAvatar"
                :alt="p.name"
                :width="56"
                :height="56"
              />
              <span class="related-card__name">{{ p.name }}</span>
            </NuxtLink>
          </div>
        </section>
      </template>
    </div>

    <!-- 👇 用于生成图片的隐藏容器 -->
    <div v-if="pet" id="export-image-container" class="export-image-layer">
      <div class="ex-watermark">petmemory.me</div>
      <div class="export-card">
        <div class="ex-hero">
          <img
            class="ex-avatar"
            :src="posterBase64.avatar"
            crossorigin="anonymous"
            style="display: block"
          />
          <h3 class="ex-name">{{ pet.name }}</h3>
          <p class="ex-intro" v-if="introParts.length">
            {{ pet.name
            }}<span v-for="(part, i) in introParts" :key="i"
              >{{ i === 0 ? " " : "，" }}{{ part }}</span
            >。
          </p>
        </div>
        <div class="ex-section" v-if="photos && photos.length > 0">
          <div class="ex-photos">
            <img
              v-for="(photo, index) in photos.slice(0, 3)"
              :key="photo.id"
              :src="posterBase64.photos[index]"
              crossorigin="anonymous"
            />
          </div>
        </div>
        <div class="ex-section" v-if="giftItems.length > 0">
          <h2 class="ex-title">{{ t("pet_gifts") }}</h2>
          <div class="ex-gifts">
            <div
              v-for="(item, index) in giftItems.slice(0, 6)"
              :key="item.id"
              class="ex-gift-item"
            >
              <img
                :src="posterBase64.gifts[index]"
                crossorigin="anonymous"
                style="display: block; width: 100%; height: 100%"
              />
            </div>
          </div>
        </div>
        <div class="ex-section" v-if="messages?.items?.length">
          <h2 class="ex-title">{{ t("pet_messages") }}</h2>
          <div class="ex-msg-list">
            <div v-for="msg in messages?.items?.slice(0, 3)" :key="msg.id" class="ex-msg">
              <div class="ex-msg-head">
                <span>{{ msg.author.nickname }}</span>
                <span>{{ formatTime(msg.createdAt) }}</span>
              </div>
              <p>{{ msg.content }}</p>
            </div>
          </div>
        </div>
        <div
          class="ex-section"
          v-if="publicChat?.hasConversation && publicChat?.messages?.length"
        >
          <h2 class="ex-title">{{ t("pet_chat_title") }}</h2>
          <div class="ex-chat-list">
            <div
              v-for="msg in publicChat?.messages?.slice(-6)"
              :key="msg.id"
              class="ex-chat"
              :class="msg.role === 'user' ? 'is-user' : 'is-pet'"
            >
              <span v-if="msg.role === 'assistant'" class="ex-chat-name"
                >{{ pet?.name }}:</span
              >
              <span v-else class="ex-chat-name">{{ publicChat?.ownerNickname }}:</span>
              <span>{{ msg.content }}</span>
            </div>
          </div>
        </div>
        <div class="ex-footer">
          <p>Pet Memory</p>
        </div>
      </div>
    </div>

    <!-- 合成背景图 Loading 弹窗 -->
    <van-overlay
      :show="bgpicLoading || bgpicIsError"
      :z-index="2000"
      teleport="body"
    >
      <div class="bgpic-loading-wrap">
        <van-loading v-if="bgpicLoading" type="spinner" color="#E8A87C" size="40" />
        <van-icon
          v-else-if="bgpicIsError"
          name="cross"
          size="40"
          color="#C25A5A"
        />
        <span class="bgpic-loading-text">
          {{ bgpicIsError ? t("bg_error") : t("bg_generating") }}
        </span>
      </div>
    </van-overlay>

    <van-notice-bar
      v-if="bgpicTimedOut"
      :text="t('bg_generating_background')"
      mode="closeable"
      background="#FFF8F0"
      color="#A85A1A"
      @close="bgpicTimedOut = false"
    />

    <!-- 编辑弹窗 -->
    <EditPetModal
      v-model="editPetModalVisible"
      :pet="editablePet"
      :key="
        pet
          ? `${pet.name}-${pet.bio}-${pet.personality}-${pet.species}-${pet.leaveDate}`
          : 'no-pet'
      "
      @success="onPetUpdated"
    />

    <!-- 相册上传弹窗 -->
    <UploadPhotoModal
      v-if="pet"
      v-model="uploadPhotoModalVisible"
      :slug="pet.slug"
      @success="onPhotosUploaded"
      :current-count="photos?.length || 0"
    />

    <!-- 留言弹窗 -->
    <MessageModal
      v-if="pet"
      v-model="messageModalVisible"
      :slug="pet.slug"
      :pet-name="pet.name"
      @success="onMessageCreated"
    />

    <!-- 赠礼弹窗 -->
    <GiftModal
      v-if="pet"
      v-model="giftModalVisible"
      :slug="pet.slug"
      :pet-name="pet.name"
      @success="onGiftsSent"
      @go-buy="handleGoBuy"
    />

    <!-- 购买/兑换弹窗 -->
    <BuyGiftModal v-model="buyGiftModalVisible" @success="onBuyGiftSuccess" />

    <!-- 宠物对话弹窗 -->
    <PetChatModal
      v-if="pet"
      v-model="chatModalVisible"
      :slug="pet.slug"
      :pet-name="pet.name"
      :pet-avatar-url="pet.avatarUrl"
    />

    <PetMemoirModal
      v-if="pet"
      v-model="memoirModalVisible"
      :pet-name="pet.name"
      :pet-avatar-url="pet.avatarUrl"
      :slug="pet.slug"
    />

    <UpgradeVipModal
      v-if="me"
      v-model="upgradeVipModalVisible"
      :user="me"
      @success="onUpgradeVipSuccess"
    />

    <!-- 宠物入住 / 拜访宠物 CTA 相关弹窗 -->
    <LoginModal v-model="loginModalVisible" />
    <AddPetModal v-model="addPetModalVisible" @success="onPetCreated" />

    <!-- 👇 新增：视频播放弹窗 -->
    <VideoPlayerModal
      v-if="activeVideo"
      v-model="activeVideoModal"
      :video-url="activeVideo.videoUrl"
      :aspect-ratio="activeVideo.aspectRatio"
      :pet-name="pet?.name || ''"
      :video-id="activeVideo.id"
      :video-status="activeVideo.status"
      :is-owner="isOwner"
      :pet-slug="slug"
      :pet-owner-id="pet?.owner.id"
      :pet-avatar-url="pet?.avatarUrl"
      @download="() => handleDownloadVideo(activeVideo!.id)"
      @refresh="refreshPetVideos"
    />

    <!-- 👇 生成视频弹窗 -->
    <GenerateVideoModal
      v-if="pet"
      v-model="generateVideoModalVisible"
      :slug="pet.slug"
      :pet-name="pet.name"
      :avatar-url="pet.avatarUrl"
      :photos="photos || []"
      :user-vnum="me?.vnum || 0"
      :is-vip="!!me?.isVip"
      :resume-data="pendingVideoData"
      @success="onVideoGenerated"
    />

    <!-- 礼物明细弹窗 -->
    <van-popup
      v-model:show="giftRecordModalVisible"
      round
      :style="{ width: 'min(360px, 90%)' }"
      teleport="body"
    >
      <div v-if="currentGiftRecord" class="gift-record">
        <div class="gift-record__icon">
          <OssImg
            :src="currentGiftRecord.giftImageUrl"
            :alt="currentGiftRecord.giftName"
            :width="88"
            :height="88"
          />
        </div>
        <p class="gift-record__label">
          {{ t("gift_record_label") }}<strong>{{ currentGiftRecord.giftName }}</strong>
        </p>

        <div class="gift-record__divider" />

        <p class="gift-record__from">{{ t("gift_record_from") }}</p>

        <NuxtLink
          v-if="currentGiftRecord.sender.id"
          :to="`/users/${currentGiftRecord.sender.id}`"
          class="gift-record__sender"
          @click="giftRecordModalVisible = false"
        >
          <OssImg
            class="gift-record__avatar"
            :src="currentGiftRecord.sender.avatarUrl || defaultOwnerAvatar"
            :alt="currentGiftRecord.sender.nickname"
            :width="56"
            :height="56"
          />
          <span class="gift-record__name">
            {{ currentGiftRecord.sender.nickname }}
          </span>
        </NuxtLink>

        <div v-else class="gift-record__sender gift-record__sender--anon">
          <OssImg
            class="gift-record__avatar"
            :src="defaultOwnerAvatar"
            alt="anon"
            :width="56"
            :height="56"
          />
          <span class="gift-record__name">
            {{ currentGiftRecord.sender.nickname || t("gift_record_anon") }}
          </span>
        </div>

        <p class="gift-record__time">
          {{ formatFullTime(currentGiftRecord.createdAt) }}
        </p>

        <button
          type="button"
          class="btn btn--primary gift-record__close"
          @click="giftRecordModalVisible = false"
        >
          {{ t("btn_close") }}
        </button>
      </div>
    </van-popup>

    <!-- Plus Plan 权益说明弹窗 -->
    <van-popup
      v-model:show="subVipModalVisible"
      round
      :style="{ width: 'min(340px, 85%)' }"
      teleport="body"
    >
      <div class="vip-popup">
        <div class="vip-popup__header">
          <span class="vip-popup__icon" style="font-size: 44px">✦</span>
          <h3 class="vip-popup__title">{{ t('vip_sub_title') }}</h3>
        </div>
        <ul class="vip-popup__list">
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f1') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f2') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f3') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f4') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f5') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f6') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f7') }}</span>
          </li>
          <li class="vip-popup__item">
            <van-icon name="success" class="vip-popup__item-icon" /><span>{{ t('vip_sub_f8') }}</span>
          </li>
        </ul>
        <button
          type="button"
          class="btn btn--primary vip-popup__close"
          @click="subVipModalVisible = false"
        >
          {{ t("btn_i_know") }}
        </button>
      </div>
    </van-popup>

    <!-- 分享弹窗 -->
    <van-popup
      v-model:show="shareModalVisible"
      round
      :style="{ width: 'min(360px, 90%)' }"
      teleport="body"
    >
      <div class="share-popup">
        <h3 class="share-popup__title">
          {{ t("pet_share_title") || `Share ${pet?.name ?? ""}'s page` }}
        </h3>
        <p class="share-popup__subtitle">
          {{ t("pet_share_subtitle") || "Help more people discover their story" }}
        </p>
        <div class="share-popup__icons">
          <button
            class="share-popup__icon-btn"
            type="button"
            aria-label="Share to X"
            @click="shareToX"
          >
            <OssImg
              src="https://img.petmemory.me/street/x-50.png"
              alt="X"
              :width="52"
              :height="52"
            />
          </button>
          <button
            class="share-popup__icon-btn"
            type="button"
            aria-label="Share to Facebook"
            @click="shareToFacebook"
          >
            <OssImg
              src="https://img.petmemory.me/street/facebook-50.png"
              alt="Facebook"
              :width="52"
              :height="52"
            />
          </button>
          <button
            class="share-popup__icon-btn"
            type="button"
            aria-label="Share to Reddit"
            @click="shareToReddit"
          >
            <OssImg
              src="https://img.petmemory.me/street/reddit-50.png"
              alt="Reddit"
              :width="52"
              :height="52"
            />
          </button>
          <button
            class="share-popup__icon-btn"
            type="button"
            aria-label="Share to Pinterest"
            @click="shareToPinterest"
          >
            <OssImg
              src="https://img.petmemory.me/street/pinterest-50.png"
              alt="Pinterest"
              :width="52"
              :height="52"
            />
          </button>
          <button
            class="share-popup__icon-btn"
            type="button"
            aria-label="Share to Telegram"
            @click="shareToTelegram"
          >
            <OssImg
              src="https://img.petmemory.me/street/telegram-50.png"
              alt="Telegram"
              :width="52"
              :height="52"
            />
          </button>
        </div>
        <div class="share-popup__divider" />
        <p class="share-popup__link-label">
          {{ t("pet_share_copy_label") || "Or copy this link" }}
        </p>
        <div class="share-popup__link">
          <input
            class="share-popup__input"
            :value="shareUrl"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
          />
          <button type="button" class="btn btn--sm" @click="copyShareLink">
            {{ t("btn_copy") || "Copy" }}
          </button>
        </div>
        <button
          type="button"
          class="btn btn--primary share-popup__close"
          @click="shareModalVisible = false"
        >
          {{ t("btn_close") || "Close" }}
        </button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// 悬浮音乐开关
// ============================================================
.music-toggle {
  position: fixed;
  right: 20px;
  bottom: 80px;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: fade(@surface, 90%);
  border: 1px solid @border;
  border-radius: 50%;
  box-shadow: @shadow-2;
  color: @ink-2;
  cursor: pointer;
  backdrop-filter: blur(18px);
  transition: all @dur-base ease;

  &:hover {
    background: @surface;
    color: @accent;
    border-color: @accent;
    transform: translateY(-2px);
  }

  :deep(.van-icon) {
    font-size: 22px;
  }

  &.is-playing {
    color: @accent;
    border-color: @accent-soft;
    background: @surface;

    :deep(.van-icon) {
      animation: spin 4s linear infinite;
    }
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

// ============================================================
// 礼物循环飘屏动画
// ============================================================
.gift-float-layer {
  position: fixed;
  inset: 0;
  z-index: 90;
  pointer-events: none;
  overflow: hidden;
}

.gift-float-item {
  position: absolute;
  user-select: none;
  pointer-events: none;
  object-fit: contain;
  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.18));
  animation: gift-float-inout 4s ease-in-out forwards;

  &--premium {
    filter: drop-shadow(0 8px 24px rgba(255, 200, 80, 0.3));
    animation: gift-float-inout-premium 5.5s ease-in-out forwards;
  }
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

@keyframes gift-float-inout-premium {
  0% {
    opacity: 0;
    transform: scale(0.3) rotate(-18deg);
  }
  15% {
    opacity: 1;
    transform: scale(1.2) rotate(8deg);
  }
  35% {
    transform: scale(1.05) rotate(-3deg);
  }
  55% {
    opacity: 1;
    transform: scale(1.1) rotate(2deg);
  }
  75% {
    opacity: 1;
    transform: scale(1.02) rotate(-2deg);
  }
  100% {
    opacity: 0;
    transform: scale(0.7) rotate(0deg);
  }
}

// ============================================================
// VIP 礼物大图"神迹浮现"
// ============================================================
.vip-showcase-layer {
  position: fixed;
  inset: 0;
  z-index: 95;
  pointer-events: none;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.vip-showcase-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(70vw, 460px);
  height: min(70vw, 460px);
  animation: vip-showcase-inout 8s ease-in-out forwards;
  filter: drop-shadow(0 10px 40px rgba(255, 200, 80, 0.35));
}

.vip-showcase-glow {
  position: absolute;
  inset: -20%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 220, 130, 0.45) 0%, rgba(255, 200, 90, 0.18) 45%, transparent 70%);
  filter: blur(12px);
  animation: vip-showcase-glow-pulse 2.4s ease-in-out infinite;
}

.vip-showcase-img {
  position: relative;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
}

@keyframes vip-showcase-inout {
  0% {
    opacity: 0;
    transform: scale(0.6) translateY(30px);
  }
  18% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
  40% {
    transform: scale(1.04) translateY(-6px);
  }
  60% {
    opacity: 1;
    transform: scale(1.02) translateY(-10px);
  }
  82% {
    opacity: 1;
    transform: scale(1.05) translateY(-4px);
  }
  100% {
    opacity: 0;
    transform: scale(0.9) translateY(-20px);
  }
}

@keyframes vip-showcase-glow-pulse {
  0%, 100% {
    opacity: 0.6;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.08);
  }
}

// ============================================================
// 页面骨架
// ============================================================
.page {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 64px);
}

.pet-page {
  flex: 1;
  display: flex;
  flex-direction: column;
  max-width: 720px;
  margin: 0 auto;
  width: 100%;
  padding-left: @sp-2;
  padding-right: @sp-2;

  @media (max-width: @bp-sm) {
    padding-left: @sp-3;
    padding-right: @sp-3;
  }
}

// ============================================================
// 宠物主页头部
// ============================================================
.pet-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: @sp-7 @sp-4 @sp-6;
  border-radius: @radius-xl;
  transition: background 0.3s ease;

  @media (max-width: @bp-sm) {
    padding: @sp-5 @sp-4;
  }

  &.is-vip-panel {
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    min-height: 447px;
    justify-content: center;
    position: relative;
    overflow: hidden;
    box-shadow: @shadow-2;
    margin-bottom: @sp-5;

    @media (max-width: @bp-sm) {
      min-height: 380px;
      border-radius: @radius-lg;
    }

    // 给背景图加一层轻微渐变遮罩，压暗上下，提升文字对比度
    &::before {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(0, 0, 0, 0.12) 0%,
        rgba(0, 0, 0, 0.03) 25%,
        rgba(0, 0, 0, 0.03) 75%,
        rgba(0, 0, 0, 0.18) 100%
      );
      z-index: 0;
      pointer-events: none;
    }

    // 头像和内容卡片要浮在遮罩之上
    > * {
      position: relative;
      z-index: 1;
    }

    .pet-hero__content {
      background: rgba(255, 255, 255, 0.55);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      padding: @sp-4 @sp-5;
      border-radius: @radius-lg;
      margin-top: @sp-3;
      display: flex;
      flex-direction: column;
      align-items: center;
      box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
      width: 90%;
      max-width: 500px;

      @media (max-width: @bp-sm) {
        background: rgba(255, 255, 255, 0.38);
      }

      @supports (-webkit-touch-callout: none) {
        background: rgba(255, 255, 255, 0.10);
        backdrop-filter: saturate(180%) blur(16px);
        -webkit-backdrop-filter: saturate(180%) blur(16px);
        box-shadow: none;
      }

      * {
        text-shadow: 0 1px 2px rgba(255, 255, 255, 0.8);
      }
    }
  }

  &__avatar-wrap {
    position: relative;
    display: inline-block;
    z-index: 1;
    border-radius: 50%;
    transition: all 0.3s ease;
    --ring-inset: -10px;
    --ring-mask: 64%;

    &.effect-valentine::after {
      text-shadow: 0 -75px 0 #e74c3c, 0 75px 0 #e74c3c, -75px 0 0 #e74c3c,
        75px 0 0 #e74c3c;
    }

    &.effect-christmas::after {
      background-image: radial-gradient(circle at 50% 0%, #e74c3c 6px, transparent 7px),
        radial-gradient(circle at 50% 100%, #e74c3c 6px, transparent 7px),
        radial-gradient(circle at 0% 50%, #e74c3c 6px, transparent 7px),
        radial-gradient(circle at 100% 50%, #e74c3c 6px, transparent 7px),
        radial-gradient(circle at 85% 15%, #e74c3c 5px, transparent 6px),
        radial-gradient(circle at 15% 85%, #e74c3c 5px, transparent 6px);
    }

    &.effect-thanksgiving::after {
      background-image: radial-gradient(circle at 20% 20%, #d35400 6px, transparent 7px),
        radial-gradient(circle at 80% 80%, #d35400 6px, transparent 7px),
        radial-gradient(circle at 80% 20%, #e67e22 5px, transparent 6px),
        radial-gradient(circle at 20% 80%, #e67e22 5px, transparent 6px);
    }

    &.effect-mid-autumn::after {
      background-image: radial-gradient(circle at 50% 0%, #fff 5px, transparent 6px),
        radial-gradient(circle at 50% 100%, #fff 5px, transparent 6px),
        radial-gradient(circle at 0% 50%, #fff 5px, transparent 6px),
        radial-gradient(circle at 100% 50%, #fff 5px, transparent 6px);
    }
  }

  &__avatar {
    position: relative;
    z-index: 2;
    display: block;
    width: 140px;
    height: 140px;
    border-radius: 50%;
    object-fit: cover;
    background: @surface-2;
    box-shadow: 0 0 0 4px @surface;

    @media (max-width: @bp-sm) {
      width: 120px;
      height: 120px;
    }
  }

  &__content {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    transition: all 0.3s ease;
  }

  &__name {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: @sp-1;
    margin: @sp-3 0 @sp-2;
    text-shadow:
      0 1px 2px rgba(255, 255, 255, 0.8),
      0 2px 8px rgba(0, 0, 0, 0.15);
  }

  &__name-row {
    display: inline-flex;
    align-items: center;
    gap: @sp-2;
    font-family: @font-serif;
    font-size: @fs-2xl;
    font-weight: 700;
    color: @ink-1;
    line-height: 1.2;
  }

  &__subtitle {
    font-size: @fs-sm;
    font-weight: 500;
    color: @ink-3;
    letter-spacing: 0.5px;
  }

  &__intro {
    margin: @sp-3 0 0;
    max-width: 560px;
    font-size: @fs-base;
    color: @ink-2;
    line-height: @lh-base;

    &--empty {
      color: @ink-3;
      font-style: italic;
    }
  }

  &__intro-link {
    display: inline-block;
    margin-top: @sp-2;
    margin-left: @sp-2;
    font-style: normal;
    font-size: @fs-sm;
    color: @accent;
    text-decoration: none;
    border-bottom: 1px dashed @accent;
    transition: opacity 0.2s;

    &:hover { opacity: 0.7; }
  }

  &__personality {
    display: inline-flex;
    align-items: flex-start;
    gap: @sp-2;
    margin-top: @sp-3;
    padding: @sp-2 @sp-3;
    max-width: 480px;
    border: 1px dashed @border-strong;
    border-radius: @radius;
    font-size: @fs-sm;
    color: @ink-2;
    text-align: left;
    line-height: @lh-base;
  }

  &__personality-icon {
    flex-shrink: 0;
    margin-top: 2px;
    color: @accent;
    font-size: 16px;
  }

  &__personality-text {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
  }

  &__owner {
    display: inline-flex;
    align-items: center;
    margin-top: @sp-4;
    font-size: @fs-sm;
    color: @ink-2;
  }

  &__owner-link {
    color: @ink-2;
    text-decoration: underline;
    text-underline-offset: 2px;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }
  }

  &__owner-vip-icon {
    font-size: 16px;
    color: #f1c40f;
    margin-left: 6px;
    cursor: pointer;
    filter: drop-shadow(0 1px 2px rgba(241, 196, 15, 0.4));
    transition: transform @dur-fast ease;

    &:hover {
      transform: scale(1.1) rotate(5deg);
    }
    &:active {
      transform: scale(0.95);
    }
  }

  &__hidden-tag {
    padding: 2px 8px;
    font-family: @font-sans;
    font-size: @fs-xs;
    font-weight: 500;
    color: @ink-2;
    background: @surface-2;
    border: 1px solid @border;
    border-radius: @radius-pill;

    &--banned {
      color: @danger;
      border-color: fade(@danger, 30%);
      background: fade(@danger, 8%);
    }
  }

  &__like-wrap {
    margin-top: @sp-4;
    display: flex;
    justify-content: center;
  }

  &--skeleton {
    gap: @sp-4;
  }
  &__avatar-skeleton {
    width: 140px;
    height: 140px;
    border-radius: 50%;
  }
  &__name-skeleton {
    width: 160px;
    height: 32px;
    border-radius: @radius-sm;
  }
  &__intro-skeleton {
    width: 260px;
    height: 20px;
    border-radius: @radius-sm;
  }
}

// ============================================================
// 宠物点赞按钮
// ============================================================
.pet-like-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  background: fade(@surface, 80%);
  border: 1px solid @border;
  border-radius: @radius-pill;
  cursor: pointer;
  box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
  transition: all @dur-fast ease;
  user-select: none;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: @shadow-2;
    border-color: @accent-soft;
    background: @surface;
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(0.96);
  }
  &:disabled {
    cursor: default;
  }

  .heart-icon {
    font-size: 20px;
    line-height: 1;
    transition: transform 0.3s ease, filter 0.3s ease;
    filter: grayscale(1) opacity(0.5);
  }

  .like-count {
    font-size: 14px;
    font-weight: 600;
    color: @ink-2;
    font-family: @font-mono;
  }

  &.is-liked {
    border-color: fade(#e74c3c, 30%);
    background: fade(#e74c3c, 5%);

    .heart-icon {
      filter: none;
      animation: heart-beat 0.5s ease;
    }
    .like-count {
      color: #e74c3c;
    }
  }
}

@keyframes heart-beat {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.3);
  }
  100% {
    transform: scale(1);
  }
}

.pet-hero__like-wrap {
  display: flex;
  gap: 12px;
  margin-top: @sp-3;
}

.pet-favorite-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  background: fade(@surface, 80%);
  border: 1px solid @border;
  border-radius: @radius-pill;
  cursor: pointer;
  box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
  transition: all @dur-fast ease;
  user-select: none;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: @shadow-2;
    border-color: fade(#f1c40f, 40%);
    background: @surface;
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(0.96);
  }
  &:disabled {
    cursor: default;
  }

  .star-icon {
    font-size: 20px;
    line-height: 1;
    transition: transform 0.3s ease, filter 0.3s ease;
    filter: grayscale(1) opacity(0.4);
  }

  .favorite-count {
    font-size: 14px;
    font-weight: 600;
    color: @ink-2;
    font-family: @font-mono;
  }

  &.is-favorited {
    border-color: fade(#f1c40f, 30%);
    background: fade(#f1c40f, 6%);

    .star-icon {
      filter: none;
      animation: star-pop 0.4s ease;
    }
    .favorite-count {
      color: #d4a017;
    }
  }
}

@keyframes star-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.4) rotate(-10deg); }
  70% { transform: scale(0.9) rotate(5deg); }
  100% { transform: scale(1) rotate(0); }
}

// ============================================================
// 心情值 UI
// ============================================================
.pet-mood {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: @sp-1;
  margin-top: @sp-3;
  width: 100%;
  max-width: 200px;

  &__label {
    display: flex;
    justify-content: space-between;
    width: 100%;
    font-size: @fs-xs;
    color: @ink-2;
    font-weight: 500;
  }

  &__score {
    font-family: @font-mono;
    color: @accent;
  }

  &__bar {
    width: 100%;
    height: 6px;
    background: @surface-2;
    border-radius: @radius-pill;
    overflow: hidden;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.1);
  }

  &__fill {
    height: 100%;
    background: linear-gradient(90deg, #a8e6cf 0%, #ffd3b6 50%, #ff8b94 100%);
    border-radius: @radius-pill;
    transition: width 0.5s ease-out;
  }
}

// ============================================================
// 相册区
// ============================================================
.pet-album {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }

  &__count {
    font-size: @fs-sm;
    color: @ink-3;
    font-family: @font-mono;
  }

  &__edit-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid @border;
    border-radius: @radius-sm;
    background: @surface;
    color: @ink-3;
    font-size: 15px;
    cursor: pointer;
    transition: all @dur-fast ease;

    &:hover {
      color: @accent;
      border-color: @accent;
      background: @accent-soft;
    }

    &.is-active {
      color: @surface;
      background: @accent;
      border-color: @accent;
    }
  }

  &__empty {
    padding: @sp-7 @sp-4;
    text-align: center;
    background: @surface-2;
    border-radius: @radius-lg;
    border: 1px dashed @border;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  &__empty-text {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-3;
  }

  &__upload-btn {
    margin-top: @sp-3;
    gap: @sp-1;

    :deep(.van-icon) {
      font-size: 14px;
    }
  }
}

// ============================================================
// 照片项
// ============================================================
.photo-item {
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: @surface-2;
  border-radius: @radius;
  cursor: pointer;
  box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
  transition: box-shadow @dur-base ease, transform @dur-base ease,
    outline-color @dur-fast ease;
  outline: 2px solid transparent;
  outline-offset: -2px;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform @dur-base @ease-out;
  }

  &:hover {
    box-shadow: @shadow-2;
    transform: translateY(-2px);

    img {
      transform: scale(1.04);
    }
  }

  &--editing {
    cursor: default;
    &:hover {
      transform: none;
      img {
        transform: none;
      }
    }
  }

  &--upload {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 2px dashed @border-strong;
    background: transparent;
    color: @ink-3;
    outline: none;

    .upload-icon { font-size: 28px; }
    .upload-text { font-size: @fs-xs; font-weight: 500; }

    &:hover {
      border-color: @accent;
      color: @accent;
      background: @accent-soft;
      transform: none;
    }
  }

  &__caption {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: @sp-4 @sp-2 @sp-2;
    font-size: @fs-xs;
    color: #fff;
    background: linear-gradient(to top, rgba(61, 51, 44, 0.65), transparent);
    .line-1();
  }

  &__remove {
    position: absolute;
    top: 6px;
    right: 6px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 50%;
    background: rgba(61, 51, 44, 0.7);
    color: #fff;
    font-size: 13px;
    cursor: pointer;
    backdrop-filter: blur(4px);
    transition: background @dur-fast ease, transform @dur-fast ease;

    &:hover {
      background: @danger;
      transform: scale(1.1);
    }
    &:active {
      transform: scale(0.94);
    }
  }
}

// ============================================================
// Living Memories 动态回忆区
// ============================================================
.pet-living-memories {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }
}

.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: @sp-3;
  margin-top: @sp-3;

  @media (max-width: @bp-sm) {
    grid-template-columns: repeat(2, 1fr);
  }
}

.video-create-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: @sp-2;
  border: 2px dashed @border-strong;
  border-radius: @radius-lg;
  padding: @sp-4;
  min-height: 120px;
  cursor: pointer;
  color: @ink-3;
  font-size: @fs-sm;
  font-weight: 500;
  text-align: center;
  transition: all @dur-fast ease;

  &:hover {
    border-color: @accent;
    color: @accent;
    background: @accent-soft;
  }

  .create-icon {
    font-size: 24px;
  }
}

.video-item-wrapper {
  position: relative;
  width: 100%;
}

.status-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 10;
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  border-radius: 4px;
  pointer-events: none;

  &.status-hidden {
    background: rgba(0, 0, 0, 0.6);
  }
  &.status-banned {
    background: #C25A5A;
  }
}

// ============================================================
// 礼物陈列区
// ============================================================
.pet-gifts {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;

    .gift-effect-note {
      flex-basis: 100%;
      margin-top: @sp-1;
    }
  }

  &__total {
    font-size: @fs-sm;
    color: @ink-3;
    font-family: @font-mono;
  }
}

.gift-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: @sp-3;

  @media (max-width: @bp-sm) {
    gap: @sp-2;
  }
}

.gift-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  padding: 6px;
  background: @surface-2;
  border: 1px solid @border;
  border-radius: 50%;
  cursor: pointer;
  transition: transform @dur-fast ease, box-shadow @dur-fast ease,
    border-color @dur-fast ease;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  &:hover {
    border-color: @accent;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0) scale(0.96);
  }

  @media (max-width: @bp-sm) {
    width: 48px;
    height: 48px;
    padding: 5px;
  }

  // 带圆圈的 + 按钮：淡绿虚线边框，提示可点击赠送礼物
  &--add {
    border: 1px dashed fade(#5D8A66, 40%);
    background: transparent;

    &:hover {
      border-color: #5D8A66;
      background: fade(#5D8A66, 5%);
      box-shadow: none;
    }
  }
}

// ============================================================
// 礼物明细弹窗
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

  &__from {
    margin: 0 0 @sp-3;
    font-size: @fs-xs;
    color: @ink-3;
    letter-spacing: 0.1em;
  }

  &__sender {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: @sp-2;
    padding: @sp-2;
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
// 留言区
// ============================================================
.pet-messages {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }

  &__count {
    font-size: @fs-sm;
    color: @ink-3;
    font-family: @font-mono;
  }

  &__empty {
    padding: @sp-7 @sp-4;
    text-align: center;
    background: @surface-2;
    border-radius: @radius-lg;
    border: 1px dashed @border;
  }

  &__empty-text {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-3;
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: @sp-3;
  }
}

// 空状态文字右侧的行动链接（如「留言」「聊天」）
.pet-empty-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: @sp-2;
  padding: 2px 10px;
  font-size: @fs-sm;
  font-weight: 600;
  font-style: normal;
  color: @accent;
  background: @accent-soft;
  border: none;
  border-radius: @radius-pill;
  cursor: pointer;
  vertical-align: middle;
  transition: all @dur-fast ease;

  &:hover {
    background: @accent;
    color: #fff;
  }
}

.msg-item {
  position: relative;
  padding-right: @sp-7;

  &__avatar-link {
    display: inline-block;
    flex-shrink: 0;
    border-radius: 50%;
    transition: transform @dur-fast ease, box-shadow @dur-fast ease;

    &:hover {
      transform: scale(1.05);
      box-shadow: 0 0 0 3px @accent-soft;
    }

    &:active {
      transform: scale(0.97);
    }
  }

  &__name--link {
    color: @ink-1;
    text-decoration: none;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    padding: 0 6px;
    height: 16px;
    font-size: 10px;
    font-weight: 500;
    color: @accent;
    background: @accent-soft;
    border-radius: @radius-pill;
  }

  &__remove {
    position: absolute;
    top: 4px;
    right: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 50%;
    background: transparent;
    color: @ink-3;
    font-size: 13px;
    cursor: pointer;
    transition: all @dur-fast ease;

    &:hover {
      color: @danger;
      background: fade(@danger, 8%);
      border-color: fade(@danger, 30%);
    }

    &:active {
      transform: scale(0.94);
    }
  }
}

// ============================================================
// 对话展示区
// ============================================================
.pet-public-chat {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }

  &__toggle {
    font-size: @fs-xs;
    padding: 4px 10px;
    color: @ink-2;

    &:hover {
      color: @accent;
      border-color: @accent;
    }
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: @sp-3;
    margin-top: @sp-3;
  }

  &__empty {
    margin-top: @sp-4;
    padding: @sp-6 @sp-4;
    text-align: center;
    background: @surface-2;
    border-radius: @radius-lg;
    border: 1px dashed @border;
  }

  &__empty-text {
    margin: 0;
    font-size: @fs-base;
    color: @ink-3;
    font-style: italic;
    letter-spacing: 0.05em;
  }
}

// ============================================================
// 独立表情图展示区
// ============================================================
.pet-expression {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: @sp-4;
  margin-top: @sp-4;
  margin-bottom: @sp-2;
  padding-left: @sp-1;

  &__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: @sp-3;
    width: 100%;
  }

  &__circle {
    width: 120px;
    height: 120px;
    border-radius: 50%;
    background: @surface-2;
    border: 2px dashed @border-strong;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
    transition: all 0.3s ease;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #fff;
      display: block;
    }

    &:hover {
      border-color: @accent;
      transform: scale(1.02);
    }
  }

  &__emoji {
    font-size: 40px;
    line-height: 1;
    flex-shrink: 0;
    align-self: center;
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.12));
  }

  &__right {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: @sp-2;
    max-width: 280px;
  }

  &__hint {
    font-size: @fs-xs;
    color: @ink-3;
    line-height: 1.5;
    text-align: right;
  }

  &__personality-hint {
    display: inline-flex;
    align-items: center;
    gap: @sp-2;
    padding: 6px 10px;
    background: @surface;
    border: 1px dashed @accent;
    border-radius: @radius;
    font-size: @fs-xs;
    color: @ink-2;
    text-align: left;
    line-height: 1.4;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);

    &__btn {
      flex-shrink: 0;
      padding: 0;
      background: none;
      border: none;
      color: @accent;
      font-weight: 500;
      cursor: pointer;
      text-decoration: underline;
      text-underline-offset: 2px;
      transition: color @dur-fast ease;

      &:hover {
        color: @accent-hover;
      }
    }
  }

  &__mood {
    width: 160px;
    max-width: 100%;
    margin-top: 0;
    padding: @sp-2 @sp-3;
    background: @surface;
    border: 1px solid @border;
    border-radius: @radius;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
  }
}

.chat-msg {
  display: flex;
  align-items: flex-end;
  gap: @sp-2;
  max-width: 100%;

  &--assistant {
    flex-direction: row;
    justify-content: flex-start;
    .chat-msg__bubble {
      background: @blue-soft;
      color: @ink-1;
      border-radius: @radius-lg @radius-lg @radius-lg @radius-sm;
    }
  }

  &--user {
    flex-direction: row-reverse;
    justify-content: flex-start;
    .chat-msg__bubble {
      background: @accent-soft;
      color: @ink-1;
      border-radius: @radius-lg @radius-lg @radius-sm @radius-lg;
    }
  }

  &__avatar {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    object-fit: cover;
    background: @surface-2;
    border: 1px solid @border;
  }

  &__bubble {
    position: relative;
    max-width: 78%;
    padding: 8px 12px 4px;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
    word-break: break-word;
  }

  &__text {
    margin: 0;
    font-size: @fs-base;
    line-height: @lh-base;
    white-space: pre-wrap;
  }

  &__time {
    display: block;
    margin-top: 2px;
    font-size: 10px;
    color: @ink-3;
    text-align: right;
    font-family: @font-mono;
    user-select: none;
  }
}

// ============================================================
// 操作区
// ============================================================
.pet-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: @sp-4;
  margin-top: auto;
  padding-top: @sp-6;
  padding-bottom: @sp-2;
  border-top: 1px solid @border;

  &__row {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: @sp-3;
    width: 100%;
  }

  &__chat {
    gap: @sp-1;

    :deep(.van-icon) {
      font-size: 16px;
    }
  }

  @media (max-width: @bp-sm) {
    gap: @sp-3;
    padding-left: @sp-3;
    padding-right: @sp-3;

    &__row {
      gap: @sp-2;
    }

    .btn {
      padding-left: @sp-4;
      padding-right: @sp-4;
      flex: 1;
      min-width: 120px;
    }
  }
}

// ============================================================
// 表情生成弹窗
// ============================================================
.expression-modal {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: @sp-6 @sp-5;
  text-align: center;

  &__title {
    margin: 0 0 @sp-2;
    font-family: @font-serif;
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
  }

  &__subtitle {
    margin: 0 0 @sp-5;
    font-size: @fs-sm;
    color: @ink-2;
  }

  &__circle {
    width: 140px;
    height: 140px;
    border-radius: 50%;
    border: 3px solid @ink-1;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: @sp-5;
    overflow: hidden;
    background: @surface;

    span {
      font-family: @font-sans;
      font-size: @fs-base;
      font-weight: 500;
      color: @ink-2;
    }

    &--has-img {
      border: none;
      box-shadow: 0 0 0 3px @accent-soft;

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
    }
  }

  &__close {
    width: 100%;
  }
}

// ============================================================
// VIP 权益弹窗
// ============================================================
.vip-popup {
  display: flex;
  flex-direction: column;
  padding: @sp-6 @sp-5 @sp-5;
  text-align: center;

  &__header {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: @sp-5;
  }

  &__icon {
    font-size: 44px;
    color: #f1c40f;
    margin-bottom: @sp-2;
    filter: drop-shadow(0 2px 6px rgba(241, 196, 15, 0.4));
  }

  &__title {
    margin: 0;
    font-family: @font-serif;
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
  }

  &__list {
    list-style: none;
    padding: @sp-4;
    margin: 0 0 @sp-5;
    background: @surface-2;
    border-radius: @radius-lg;
    text-align: left;
    border: 1px solid @border;
  }

  &__item {
    display: flex;
    align-items: flex-start;
    gap: @sp-3;
    font-size: @fs-sm;
    color: @ink-2;
    line-height: @lh-base;

    & + & {
      margin-top: @sp-3;
    }
  }

  &__item-icon {
    color: @accent;
    font-size: 18px;
    margin-top: 2px;
    flex-shrink: 0;
  }

  &__close {
    width: 100%;
  }
}

// ============================================================
// 分享弹窗
// ============================================================
.pet-actions__share {
  gap: @sp-1;

  :deep(.van-icon) {
    font-size: 16px;
  }
}

.share-popup {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: @sp-6 @sp-5 @sp-5;
  text-align: center;

  &__title {
    margin: 0 0 @sp-2;
    font-family: @font-serif;
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
    .line-1();
    max-width: 100%;
  }

  &__subtitle {
    margin: 0 0 @sp-5;
    font-size: @fs-sm;
    color: @ink-3;
  }

  &__icons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: @sp-3;
    margin-bottom: @sp-5;
  }

  &__icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    padding: 10px;
    background: @surface-2;
    border: 1px solid @border;
    border-radius: 50%;
    cursor: pointer;
    transition: transform @dur-fast ease, border-color @dur-fast ease,
      box-shadow @dur-fast ease;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }

    &:hover {
      border-color: @accent;
      box-shadow: 0 6px 28px rgba(0, 0, 0, 0.15);
      transform: translateY(-2px);
    }

    &:active {
      transform: translateY(0) scale(0.95);
    }
  }

  &__divider {
    width: 100%;
    height: 1px;
    background: @border;
    margin: 0 0 @sp-4;
  }

  &__link-label {
    margin: 0 0 @sp-2;
    font-size: @fs-xs;
    color: @ink-3;
    letter-spacing: 0.05em;
  }

  &__link {
    display: flex;
    align-items: center;
    gap: @sp-2;
    width: 100%;
    margin-bottom: @sp-5;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 8px 12px;
    font-size: @fs-sm;
    font-family: @font-mono;
    color: @ink-2;
    background: @surface-2;
    border: 1px solid @border;
    border-radius: @radius-sm;
    outline: none;
    cursor: pointer;

    &:focus {
      border-color: @accent;
    }
  }

  &__close {
    width: 100%;
  }
}

// ============================================================
// 导出图片隐藏容器
// ============================================================
.export-image-layer {
  position: fixed;
  top: -9999px;
  left: -9999px;
  z-index: -9999;
  width: 600px;
  background: #f9f7f3;
  color: #3d332c;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial,
    sans-serif;
  pointer-events: none;
}

.ex-watermark {
  position: absolute;
  top: 20px;
  right: 24px;
  font-size: 14px;
  font-weight: 600;
  color: #dcd0bf;
  letter-spacing: 1px;
  z-index: 10;
  font-family: @font-mono;
}

.export-card {
  padding: 40px;
}

.ex-hero {
  text-align: center;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid #ebe3d8;
  display: flex;
  flex-direction: column;
  align-items: center;

  .ex-avatar {
    width: 100px;
    height: 100px;
    border-radius: 50%;
    object-fit: cover;
    box-shadow: 0 0 0 4px #fff, 0 4px 12px rgba(0, 0, 0, 0.1);
    margin-bottom: 16px;
  }
  .ex-name {
    font-size: 28px;
    font-weight: 700;
    margin: 0 0 8px;
    color: #3d332c;
  }
  .ex-intro {
    font-size: 14px;
    color: #7a6c61;
    line-height: 1.6;
    margin: 0 auto 12px;
    max-width: 80%;
  }
}

.ex-section {
  margin-bottom: 24px;

  .ex-title {
    font-size: 16px;
    font-weight: 600;
    color: #3d332c;
    margin: 0 0 12px;
    padding-left: 8px;
    border-left: 3px solid #c25a5a;
  }
}

.ex-photos {
  display: flex;
  gap: 12px;
  justify-content: center;

  img {
    width: 160px;
    height: 160px;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid #ebe3d8;
  }
}

.ex-gifts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;

  .ex-gift-item {
    width: 48px;
    height: 48px;
    padding: 6px;
    background: #fff;
    border-radius: 50%;
    border: 1px solid #ebe3d8;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }
}

.ex-msg-list {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .ex-msg {
    background: #fff;
    padding: 12px 16px;
    border-radius: 8px;
    border: 1px solid #ebe3d8;

    .ex-msg-head {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #a69b91;
      margin-bottom: 6px;
      font-weight: 500;
    }
    p {
      margin: 0;
      font-size: 14px;
      line-height: 1.6;
      color: #3d332c;
      word-break: break-all;
    }
  }
}

.ex-chat-list {
  display: flex;
  flex-direction: column;
  gap: 10px;

  .ex-chat {
    background: #fff;
    padding: 10px 14px;
    border-radius: 8px;
    border: 1px solid #ebe3d8;
    font-size: 13px;
    line-height: 1.5;

    .ex-chat-name {
      font-weight: 600;
      margin-right: 6px;
      color: #a66039;
    }

    &.is-user {
      background: #fef8f5;
      border-color: #fce4d8;
      .ex-chat-name {
        color: #5b8a72;
      }
    }
  }
}

.ex-footer {
  margin-top: 40px;
  text-align: center;
  font-size: 12px;
  color: #a69b91;
  border-top: 1px dashed #ebe3d8;
  padding-top: 20px;
}

// ============================================================
// 合成背景图 Loading 弹窗
// ============================================================
.bgpic-loading-wrap {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 28px 40px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);

  .bgpic-loading-text {
    font-size: 15px;
    color: #5d4737;
    font-weight: 500;
  }
}
// ============================================================
// SEO 内链：相关文章 / 相关宠物
// ============================================================
.pet-related {
  margin-top: @sp-5;
  padding-top: @sp-5;
  border-top: 1px solid @border;

  .section-title__left {
    display: flex;
    align-items: center;
    gap: @sp-2;
  }
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: @sp-3;

  @media (max-width: @bp-sm) {
    grid-template-columns: 1fr;
  }

  &--pets {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  }
}

.related-card {
  display: flex;
  flex-direction: column;
  gap: @sp-2;
  background: @surface-2;
  border: 1px solid @border;
  border-radius: @radius;
  padding: @sp-2;
  text-decoration: none;
  color: inherit;
  transition: border-color @dur-fast ease, transform @dur-fast ease;

  &:hover {
    border-color: @accent;
    transform: translateY(-2px);

    .related-card__title,
    .related-card__name {
      color: @accent;
    }
  }

  &__img {
    border-radius: @radius-sm;
    overflow: hidden;

    img {
      width: 100%;
      height: auto;
      object-fit: cover;
      display: block;
    }
  }

  &__title {
    font-size: @fs-sm;
    font-weight: 600;
    color: @ink-1;
    line-height: 1.4;
    transition: color @dur-fast ease;
  }

  &--pet {
    flex-direction: row;
    align-items: center;
    gap: @sp-2;
  }

  &__avatar {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    object-fit: cover;
    background: @surface;
    flex-shrink: 0;
  }

  &__name {
    font-size: @fs-sm;
    font-weight: 600;
    color: @ink-1;
    transition: color @dur-fast ease;
  }
}

.visit-btn__avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85);
}</style>