<script setup lang="ts">
import { showToast } from 'vant'
import { useI18n } from '~/composables/useI18n'

const { t } = useI18n()

interface Props {
  modelValue: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

// ---------- v-model ----------
const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

// ---------- 表单状态 ----------
const MAX_LEN = 1000
const form = reactive({
  email: '',
  content: '',
})
const errors = reactive({
  email: '',
  content: '',
  global: '',
})
const loading = ref(false)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(): boolean {
  errors.email = ''
  errors.content = ''
  errors.global = ''

  const email = form.email.trim()
  const content = form.content.trim()

  if (!email) {
    errors.email = t('feedback_err_email_required')
  } else if (!EMAIL_RE.test(email)) {
    errors.email = t('feedback_err_email_invalid')
  }

  if (!content) {
    errors.content = t('feedback_err_content_required')
  } else if (content.length > MAX_LEN) {
    errors.content = t('feedback_err_content_max')
  }

  return !errors.email && !errors.content
}

async function handleSubmit() {
  if (loading.value) return
  if (!validate()) return

  loading.value = true
  try {
    const { $api } = useNuxtApp()
    // user_id 由后端 tryAuthenticate 自动解析（未登录=0），前端无需传
    await $api('/api/feedback', {
      method: 'POST',
      body: {
        email: form.email.trim().toLowerCase(),
        content: form.content.trim(),
      },
    })
    showToast({ type: 'success', message: t('feedback_msg_success') })
    visible.value = false
  } catch (err: any) {
    // 429 = 同一邮箱提交过于频繁（后端每小时限 5 条）
    if (err?.statusCode === 429) {
      errors.global = t('feedback_err_too_many')
    } else {
      errors.global = err?.data?.error || err?.data?.message || err?.message || t('feedback_err_submit_failed')
    }
  } finally {
    loading.value = false
  }
}

// 每次打开时重置表单
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      form.email = ''
      form.content = ''
      errors.email = ''
      errors.content = ''
      errors.global = ''
      loading.value = false
    }
  }
)
</script>

<template>
  <van-popup
    v-model:show="visible"
    round
    :style="{ width: '92%', maxWidth: '420px' }"
    :close-on-click-overlay="!loading"
    teleport="body"
  >
    <div class="feedback">
      <header class="feedback__header">
        <h2 class="feedback__title">{{ t('feedback_title') }}</h2>
        <p class="feedback__subtitle">{{ t('feedback_subtitle') }}</p>
      </header>

      <form class="feedback__form" novalidate @submit.prevent="handleSubmit">
        <p v-if="errors.global" class="feedback__error">{{ errors.global }}</p>

        <!-- 邮箱 -->
        <div class="field">
          <label class="field__label" for="feedback-email">{{ t('feedback_email_label') }}</label>
          <input
            id="feedback-email"
            v-model.trim="form.email"
            type="email"
            class="input"
            :placeholder="t('feedback_email_placeholder')"
            autocomplete="email"
            :disabled="loading"
          />
          <span v-if="errors.email" class="field__error">{{ errors.email }}</span>
        </div>

        <!-- 问题/意见 -->
        <div class="field">
          <label class="field__label" for="feedback-content">{{ t('feedback_content_label') }}</label>
          <textarea
            id="feedback-content"
            v-model="form.content"
            class="textarea feedback__textarea"
            rows="5"
            :maxlength="MAX_LEN"
            :placeholder="t('feedback_content_placeholder')"
            :disabled="loading"
          ></textarea>
          <div class="feedback__counter" :class="{ 'is-warn': form.content.length >= MAX_LEN }">
            {{ form.content.length }}/{{ MAX_LEN }}
          </div>
          <span v-if="errors.content" class="field__error">{{ errors.content }}</span>
        </div>

        <button type="submit" class="btn btn--primary feedback__submit" :disabled="loading">
          {{ loading ? t('feedback_submitting') : t('feedback_submit') }}
        </button>
      </form>
    </div>
  </van-popup>
</template>

<style scoped lang="less">
@import "~/assets/css/common.less";

.feedback {
  padding: @sp-6 @sp-5 @sp-5;

  @media (max-width: @bp-sm) {
    padding: @sp-5 @sp-4 @sp-4;
  }

  &__header {
    text-align: center;
    margin-bottom: @sp-5;
  }

  &__title {
    margin: 0 0 @sp-1;
    font-family: @font-serif;
    font-size: @fs-xl;
    font-weight: 700;
    color: @ink-1;
    letter-spacing: -.01em;
  }

  &__subtitle {
    margin: 0;
    font-size: @fs-sm;
    color: @ink-3;
    line-height: @lh-base;
  }

  &__error {
    margin: 0 0 @sp-3;
    padding: @sp-2 @sp-3;
    font-size: @fs-sm;
    color: @danger;
    background: fade(@danger, 8%);
    border-radius: @radius-sm;
    line-height: 1.5;
  }

  &__textarea {
    resize: vertical;
    min-height: 110px;
  }

  &__counter {
    align-self: flex-end;
    font-size: @fs-xs;
    color: @ink-3;

    &.is-warn {
      color: @danger;
    }
  }

  &__submit {
    width: 100%;
    margin-top: @sp-2;
  }
}
</style>
