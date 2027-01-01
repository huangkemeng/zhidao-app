import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Animated,
  DimensionValue,
  KeyboardAvoidingView,
  Modal as RNModal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { processEnv } from '@/lib/env'
import { colors, radius, cardStyle } from '@/lib/theme'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CloseIcon } from './icons'

export function Btn({
  title,
  onPress,
  variant = 'primary',
  busy = false,
  disabled = false,
  block = false,
  small = false,
  danger = false,
}: {
  title: string
  onPress: () => void
  variant?: 'primary' | 'ghost' | 'danger'
  busy?: boolean
  disabled?: boolean
  block?: boolean
  small?: boolean
  danger?: boolean
}) {
  const styles = createStyles()
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger : 'transparent'
  const fg = variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? '#FFFFFF' : colors.textSecondary
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        block && styles.btnBlock,
        variant === 'ghost' && styles.btnGhost,
        {
          backgroundColor: bg,
          opacity: disabled || busy ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text style={{ color: fg, fontSize: small ? 13 : 14, fontWeight: '600' }}>{title}</Text>
      )}
    </Pressable>
  )
}

export function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}) {
  const styles = createStyles()
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      {children}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  )
}

export function Input(props: React.ComponentProps<typeof TextInput>) {
  const styles = createStyles()
  const { style, ...rest } = props
  return (
    <TextInput
      placeholderTextColor={colors.textFaint}
      {...rest}
      style={[styles.input, props.multiline && styles.textarea, rest.value === undefined && null, style]}
    />
  )
}

export function SwitchRow({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  value: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const styles = createStyles()
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontSize: 14 }}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.bgInput, true: colors.accent }}
        thumbColor="#FFFFFF"
      />
    </View>
  )
}

/** 分段选择器（今日 scope、目标视图、循环频率） */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}) {
  const styles = createStyles()
  return (
    <View style={[styles.segmented, disabled && { opacity: 0.5 }]}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            disabled={disabled}
            style={[styles.segmentedBtn, active && styles.segmentedBtnActive]}
          >
            <Text style={{ color: active ? colors.text : colors.textMuted, fontSize: 13, fontWeight: active ? '600' : '400' }}>
              {opt.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const TONE_STYLES = [
  { backgroundColor: 'rgba(108, 121, 232, 0.2)', color: '#A5AEF4' },
  { backgroundColor: 'rgba(232, 131, 76, 0.18)', color: '#F0A97E' },
  { backgroundColor: 'rgba(63, 184, 174, 0.18)', color: '#7ED4CC' },
  { backgroundColor: 'rgba(224, 106, 155, 0.18)', color: '#EFA1C2' },
  { backgroundColor: 'rgba(91, 141, 239, 0.18)', color: '#9DBAF6' },
  { backgroundColor: 'rgba(155, 176, 90, 0.18)', color: '#C3D191' },
]

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  // 头像底色按昵称散列取模，与 web 端 avatarTone 行为一致
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997
  const tone = TONE_STYLES[hash % 6]
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.full,
        backgroundColor: tone.backgroundColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: tone.color, fontSize: size * 0.42, fontWeight: '600' }}>
        {name.slice(0, 1)}
      </Text>
    </View>
  )
}

/** 状态点 + 文案（待跟进/进行中/已完成） */
export function StatusDot({ status, label }: { status: string; label: string }) {
  const dotColor = status === 'done' ? colors.ok : status === 'doing' ? colors.doing : colors.textFaint
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor }} />
      <Text style={{ color: colors.textMuted, fontSize: 11 }}>{label}</Text>
    </View>
  )
}

/** 时间状态标签：正常（绿）/ 逾期（黄）/ 严重逾期（红），state 为空不展示 */
export function OverdueTag({ state, label }: { state: string | null; label: string }) {
  if (!state || state === 'normal') return null
  const c = state === 'severe' ? colors.danger : colors.warn
  return (
    <Text style={{ color: c, fontSize: 11, fontWeight: '500' }}>{label}</Text>
  )
}

export function LevelBadge({ kind }: { kind: 'goal' | 'stage' | 'task' }) {
  const meta = {
    goal: { label: '目标', color: colors.textSecondary },
    stage: { label: '阶段', color: colors.textSecondary },
    task: { label: '事项', color: colors.textSecondary },
  }[kind]
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 4,
        backgroundColor: colors.bgInput,
      }}
    >
      <Text style={{ color: meta.color, fontSize: 10, fontWeight: '500' }}>
        {meta.label}
      </Text>
    </View>
  )
}

