import * as SecureStore from 'expo-secure-store'
import { setBaseUrlOverride } from './config'

const TOKEN_KEY = 'zhidao_token'
const SERVER_KEY = 'zhidao_server_url'
const NOTIF_KEY = 'zhidao_notif_settings'
const THEME_KEY = 'zhidao_theme'
const CRED_EMAIL_KEY = 'zhidao_cred_email'
const CRED_PASSWORD_KEY = 'zhidao_cred_password'
const SELECTION_KEY = 'zhidao_allow_text_selection'

export interface NotifSettings {
  /** 到点事项提醒（事项结束时间前推送系统通知） */
  taskReminders: boolean
  /** 每日汇总提醒 */
  dailySummary: boolean
  /** 每日提醒时间 HH:mm */
  dailyTime: string
}

export const DEFAULT_NOTIF_SETTINGS: NotifSettings = {
  taskReminders: true,
  dailySummary: false,
  dailyTime: '09:00',
}

export async function loadToken(): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(TOKEN_KEY)) || ''
  } catch {
    return ''
  }
}

export async function saveToken(tokenValue: string) {
  try {
    if (tokenValue) await SecureStore.setItemAsync(TOKEN_KEY, tokenValue)
    else await SecureStore.deleteItemAsync(TOKEN_KEY)
  } catch {
    // 存储不可用时静默跳过
  }
}

/** 读取应用内覆盖的服务器地址并注入 config；返回最终生效地址 */
export async function loadServerUrl(): Promise<string> {
  try {
    const saved = (await SecureStore.getItemAsync(SERVER_KEY)) || ''
    setBaseUrlOverride(saved)
  } catch {
    // 忽略存储不可用
  }
  const { getApiBaseUrl } = await import('./config')
  return getApiBaseUrl()
}

export async function saveServerUrl(url: string) {
  try {
    if (url) await SecureStore.setItemAsync(SERVER_KEY, url)
    else await SecureStore.deleteItemAsync(SERVER_KEY)
  } catch {
    // 忽略存储不可用
  }
  setBaseUrlOverride(url)
}

export async function loadNotifSettings(): Promise<NotifSettings> {
  try {
    const raw = await SecureStore.getItemAsync(NOTIF_KEY)
    if (!raw) return { ...DEFAULT_NOTIF_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<NotifSettings>
    return { ...DEFAULT_NOTIF_SETTINGS, ...parsed }
  } catch {
    return { ...DEFAULT_NOTIF_SETTINGS }
  }
}

export async function saveNotifSettings(settings: NotifSettings) {
  try {
    await SecureStore.setItemAsync(NOTIF_KEY, JSON.stringify(settings))
  } catch {
    // 忽略存储不可用
  }
}

/** 主题偏好：默认浅色（与桌面端一致） */
export async function loadThemeMode(): Promise<'light' | 'dark'> {
  try {
    const v = await SecureStore.getItemAsync(THEME_KEY)
    return v === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export async function saveThemeMode(mode: 'light' | 'dark') {
  try {
    await SecureStore.setItemAsync(THEME_KEY, mode)
  } catch {
    // 忽略存储不可用
  }
}

/**
 * 记住的登录凭据：独立于登录令牌存储，退出登录后依然保留，
 * 下次进登录页自动回填。凭据服务不可用时静默跳过，不阻塞登录。
 */
export interface SavedCredentials {
  email: string
  password: string
}

export async function loadCredentials(): Promise<SavedCredentials | null> {
  try {
    const [email, password] = await Promise.all([
      SecureStore.getItemAsync(CRED_EMAIL_KEY),
      SecureStore.getItemAsync(CRED_PASSWORD_KEY),
    ])
    if (email && password) return { email, password }
    return null
  } catch {
    return null
  }
}

export async function saveCredentials(email: string, password: string) {
  try {
    await SecureStore.setItemAsync(CRED_EMAIL_KEY, email)
    await SecureStore.setItemAsync(CRED_PASSWORD_KEY, password)
  } catch {
    // 凭据服务不可用时静默跳过
  }
}

export async function clearCredentials() {
  try {
    await SecureStore.deleteItemAsync(CRED_EMAIL_KEY)
    await SecureStore.deleteItemAsync(CRED_PASSWORD_KEY)
  } catch {
    // 忽略存储不可用
  }
}

/** 应用内文本复制开关：默认关闭（与桌面端一致） */
export async function loadAllowTextSelection(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(SELECTION_KEY)) === '1'
  } catch {
    return false
  }
}

export async function saveAllowTextSelection(allow: boolean) {
  try {
    await SecureStore.setItemAsync(SELECTION_KEY, allow ? '1' : '0')
  } catch {
    // 忽略存储不可用
  }
}
