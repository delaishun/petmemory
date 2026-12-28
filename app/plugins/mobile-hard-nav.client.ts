/**
 * 全站强制硬跳转（移动端 + 桌面端）。
 *
 * 根因：项目里多处使用 backdrop-filter，移动浏览器
 * （Chrome / QQ / iOS Safari）在 SPA 软导航后会出现
 * 旧页面 GPU 合成层不释放、视觉卡住的问题；桌面端也
 * 出现过首页点击宠物头像后软导航长时间不跳转的问题。
 *
 * 绕过方案：所有端一律改成浏览器原生硬加载
 * （window.location.assign），彻底绕开 Vue Router
 * 的软导航机制。牺牲一点加载速度换取 100% 可靠的导航。
 *
 * 同路径、仅查询参数变化（如 ?page=2）不受影响，仍走软导航。
 */
import { defineNuxtPlugin, useRouter } from '#app';
import type { RouteLocationNormalized } from '#vue-router';

export default defineNuxtPlugin(() => {
  if (import.meta.server) return;

  const router = useRouter();

  router.beforeEach((to: RouteLocationNormalized) => {
    if (to.path === router.currentRoute.value.path) return;

    window.location.assign(to.fullPath);

    return false;
  });
});