export function Chip({ label, tone }: { label: string; tone?: 'accent' | 'warn' | 'danger' | 'ok' }) {
  const c = tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : tone === 'ok' ? colors.ok : colors.textMuted
  return (
    <View style={{ paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4, backgroundColor: colors.bgInput }}>
      <Text style={{ color: c, fontSize: 10.5, fontWeight: '500' }}>{label}</Text>
    </View>
  )
}

export function ProgressBar({ done, total, height = 3 }: { done: number; total: number; height?: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  const width = `${pct}%` as DimensionValue
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.bgInput, overflow: 'hidden' }}>
      <View style={{ width, height, backgroundColor: pct >= 100 ? colors.ok : colors.accent, borderRadius: height / 2 }} />
    </View>
  )
}

/**
 * 底部弹层：所有表单（事项/目标/阶段/成员/设置）共用。
 * 大屏（web/平板）居中展示，窄屏从底部滑入。
 */
export function Sheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxHeight = '88%',
}: {
  visible: boolean
  title: ReactNode
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  maxHeight?: DimensionValue
}) {
  const styles = createStyles()
  const insets = useSafeAreaInsets()
  const [anim] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(anim, { toValue: visible ? 1 : 0, duration: 180, useNativeDriver: true }).start()
  }, [visible, anim])
  if (!visible) return null
  return (
    <RNModal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={processEnv.os === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight,
              marginBottom: insets.bottom,
              opacity: anim,
              transform: [
                {
                  translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }),
                },
              ],
            },
          ]}
        >
          <View style={styles.sheetHead}>
            <View style={{ flex: 1, gap: 2 }}>
              {typeof title === 'string' || typeof title === 'number' ? (
                <Text style={styles.sheetTitle}>{title}</Text>
              ) : (
                title
              )}
              {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={8} style={styles.sheetClose}>
              <CloseIcon size={16} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
            <View style={{ padding: 16, gap: 14 }}>{children}</View>
          </ScrollView>
          {footer ? <View style={styles.sheetFoot}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </RNModal>
  )
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Sheet visible={visible} title={title} onClose={onCancel} maxHeight="70%">
      <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>{message}</Text>
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
        <Btn title={cancelLabel} variant="ghost" onPress={onCancel} disabled={busy} />
        <Btn
          title={busy ? '处理中…' : confirmLabel}
          variant={danger ? 'danger' : 'primary'}
          onPress={onConfirm}
          busy={busy}
        />
      </View>
    </Sheet>
  )
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <View style={[cardStyle(), { padding: 24, alignItems: 'center', gap: 8, borderStyle: 'dashed' }]}>
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{title}</Text>
      {description ? (
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
          {description}
        </Text>
      ) : null}
      {children ? <View style={{ marginTop: 6, gap: 8, alignItems: 'center' }}>{children}</View> : null}
    </View>
  )
}

export function Spinner({ label = '加载中…' }: { label?: string }) {
  const styles = createStyles()
  return (
    <View style={{ paddingVertical: 48, alignItems: 'center', gap: 10 }}>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.muted}>{label}</Text>
    </View>
  )
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[cardStyle(), { padding: 16, gap: 10, borderColor: colors.danger }]}>
      <Text style={{ color: colors.text, fontSize: 13.5 }}>{message}</Text>
      {onRetry ? (
        <Btn title="重新加载" variant="ghost" small onPress={onRetry} block={false} />
      ) : null}
    </View>
  )
}

const createStyles = () => StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignSelf: 'flex-start',
  },
  btnSmall: { paddingHorizontal: 10, paddingVertical: 6 },
  btnGhost: { borderWidth: 0, paddingHorizontal: 10 },
  btnBlock: { alignSelf: 'stretch' },
  fieldLabel: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600' },
  fieldError: { color: colors.danger, fontSize: 12 },
  fieldHint: { color: colors.textFaint, fontSize: 11.5, lineHeight: 16 },
  input: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
  },
  textarea: { minHeight: 72, textAlignVertical: 'top' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.bgInput,
    borderRadius: radius.sm,
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentedBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  segmentedBtnActive: { backgroundColor: colors.bgInput, borderWidth: 1, borderColor: colors.borderStrong },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: 2,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    paddingBottom: 8,
    gap: 10,
  },
  sheetTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sheetSubtitle: { color: colors.textMuted, fontSize: 12.5, lineHeight: 17 },
  sheetClose: { padding: 4, marginTop: 1 },
  sheetFoot: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  muted: { color: colors.textMuted, fontSize: 12.5 },
})
