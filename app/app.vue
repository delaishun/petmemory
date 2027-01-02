<!-- app/app.vue -->
<script setup lang="ts">
import { DodoPayments } from 'dodopayments-checkout'

const config = useRuntimeConfig()

// 确保只在客户端执行
if (import.meta.client) {
  // 根据你的环境配置决定是 test 还是 live
  // 这里假设 config.public.dodoEnvironment 存在，如果没有可以写死 'test'
  const dodoMode = (config.public.dodoEnvironment as 'test' | 'live') || 'test'

  DodoPayments.Initialize({
    mode: dodoMode,
    displayType: 'overlay',
    onEvent: (event) => {
      // 全局事件监听（可选）
      // 具体的业务回调（如关闭弹窗重置按钮）建议在组件内部处理
      console.log('[Dodo SDK] Global event:', event.event_type)
    }
  })
}

function recover() {
  if (import.meta.client) window.location.reload()
}
</script>

<template>
  <div>
    <nuxt-layout>
      <NuxtErrorBoundary>
        <nuxt-page></nuxt-page>
        <template #error>
          <div style="padding: 64px 24px; text-align: center;">
            <p style="font-size: 15px; color: #7A6C61; margin-bottom: 16px;">
              页面渲染出现问题，请刷新重试
            </p>
            <button
              style="padding: 10px 24px; border: none; border-radius: 8px; background: #E8A87C; color: #fff; font-size: 14px;"
              @click="recover"
            >
              刷新页面
            </button>
          </div>
        </template>
      </NuxtErrorBoundary>
    </nuxt-layout>
  </div>
</template>