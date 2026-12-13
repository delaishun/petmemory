/**
 * 移动端强制硬跳转。
 *
 * 根因：项目里多处使用 backdrop-filter，所有移动浏览器
 * （Chrome / QQ / iOS Safari）在 SPA 软导航后都可能出现
 * 旧页面 GPU 合成层不释放、视觉卡住的问题。
 *
 * 绕过方案：移动端上，所有内部链接一律改成浏览器原生
 * 硬加载（window.location.href），彻底绕开 Vue Router
 * 的软导航机制。牺牲一点加载速度换取 100% 可靠的导航。
 *
 * 桌面端不受影响，继续使用软导航。
 */
import { defineNuxtPlugin, useRouter } from '#app';
import type { RouteLocationNormalized } from '#vue-router';

export default defineNuxtPlugin(() => {
  if (import.meta.server) return;

  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) || window.innerWidth < 768;

  if (!isMobile) return;

  const router = useRouter();

  router.beforeEach((to: RouteLocationNormalized) => {
    if (to.path === router.currentRoute.value.path) return;

    window.location.assign(to.fullPath);

    return false;
  });
});