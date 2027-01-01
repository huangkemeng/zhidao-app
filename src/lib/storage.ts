import * as SecureStore from 'expo-secure-store'
import { setBaseUrlOverride } from './config'

const TOKEN_KEY = 'zhidao_token'
const SERVER_KEY = 'zhidao_server_url'
const NOTIF_KEY = 'zhidao_notif_settings'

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
