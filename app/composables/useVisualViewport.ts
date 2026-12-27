// app/composables/useVisualViewport.ts

/**
 * 实测「可视视口」的几何参数，解决移动端 vh / svh / dvh 单位兼容问题。
 *
 * 背景：部分安卓浏览器（如 QQ 浏览器）对 svh/dvh 支持不全，
 * 且 position:fixed 的锚定基于「布局视口」（含被工具栏遮挡的区域），
 * 导致底部弹窗（礼物面板 / 支付面板）高度超出可见区域：
 * 按钮被遮挡、顶部被裁切且无法滚动。
 *
 * 方案：读取 window.visualViewport（退化到 window.innerHeight），
 * 算出真实可见高度与上下被工具栏遮挡的高度，通过 CSS 变量 / 内联 style 交给面板使用。
 * 在电脑、iPhone、安卓 Edge、QQ 浏览器上表现一致；不支持时自动回退到 svh/vh。
 */
export const useVisualViewport = () => {
  // 可视视口高度（px），SSR 时为 0；为 0 时样式回退到 svh/vh
  const visualHeight = ref(0)
  // 可视区顶部被工具栏遮挡的高度（px）
  const visualTop = ref(0)
  // 可视区底部被工具栏遮挡的高度（px）
  const visualBottom = ref(0)

  function measure() {
    if (typeof window === 'undefined') return
    const vv = window.visualViewport
    const visH = vv ? vv.height : window.innerHeight
    const layoutH = document.documentElement.clientHeight
    const top = Math.round(vv?.offsetTop || 0)
    visualHeight.value = Math.round(visH || 0)
    visualTop.value = top
    visualBottom.value = Math.max(0, Math.round(layoutH - top - (visH || 0)))
  }

  onMounted(() => {
    measure()
    window.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('scroll', measure)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', measure)
    window.visualViewport?.removeEventListener('resize', measure)
    window.visualViewport?.removeEventListener('scroll', measure)
  })

  return { visualHeight, visualTop, visualBottom, measure }
}