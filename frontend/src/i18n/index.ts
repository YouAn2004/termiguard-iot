import { ref, computed, type App, type Ref } from 'vue'
import { en, type MessageSchema } from './en'
import { zh } from './zh'
import { ms } from './ms'

export type LocaleCode = 'en' | 'zh' | 'ms'

const STORAGE_KEY = 'termaguard_locale'
const GLOBAL_LOCALE_KEY = '__TERMAGUARD_CURRENT_LOCALE__'

const messages: Record<LocaleCode, MessageSchema> = {
  en,
  zh,
  ms
}

function getInitialLocale(): LocaleCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'zh' || saved === 'ms') {
      return saved
    }
  } catch {
    // ignore storage errors
  }
  return 'en'
}

// Ensure a single shared reactive Ref even if Vite loads the module via both /src/... and /@fs/...
const globalObj = globalThis as Record<string, any>
if (!globalObj[GLOBAL_LOCALE_KEY]) {
  globalObj[GLOBAL_LOCALE_KEY] = ref<LocaleCode>(getInitialLocale())
}
export const currentLocale: Ref<LocaleCode> = globalObj[GLOBAL_LOCALE_KEY]

export function setLocale(code: LocaleCode) {
  currentLocale.value = code
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = code === 'zh' ? 'zh-CN' : code === 'ms' ? 'ms-MY' : 'en'
  }
}

function getNestedValue(obj: any, path: string): any {
  const parts = path.split('.')
  let cur = obj
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = cur[part]
  }
  return cur
}

export function t(key: string, params?: Record<string, string | number>): string {
  const activeDict = messages[currentLocale.value] || messages.en
  let val = getNestedValue(activeDict, key)
  if (val === undefined) {
    val = getNestedValue(messages.en, key)
  }
  if (typeof val !== 'string') {
    return key
  }
  if (!params) return val
  return val.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`))
}

export function getLocaleMessages() {
  return computed(() => messages[currentLocale.value] || messages.en)
}

export function translateLevel(level?: string | null): string {
  if (!level) return t('common.safe')
  switch (level.toLowerCase()) {
    case 'high':
      return t('common.high')
    case 'medium':
      return t('common.medium')
    case 'low':
      return t('common.low')
    case 'safe':
      return t('common.safe')
    default:
      return level
  }
}

export function formatCleanTimeAgoLocalized(timestamp?: string): string {
  if (!timestamp) return t('common.verifiedClean')
  const time = new Date(timestamp).getTime()
  if (isNaN(time)) return t('common.verifiedClean')
  const diffMs = Date.now() - time
  const diffDays = Math.floor(diffMs / (24 * 3600 * 1000))
  if (diffDays <= 0) return t('common.verifiedCleanToday')
  if (diffDays === 1) return t('common.verifiedCleanOneDay')
  return t('common.verifiedCleanDaysAgo', { days: diffDays })
}

export function translateWindowSummary(summary?: string | null, fallbackKey: string = 'stationCard.evaluatingCycles'): string {
  if (!summary || !summary.trim()) return t(fallbackKey)
  const trimmed = summary.trim()

  let m = trimmed.match(/^(\d+)\/(\d+)\s+active detections in past 90 mins\s*\(Confirmed Infestation\)$/i)
  if (m) return t('stationCard.wsActiveDetectionsConfirmed', { hits: m[1], total: m[2] })

  m = trimmed.match(/^(\d+)\/(\d+)\s+active detections in past 90 mins\s*\(Suspected Active Foraging\)$/i)
  if (m) return t('stationCard.wsActiveDetectionsSuspected', { hits: m[1], total: m[2] })

  m = trimmed.match(/^(\d+)\/(\d+)\s+active detections in past 90 mins$/i)
  if (m) return t('stationCard.wsActiveDetections', { hits: m[1], total: m[2] })

  m = trimmed.match(/^(\d+)\/(\d+)\s+triggers\s*-\s*Gated Asleep\s*\(Normal Baseline\)$/i)
  if (m) return t('stationCard.wsGatedAsleepBaseline', { hits: m[1], total: m[2] })

  m = trimmed.match(/^(\d+)\/(\d+)\s+moisture elevated cycles\s*\(Under Observation\)$/i)
  if (m) return t('stationCard.wsMoistureElevated', { hits: m[1], total: m[2] })

  m = trimmed.match(/^(\d+)\/(\d+)\s+telemetry cycles\s*-\s*Live Telemetry Active$/i)
  if (m) return t('stationCard.wsLiveTelemetryActive', { hits: m[1], total: m[2] })

  return trimmed
}

export function useI18n() {
  return {
    locale: currentLocale,
    setLocale,
    t,
    tm: getLocaleMessages(),
    translateLevel,
    translateWindowSummary,
    formatCleanTimeAgo: formatCleanTimeAgoLocalized
  }
}

export const i18nPlugin = {
  install(app: App) {
    app.config.globalProperties.$t = t
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $t: typeof t
  }
}
