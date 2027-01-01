import type { TextStyle, ViewStyle } from 'react-native'
import type { DisplayStatus, OverdueState } from './format'

/**
 * 移动端视觉语言：参考 linear.app 的深色、克制、低噪风格。
 * 所有颜色集中在这里，页面不写十六进制色值。
 */
export const colors = {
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
} as const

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

/** 卡片容器 */
export const cardStyle: ViewStyle = {
  backgroundColor: colors.panel,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: radius.md,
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
