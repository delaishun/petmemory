// app/composables/useI18n.ts
import en from '~/locales/en'
import es from '~/locales/es'
import cn from '~/locales/cn'

type Locale = 'en' | 'es' | 'cn'
const SUPPORTED_LOCALES: Locale[] = ['en', 'es', 'cn']

const detectLocale = (langStr: string | undefined): Locale => {
  if (!langStr) return 'en'
  const lower = langStr.toLowerCase()
  if (lower.startsWith('zh')) return 'cn'
  if (lower.startsWith('es')) return 'es'
  return 'en'
}

export const useI18n = () => {
  const route = useRoute()
  const router = useRouter()

  const acceptLangHeader = import.meta.server
    ? (useRequestHeaders(['accept-language']) as Record<string, string>)['accept-language']
    : undefined

  const locale = useState<Locale>('app_locale', () => detectLocale(acceptLangHeader))

  const langMap: Record<Locale, string> = { en: 'en', es: 'es', cn: 'zh-CN' }
  const ogLocaleMap: Record<Locale, string> = { en: 'en_US', es: 'es_ES', cn: 'zh_CN' }

  // SSR + CSR 都生效：useHead 动态覆盖 html lang 和 og:locale
  useHead({
    htmlAttrs: computed(() => ({ lang: langMap[locale.value] })),
    meta: computed(() => [
      { property: 'og:locale', content: ogLocaleMap[locale.value] },
    ]),
  })

  const initLocale = () => {
    const queryLang = route.query.lang as string

    if (SUPPORTED_LOCALES.includes(queryLang as Locale)) {
      locale.value = queryLang as Locale
    } else if (import.meta.client) {
      const storedLang = localStorage.getItem('lang') as Locale
      if (SUPPORTED_LOCALES.includes(storedLang)) {
        locale.value = storedLang
      } else {
        locale.value = detectLocale(navigator.language)
      }
    }
  }

  // 客户端持久化 + 双保险同步
  watch(locale, (val) => {
    if (import.meta.client) {
      localStorage.setItem('lang', val)
      document.documentElement.lang = langMap[val]
    }
  })

  // 切换语言方法
  const setLocale = (lang: Locale) => {
    locale.value = lang
    // 如果当前 URL 有 lang 参数，平滑替换，保持 URL 一致性
    if (route.query.lang) {
      router.replace({ query: { ...route.query, lang } })
    }
  }

  // 翻译函数，支持简单的 {xx} 占位符替换
  const t = (key: string, params?: Record<string, any>) => {
    const dictMap: Record<Locale, typeof en> = { en, es, cn }
    const dict = dictMap[locale.value]
    let text = dict[key as keyof typeof en] || key
    
    if (params) {
      Object.keys(params).forEach((k) => {
        text = text.replace(new RegExp(`{${k}}`, 'g'), String(params[k]))
      })
    }
    return text
  }

  return { locale, setLocale, t, initLocale }
}