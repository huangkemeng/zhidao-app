import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'

export function ToastHost() {
  const styles = createStyles()
  const insets = useSafeAreaInsets()
  const { toasts } = useApp()
  if (toasts.length === 0) return null
  return (
    <View pointerEvents="none" style={[styles.stack, { top: insets.top + 12 }]}>
      {toasts.map((t) => {
        const c = t.kind === 'error' ? colors.danger : t.kind === 'info' ? colors.accent : colors.ok
        return (
          <View key={t.id} style={[styles.toast, { borderColor: c }]}>
            <Text style={styles.text}>{t.message}</Text>
          </View>
        )
      })}
    </View>
  )
}

const createStyles = () => StyleSheet.create({
  stack: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 8,
    zIndex: 999,
  },
  toast: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: 340,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { color: colors.text, fontSize: 13, lineHeight: 18 },
})
