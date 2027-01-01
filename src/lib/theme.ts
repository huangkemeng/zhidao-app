import type { TextStyle, ViewStyle } from 'react-native'
import type { DisplayStatus, OverdueState } from './format'

/**
 * 知到设计语言 ·「墨与纸」（与 web 端同一套色板）
 * 纸：温润的暖白，像一本摊开的笔记；墨：入夜的深灰，安静托住内容。
 * 松烟绿是唯一品牌强调色；所有颜色集中在这里，页面不写十六进制色值。
 */
export type ThemeMode = 'light' | 'dark'

export interface Palette {
  bg: string
  bgElevated: string
  bgInput: string
  panel: string
  border: string
  borderStrong: string
  text: string
  textSecondary: string
  textMuted: string
  textFaint: string
  accent: string
  accentSoft: string
  danger: string
  dangerSoft: string
  warn: string
  warnSoft: string
  ok: string
  okSoft: string
  doing: string
  overlay: string
  avatarInk: string
  avatarTones: string[]
}

const lightPalette: Palette = {
  bg: '#FAF9F5',
  bgElevated: '#FFFFFF',
  bgInput: '#F1EFE8',
  panel: '#FFFFFF',
  border: '#E8E4DA',
  borderStrong: '#D5D0C4',
  text: '#211E1A',
  textSecondary: '#57524A',
  textMuted: '#8B857B',
  textFaint: '#B3ADA3',
  accent: '#3E6B57',
  accentSoft: 'rgba(62, 107, 87, 0.10)',
  danger: '#A94A2E',
  dangerSoft: 'rgba(169, 74, 46, 0.10)',
  warn: '#A3762C',
  warnSoft: 'rgba(163, 118, 44, 0.12)',
  ok: '#4E7D5F',
  okSoft: 'rgba(78, 125, 95, 0.10)',
  doing: '#A3762C',
  overlay: 'rgba(33, 30, 26, 0.32)',
  avatarInk: '#211E1A',
  avatarTones: ['#ECDCCB', '#E9E3C4', '#D9E5D4', '#DEDEEA', '#EED9E0', '#D6E1E7'],
}

const darkPalette: Palette = {
  bg: '#141210',
  bgElevated: '#1D1A16',
  bgInput: '#161411',
  panel: '#1D1A16',
  border: '#2B2822',
  borderStrong: '#3A362E',
  text: '#F1EDE5',
  textSecondary: '#A49E94',
  textMuted: '#7A756C',
  textFaint: '#5D584F',
  accent: '#8FB3A0',
  accentSoft: 'rgba(143, 179, 160, 0.14)',
  danger: '#D08579',
  dangerSoft: 'rgba(208, 133, 121, 0.14)',
  warn: '#C6A472',
  warnSoft: 'rgba(198, 164, 114, 0.14)',
  ok: '#6FAE86',
  okSoft: 'rgba(111, 174, 134, 0.14)',
  doing: '#C6A472',
  overlay: 'rgba(8, 7, 5, 0.6)',
  avatarInk: '#100F0E',
  avatarTones: ['#A7A196', '#9AAB9C', '#BDAA8B', '#B39FA9', '#9DABB4', '#A8AE93'],
}

const palettes: Record<ThemeMode, Palette> = {
  light: lightPalette,
  dark: darkPalette,
}

let currentMode: ThemeMode = 'light'

/** 动态调色板：读取时按当前主题解析（默认浅色） */
export const colors: Palette = new Proxy({} as Palette, {
  get: (_, key: string) => Reflect.get(palettes[currentMode], key),
})

export function getThemeMode(): ThemeMode {
  return currentMode
}

/** 应用内存中的主题（ThemeContext 会持久化并触发重渲染） */
export function applyThemeMode(mode: ThemeMode) {
  currentMode = mode
}

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  full: 999,
} as const

export const spacing = (n: number) => n * 4

/**
 * 字阶：正文是说话的语气，标题是呼吸的节奏。
 * 只用系统衬线与系统字体，不引外部字体。
 */
export const font = {
  serif: undefined as unknown as string,
  mono: 'monospace',
}

export const type = {
  /** 页面大标题：像书封上的一句话 */
  display: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '300',
    color: colors.text,
    letterSpacing: -0.4,
  } as TextStyle,
  /** 区块标题 */
  heading: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
    color: colors.text,
    letterSpacing: -0.2,
  } as TextStyle,
  /** 正文 */
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  } as TextStyle,
  /** 次要说明 */
  secondary: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textSecondary,
  } as TextStyle,
  /** 辅助说明 */
  muted: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
  } as TextStyle,
}

/** 卡片容器：不是卡片，是一页纸 */
export function cardStyle(): ViewStyle {
  return {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  }
}

export function statusColor(status: DisplayStatus): string {
  if (status === 'done') return colors.ok
  if (status === 'doing') return colors.doing
  return colors.textFaint
}

export function overdueColor(state: OverdueState): string {
  if (state === 'severe') return colors.danger
  if (state === 'overdue') return colors.warn
  return colors.ok
}
