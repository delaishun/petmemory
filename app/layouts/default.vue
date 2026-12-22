<!-- app/layouts/default.vue -->
<script setup lang="ts">
import type { AuthUser } from "~/types/auth";
import { useI18n } from "~/composables/useI18n";

const { t, locale, setLocale, initLocale } = useI18n();

// 初始化语言设置
initLocale();

// 全局登录用户。
const user = useState<AuthUser | null>("auth:user", () => null);
const isLoggedIn = computed(() => !!user.value);

// ---------- 登录 / 注册弹窗 ----------
const loginModalVisible = ref(false);
const loginModalMode = ref<"login" | "register">("login");

// ---------- 问题反馈弹窗 ----------
const feedbackModalVisible = ref(false);

function openLogin(mode: "login" | "register" = "login") {
  loginModalMode.value = mode;
  loginModalVisible.value = true;
}

// ---------- 顶栏滚动阴影 ----------
const scrolled = ref(false);
const onScroll = () => {
  scrolled.value = window.scrollY > 4;
};

onMounted(() => {
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll);
});

// ---------- 页脚年份 ----------
const year = new Date().getFullYear();
</script>

<template>
  <div class="layout-wrapper">
    <!-- ============ 顶部导航 ============ -->
    <header class="site-header" :class="{ 'is-scrolled': scrolled }">
      <div class="container site-header__inner">
        <!-- 左：Logo -->
        <NuxtLink to="/" class="site-header__logo">
          <span class="site-header__logo-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path
                d="M12 21s-6.7-4.3-9.3-8.1C.6 9.9 2.2 6 6.1 6c2 0 3.5 1.1 4.4 2.4l1.5 2.1 1.5-2.1C14.4 7.1 15.9 6 17.9 6c3.9 0 5.5 3.9 3.4 6.9C18.7 16.7 12 21 12 21z"
              />
            </svg>
          </span>
          <span class="site-header__logo-text serif">{{ t("app_name") }}</span>
        </NuxtLink>

        <!-- 中：主导航 -->
        <nav class="site-header__nav" aria-label="Main Navigation">
          <NuxtLink to="/" class="site-header__link">{{ t("nav_home") }}</NuxtLink>
          <NuxtLink to="/pets" class="site-header__link">{{ t("nav_pets") }}</NuxtLink>
          <NuxtLink to="/articles" class="site-header__link">{{
            t("articles_title")
          }}</NuxtLink>
          <NuxtLink to="/videos" class="site-header__link">{{ t("nav_videos") }}</NuxtLink>
          <NuxtLink to="/about" class="site-header__link">{{ t("nav_about") }}</NuxtLink>
        </nav>

        <!-- 右：语言切换 + 管理后台 + 登录按钮 / 圆形头像 -->
        <div class="site-header__right">
          <!-- 语言切换器 -->
          <div class="lang-switch">
            <button
              type="button"
              :class="{ 'is-active': locale === 'en' }"
              @click="setLocale('en')"
            >
              EN
            </button>
            <span class="lang-switch__divider">/</span>
            <button
              type="button"
              :class="{ 'is-active': locale === 'es' }"
              @click="setLocale('es')"
            >
              ES
            </button>
            <span class="lang-switch__divider">/</span>
            <button
              type="button"
              :class="{ 'is-active': locale === 'cn' }"
              @click="setLocale('cn')"
            >
              中
            </button>
          </div>

          <!-- 👇 新增：管理后台入口 -->
          <NuxtLink
            v-if="isLoggedIn && user?.isAdmin"
            to="/petadm"
            class="site-header__admin"
          >
            {{ t("admin_panel") }}
          </NuxtLink>
          <!-- 👆 新增结束 -->

          <!-- 登录 / 头像 -->
          <template v-if="!isLoggedIn">
            <button
              type="button"
              class="btn btn--dark btn--sm"
              @click="openLogin('login')"
            >
              {{ t("nav_login") }}
            </button>
          </template>

          <NuxtLink
            v-else
            :to="`/users/${user!.id}`"
            class="avatar"
            :title="user?.nickname"
            :aria-label="user?.nickname"
          >
            <!-- 👇 替换为 OssImg，尺寸 36x36 -->
            <OssImg
              v-if="user?.avatarUrl"
              class="avatar__img"
              :src="user.avatarUrl"
              :alt="user.nickname"
              :width="36"
              :height="36"
            />
            <span v-else class="avatar__fallback">
              {{ user?.nickname?.charAt(0)?.toUpperCase() || "?" }}
            </span>
          </NuxtLink>
        </div>
      </div>
    </header>

    <!-- ============ 主内容 ============ -->
    <main class="site-main">
      <slot />
    </main>

    <!-- ============ 页脚 ============ -->
    <footer class="site-footer">
      <div class="container site-footer__inner">
        <div class="site-footer__brand">
          <div class="site-footer__name serif">{{ t("app_name") }}</div>
          <p class="site-footer__desc">{{ t("footer_slogan") }}</p>
        </div>

        <!-- 精简后的链接区 -->
        <div class="site-footer__links">
          <!-- 👇 仅在页脚保留 Pricing 链接 -->
          <NuxtLink to="/pricing" class="site-footer__link">{{ t("footer_pricing") }}</NuxtLink>
          
          <NuxtLink to="/about" class="site-footer__link">{{
            t("footer_about_us")
          }}</NuxtLink>
          <NuxtLink to="/contact" class="site-footer__link">{{
            t("footer_contact")
          }}</NuxtLink>
          <NuxtLink to="/terms" class="site-footer__link">{{
            t("terms_title")
          }}</NuxtLink>
          <NuxtLink to="/privacy" class="site-footer__link">{{
            t("privacy_title")
          }}</NuxtLink>
          <NuxtLink to="/refund" class="site-footer__link">{{ t("refund_title") }}</NuxtLink>
        </div>

        <!-- 社交媒体 -->
        <div class="site-footer__social">
          <div class="site-footer__social-title">{{ t("footer_social") }}</div>
          <div class="site-footer__social-list">
            <a
              href="https://www.facebook.com/petmemory.me"
              target="_blank"
              rel="noopener noreferrer"
              class="site-footer__social-link"
              title="Facebook"
              aria-label="Facebook"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M13.5 21v-7.5h2.5l.5-3h-3V8.5c0-.9.2-1.5 1.5-1.5h1.5V4.3C16.4 4.2 15.4 4 14.2 4c-2.5 0-4.2 1.5-4.2 4.3V10.5H7v3h3V21h3.5z"/>
              </svg>
            </a>
            <a
              href="https://www.youtube.com/@petmemory-me"
              target="_blank"
              rel="noopener noreferrer"
              class="site-footer__social-link"
              title="YouTube"
              aria-label="YouTube"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M23.5 7.2c-.3-1-1-1.8-2-2C19.4 4.8 12 4.8 12 4.8s-7.4 0-9.5.4c-1 .2-1.7 1-2 2-.4 2.1-.4 4.8-.4 4.8s0 2.7.4 4.8c.3 1 1 1.8 2 2 2.1.4 9.5.4 9.5.4s7.4 0 9.5-.4c1-.2 1.7-1 2-2 .4-2.1.4-4.8.4-4.8s0-2.7-.4-4.8zM10 15.5V8.5l6 3.5-6 3.5z"/>
              </svg>
            </a>
            <a
              href="https://x.com/fczx1999"
              target="_blank"
              rel="noopener noreferrer"
              class="site-footer__social-link"
              title="X (Twitter)"
              aria-label="X (Twitter)"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </a>
            <a
              href="https://www.instagram.com/petmemory.me/"
              target="_blank"
              rel="noopener noreferrer"
              class="site-footer__social-link"
              title="Instagram"
              aria-label="Instagram"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2M12 0C8.7 0 8.3 0 7.1.1 5.8.1 5 .3 4.2.6c-.8.3-1.5.7-2.1 1.3-.6.6-1 1.3-1.3 2.1C.3 5 .1 5.8.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.1 1.3.3 2.1.6 2.9.3.8.7 1.5 1.3 2.1.6.6 1.3 1 2.1 1.3.8.3 1.6.5 2.9.6C8.3 24 8.7 24 12 24s3.7 0 4.9-.1c1.3-.1 2.1-.3 2.9-.6.8-.3 1.5-.7 2.1-1.3.6-.6 1-1.3 1.3-2.1.3-.8.5-1.6.6-2.9.1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.1-1.3-.3-2.1-.6-2.9-.3-.8-.7-1.5-1.3-2.1-.6-.6-1.3-1-2.1-1.3-.8-.3-1.6-.5-2.9-.6C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 100 12.4 6.2 6.2 0 000-12.4zm0 10.2a4 4 0 110-8 4 4 0 010 8zm6.4-11.8a1.44 1.44 0 100 2.88 1.44 1.44 0 000-2.88z"/>
              </svg>
            </a>
            <a
              href="https://www.tiktok.com/@petmemry.me"
              target="_blank"
              rel="noopener noreferrer"
              class="site-footer__social-link"
              title="TikTok"
              aria-label="TikTok"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-4.17.06-8.34.07-12.51z"/>
              </svg>
            </a>
          </div>
        </div>

        <!-- 问题反馈 -->
        <div class="site-footer__feedback">
          <button
            type="button"
            class="site-footer__feedback-btn"
            @click="feedbackModalVisible = true"
          >
            {{ t("footer_feedback") }}
          </button>
        </div>

        <!-- 友情链接 -->
        <div class="site-footer__friendly">
          <div class="site-footer__friendly-title">{{ t("footer_friendly_links") }}</div>
          <a
            href="https://www.sanctuaryforseniordogs.org"
            target="_blank"
            rel="noopener noreferrer"
            class="site-footer__friendly-link"
            title="Sanctuary"
          >
            <OssImg
              src="https://img.petmemory.me/pet_bgs/Sanctuary.jpg"
              alt="Sanctuary"
            />
          </a>
        </div>
      </div>

      <div class="site-footer__bottom">
        <div class="container">
          {{ t("footer_copyright", { year, app_name: t("app_name") }) }}
        </div>
      </div>
    </footer>

    <!-- ============ 登录 / 注册弹窗 ============ -->
    <LoginModal
      v-if="loginModalVisible"
      v-model="loginModalVisible"
      :initial-mode="loginModalMode"
      @success="loginModalVisible = false"
    />

    <!-- ============ 问题反馈弹窗 ============ -->
    <FeedbackModal v-model="feedbackModalVisible" />
  </div>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

