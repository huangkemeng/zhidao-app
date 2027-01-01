import type { TextStyle, ViewStyle } from 'react-native'
import type { DisplayStatus, OverdueState } from './format'

/**
 * 知到设计语言 ·「纸与墨」
 * 纸：温润的暖白，像一本摊开的笔记；墨：入夜的深灰，安静托住内容。
 * 所有颜色集中在这里，页面不写十六进制色值。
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
  avatarTones: string[]
}

const lightPalette: Palette = {
  bg: '#FAF9F7',
  bgElevated: '#FFFFFF',
  bgInput: '#F2F1EE',
  panel: '#FFFFFF',
  border: '#E9E7E2',
  borderStrong: '#D8D5CE',
  text: '#26241F',
  textSecondary: '#57544C',
  textMuted: '#8A867C',
  textFaint: '#B5B1A6',
  accent: '#2E7D66',
  accentSoft: 'rgba(46, 125, 102, 0.09)',
  danger: '#BC5A50',
  dangerSoft: 'rgba(188, 90, 80, 0.09)',
  warn: '#B58A3C',
  warnSoft: 'rgba(199, 154, 74, 0.12)',
  ok: '#2E7D66',
  okSoft: 'rgba(46, 125, 102, 0.10)',
  doing: '#2E7D66',
  overlay: 'rgba(38, 36, 31, 0.35)',
  avatarTones: ['#7A6C5D', '#6B7F5E', '#5E7F8A', '#8A6E7C', '#8A7D5E', '#5E6E8A'],
}

const darkPalette: Palette = {
  bg: '#131211',
  bgElevated: '#1B1A18',
  bgInput: '#232220',
  panel: '#1B1A18',
  border: '#2E2C28',
  borderStrong: '#3E3B36',
  text: '#EAE7E1',
  textSecondary: '#B8B4AB',
  textMuted: '#847F75',
  textFaint: '#5C584F',
  accent: '#5FA38B',
  accentSoft: 'rgba(95, 163, 139, 0.12)',
  danger: '#D07B72',
  dangerSoft: 'rgba(208, 123, 114, 0.12)',
  warn: '#CBA35C',
  warnSoft: 'rgba(203, 163, 92, 0.12)',
  ok: '#5FA38B',
  okSoft: 'rgba(95, 163, 139, 0.13)',
  doing: '#5FA38B',
  overlay: 'rgba(10, 10, 9, 0.6)',
  avatarTones: ['#8A7A69', '#7E8F6F', '#6F8B96', '#967E8B', '#8F8569', '#787F96'],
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
