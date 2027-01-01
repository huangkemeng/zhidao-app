import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn } from './ui'
import { CheckSquareIcon, CloseIcon, DiamondIcon, FlagIcon } from './icons'

/** 使用引导：三步把想法落到今天；按用户记忆关闭状态（SecureStore 持久化） */
export function GuideCard() {
  const styles = createStyles()
  const { user, goals } = useApp()
  const storageKey = `zhidao_guide_dismissed_${user?.id || 'guest'}`
  const [dismissed, setDismissed] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    SecureStore.getItemAsync(storageKey)
      .then((v) => {
        if (!cancelled) setDismissed(v === '1')
      })
      .catch(() => {
        if (!cancelled) setDismissed(false)
      })
    return () => {
      cancelled = true
    }
  }, [storageKey])

  if (dismissed !== false) return null

  const dismiss = () => {
    setDismissed(true)
    SecureStore.setItemAsync(storageKey, '1').catch(() => {})
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>从哪开始</Text>
          <Text style={styles.title}>想清楚一件事，再动手做它</Text>
        </View>
        <Pressable onPress={dismiss} hitSlop={8} style={styles.close}>
          <CloseIcon size={15} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        <Step
          icon={<FlagIcon size={12} color={colors.accent} />}
          badge="目标"
          badgeColor={colors.accent}
          title="想成为什么样"
          text="比如：能熟练使用英语交流。"
        />
        <Step
          icon={<DiamondIcon size={12} color={colors.warn} />}
          badge="阶段"
          badgeColor={colors.warn}
          title="路上先迈过哪几道坎"
          text="比如：考四级、考六级。"
        />
        <Step
          icon={<CheckSquareIcon size={12} color={colors.textSecondary} />}
          badge="事项"
          badgeColor={colors.textSecondary}
          title="今天能做完的那件事"
          text="比如：学习从句。跟目标有关的事挂到目标或阶段下，杂事就让它独立待着。"
        />
      </View>

      <View style={styles.actions}>
        <Btn
          title={goals.length ? '去看看我的目标' : '写下第一个目标'}
          small
          onPress={() => router.push('/(tabs)/goals')}
        />
        <Btn title="先自己逛逛" variant="ghost" small onPress={dismiss} />
      </View>
    </View>
  )
}

function Step({
  icon,
  badge,
  badgeColor,
  title,
  text,
}: {
  icon: React.ReactNode
  badge: string
  badgeColor: string
  title: string
  text: string
}) {
  const styles = createStyles()
  return (
    <View style={{ gap: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderRadius: 4,
            backgroundColor: `${badgeColor}24`,
          }}
        >
          {icon}
          <Text style={{ color: badgeColor, fontSize: 10.5, fontWeight: '600' }}>{badge}</Text>
        </View>
        <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{title}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  )
}

const createStyles = () => StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    gap: 12,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  kicker: { color: colors.accent, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  close: { padding: 2 },
  stepText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  actions: { flexDirection: 'row', gap: 8 },
})