// ============================================================
// 整体骨架
// ============================================================
.layout-wrapper {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: @paper;
}

.site-main {
  flex: 1;
}

// ============================================================
// 顶部导航
// ============================================================
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: fade(@paper, 88%);
  backdrop-filter: saturate(180%) blur(12px);
  -webkit-backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid @border;
  transition: box-shadow @dur-base ease;

  &.is-scrolled {
    box-shadow: @shadow-1;
  }

  &__inner {
    height: 64px;
    display: flex;
    align-items: center;
    gap: @sp-5;
  }

  // ---------- Logo ----------
  &__logo {
    display: inline-flex;
    align-items: center;
    gap: @sp-2;
    color: @ink-1;
    text-decoration: none;
    flex-shrink: 0;

    &:hover {
      color: @ink-1;
    }
  }

  &__logo-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: @accent;
    color: @ink-1;
    box-shadow: 0 2px 6px fade(@accent, 45%);
  }

  &__logo-text {
    font-size: @fs-lg;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  // ---------- 主导航 ----------
  &__nav {
    display: flex;
    align-items: center;
    gap: @sp-5;
    margin-left: @sp-4;

    @media (max-width: @bp-md) {
      display: none;
    }
  }

  &__link {
    position: relative;
    font-size: @fs-sm;
    color: @ink-2;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }

    &.router-link-active {
      color: @ink-1;
      font-weight: 500;

      &::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: -22px;
        height: 2px;
        background: @accent;
        border-radius: 1px;
      }
    }
  }

  // ---------- 右侧操作区 ----------
  &__right {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: @sp-4;
  }

  // 👇 新增：管理后台按钮样式
  &__admin {
    font-size: @fs-sm;
    color: @accent;
    background: @accent-soft;
    padding: 4px 10px;
    border-radius: @radius-pill;
    font-weight: 600;
    text-decoration: none;
    transition: background @dur-fast ease, color @dur-fast ease;

    &:hover {
      background: @accent;
      color: @surface;
    }
  }
}

