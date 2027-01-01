import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import type { ColorValue, StyleProp } from 'react-native'
import type { ViewStyle } from 'react-native'
import { colors, getThemeMode } from '@/lib/theme'

type IconProps = {
  size?: number
  color?: ColorValue
  strokeWidth?: number
  style?: StyleProp<ViewStyle>
}

function Base({
  size = 18,
  color,
  strokeWidth = 1.7,
  children,
  style,
}: IconProps & { children: React.ReactNode }) {
  // PlatformColor 等对象色直接透传；空值回退到主文字色
  const stroke: ColorValue = color ?? colors.text
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <G stroke={stroke as string} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </G>
    </Svg>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M4.5 12.5 10 18 19.5 7" />
    </Base>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M12 5v14M5 12h14" />
    </Base>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M6 6l12 12M18 6L6 18" />
    </Base>
  )
}

export function EditIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M12 20h9" />
      <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Base>
  )
}

export function TrashIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
    </Base>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </Base>
  )
}

export function CalendarIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Rect x="3" y="5" width="18" height="16" rx="2" />
      <Path d="M8 3v4M16 3v4M3 10h18" />
    </Base>
  )
}

export function FlagIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M5 21V4M5 4c4-2.5 7 2 12 0v9c-5 2-8-2.5-12 0" />
    </Base>
  )
}

export function DiamondIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M12 3l8 9-8 9-8-9Z" />
    </Base>
  )
}

export function CheckSquareIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <Path d="M8.5 12.5l2.5 2.5 5-5.5" />
    </Base>
  )
}

export function RepeatIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M17 2l4 4-4 4" />
      <Path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <Path d="M7 22l-4-4 4-4" />
      <Path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </Base>
  )
}

export function TeamIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" />
      <Path d="M16 5.6a3.5 3.5 0 0 1 0 4.8M18.5 15.4c1.6.7 2.6 2.2 3 4.6" />
    </Base>
  )
}

export function MeIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4.5 21c1-4 4-6 7.5-6s6.5 2 7.5 4" />
    </Base>
  )
}

export function TodayIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </Base>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M14.5 5.5 8 12l6.5 6.5" />
    </Base>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M9.5 5.5 16 12l-6.5 6.5" />
    </Base>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M5.5 9.5 12 16l6.5-6.5" />
    </Base>
  )
}

export function LogoutIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <Path d="M16 17l5-5-5-5M21 12H9" />
    </Base>
  )
}

export function BellIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 3h18c0 3-3 4-3 4" />
      <Path d="M10.3 21a2 2 0 0 0 3.4 0" />
    </Base>
  )
}

export function ServerIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Rect x="3" y="4" width="18" height="7" rx="2" />
      <Rect x="3" y="13" width="18" height="7" rx="2" />
      <Path d="M7 7.5h.01M7 16.5h.01" />
    </Base>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Circle cx="11" cy="11" r="7" />
      <Path d="M20 20l-3.5-3.5" />
    </Base>
  )
}

export function InboxIcon(props: IconProps) {
  return (
    <Base {...props}>
      <Path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <Path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 18.7 4H5.3a2 2 0 0 0-1.8 1.1Z" />
    </Base>
  )
}

/** 墨色方印 + 松绿原点 + 上扬路径：知所向，从容到（与 web 端一致，深色下反色） */
export function LogoMark({ size = 32 }: { size?: number }) {
  const isDark = getThemeMode() === 'dark'
  const tile = isDark ? '#F1EDE5' : '#211E1A'
  const pine = isDark ? '#3E6B57' : '#8FB3A0'
  const glyph = isDark ? '#211E1A' : '#F5F2EA'
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect x="1.5" y="1.5" width="37" height="37" rx="10.5" fill={tile} />
      <Circle cx="13" cy="12.5" r="3.2" fill={pine} />
      <Path
        d="M10.5 28.5c8 0 13.5-4 17-11.5"
        stroke={glyph}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx="28" cy="15" r="2.6" fill={glyph} />
    </Svg>
  )
}
