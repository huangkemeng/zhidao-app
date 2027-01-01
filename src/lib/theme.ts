import type { TextStyle, ViewStyle } from 'react-native'
import type { DisplayStatus, OverdueState } from './format'

/**
 * 主题系统：默认浅色，支持深色切换（与桌面端一致）。
 * colors 是一个动态代理：属性访问时才解析当前主题的值，
 * 配合 ThemeProvider 的重渲染，切换主题后所有内联样式立即生效。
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
  bg: '#F7F7F8',
  bgElevated: '#FFFFFF',
  bgInput: '#F0F0F2',
  panel: '#FFFFFF',
  border: '#E4E4E8',
  borderStrong: '#D2D2D8',
  text: '#1B1B1F',
  textSecondary: '#4A4A52',
  textMuted: '#7A7A84',
  textFaint: '#A6A6AE',
  accent: '#5E6AD2',
  accentSoft: 'rgba(94, 106, 210, 0.12)',
  danger: '#D93A3F',
  dangerSoft: 'rgba(217, 58, 63, 0.10)',
  warn: '#C77D0A',
  warnSoft: 'rgba(245, 165, 36, 0.14)',
  ok: '#3E9B4F',
  okSoft: 'rgba(70, 167, 88, 0.12)',
  doing: '#5E6AD2',
  overlay: 'rgba(0, 0, 0, 0.4)',
  avatarTones: ['#6C79E8', '#E8834C', '#3FB8AE', '#E06A9B', '#5B8DEF', '#9BB05A'],
}

const darkPalette: Palette = {
  bg: '#0E0E11',
  bgElevated: '#151519',
  bgInput: '#1B1B21',
  panel: '#16161A',
  border: '#26262C',
  borderStrong: '#33333B',
  text: '#F7F8F8',
  textSecondary: '#B4B8BF',
  textMuted: '#7E838C',
  textFaint: '#5A5F66',
  accent: '#5E6AD2',
  accentSoft: 'rgba(94, 106, 210, 0.16)',
  danger: '#E5484D',
  dangerSoft: 'rgba(229, 72, 77, 0.14)',
  warn: '#F5A524',
  warnSoft: 'rgba(245, 165, 36, 0.14)',
  ok: '#46A758',
  okSoft: 'rgba(70, 167, 88, 0.16)',
  doing: '#5E6AD2',
  overlay: 'rgba(0, 0, 0, 0.55)',
  avatarTones: ['#6C79E8', '#E8834C', '#3FB8AE', '#E06A9B', '#5B8DEF', '#9BB05A'],
}

const palettes: Record<ThemeMode, Palette> = {
  light: lightPalette,
  dark: darkPalette,
}

let currentMode: ThemeMode = 'light'

/** 动态调色板：读取时按当前主题解析（默认浅色，与桌面端一致） */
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
  sm: 6,
  md: 10,
  lg: 14,
  full: 999,
} as const

export const spacing = (n: number) => n * 4

export const textStyles = {
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.4,
  } as TextStyle,
  heading: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.text,
  } as TextStyle,
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  } as TextStyle,
  secondary: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  } as TextStyle,
  muted: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  } as TextStyle,
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textMuted,
    letterSpacing: 0.2,
  } as TextStyle,
}

/** 卡片容器（颜色动态读取，需在渲染期使用） */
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