// ============================================================
// 语言切换器
// ============================================================
.lang-switch {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: @fs-sm;
  user-select: none;

  button {
    background: none;
    border: none;
    padding: 4px 6px;
    color: @ink-3;
    cursor: pointer;
    font-size: @fs-sm;
    border-radius: @radius-sm;
    transition: all @dur-fast ease;

    &:hover {
      color: @accent;
      background: @surface-2;
    }

    &.is-active {
      color: @ink-1;
      font-weight: 600;
    }
  }

  &__divider {
    color: @border-strong;
    font-size: 12px;
  }
}

// ============================================================
// 用户头像
// ============================================================
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  text-decoration: none;
  flex: 0 0 auto;
  border: 1px solid @border;
  transition: transform @dur-fast ease, box-shadow @dur-fast ease;

  &:hover {
    transform: scale(1.04);
    box-shadow: 0 0 0 3px @accent-soft;
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__fallback {
    width: 100%;
    height: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: @font-serif;
    font-size: @fs-base;
    font-weight: 700;
    color: @accent;
    background: @surface-2;
    user-select: none;
  }
}

// ============================================================
// 页脚
// ============================================================
.site-footer {
  margin-top: auto;
  background: @surface-2;
  border-top: 1px solid @border;

  &__inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: @sp-6;
    padding-top: @sp-6;
    padding-bottom: @sp-6;

    @media (max-width: @bp-md) {
      flex-direction: column;
      align-items: flex-start;
      gap: @sp-5;
    }
  }

  &__brand {
    max-width: 340px;
  }

  &__name {
    font-size: @fs-lg;
    font-weight: 700;
    color: @ink-1;
    margin-bottom: @sp-2;
  }

  &__desc {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-2;
    line-height: @lh-base;
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    gap: @sp-5;

    @media (max-width: @bp-sm) {
      gap: @sp-4;
    }
  }

  &__link {
    font-size: @fs-sm;
    color: @ink-3;
    text-decoration: none;
    transition: color @dur-fast ease;

    &:hover {
      color: @accent;
    }
  }

  &__social {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: @sp-2;
  }

  &__social-title {
    font-size: @fs-sm;
    font-weight: 500;
    color: @ink-2;
  }

  &__social-list {
    display: flex;
    align-items: center;
    gap: @sp-3;
  }

  &__social-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: @ink-3;
    background: @surface;
    border: 1px solid @border;
    text-decoration: none;
    transition: all @dur-fast ease;

    &:hover {
      color: @surface;
      background: @accent;
      border-color: @accent;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px fade(@accent, 35%);
    }
  }

  &__feedback {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: @sp-2;
  }

  &__feedback-btn {
    display: inline-flex;
    align-items: center;
    padding: 6px 14px;
    font-family: @font-sans;
    font-size: @fs-sm;
    color: @ink-2;
    background: transparent;
    border: 1px solid @border-strong;
    border-radius: @radius;
    cursor: pointer;
    transition: all @dur-fast ease;

    &:hover {
      color: @accent;
      border-color: @accent;
    }
  }

  &__friendly {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: @sp-2;
  }

  &__friendly-title {
    font-size: @fs-sm;
    font-weight: 500;
    color: @ink-2;
  }

  &__friendly-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    overflow: hidden;
    background: transparent;
    transition: transform @dur-fast ease, box-shadow @dur-fast ease;

    &:hover {
      transform: scale(1.08);
      box-shadow: 0 2px 10px fade(@ink-1, 15%);
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 50%;
    }
  }

  &__bottom {
    border-top: 1px solid @border;
    padding: @sp-4 0;
    text-align: center;
    font-size: @fs-xs;
    color: @ink-3;
  }
}

// ============================================================
// 按钮新增：深色样式
// ============================================================
.btn--dark {
  color: @surface;
  background: @ink-1;
  border-color: @ink-1;

  &:hover {
    color: @surface;
    background: lighten(@ink-1, 10%);
    border-color: lighten(@ink-1, 10%);
  }
}
</style>