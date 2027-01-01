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
          <Text style={styles.kicker}>使用方法</Text>
          <Text style={styles.title}>事项服务于目标，三步把想法落到今天</Text>
        </View>
        <Pressable onPress={dismiss} hitSlop={8} style={styles.close}>
          <CloseIcon size={15} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        <Step
          icon={<FlagIcon size={12} color="#9BA6F1" />}
          badge="目标"
          badgeColor="#9BA6F1"
          title="想长期达成的结果"
          text="写清楚最终想成为什么样，例如「能熟练使用英语交流」。"
        />
        <Step
          icon={<DiamondIcon size={12} color="#3FB8AE" />}
          badge="阶段"
          badgeColor="#7ED4CC"
          title="通往目标的关键一步"
          text="例如「考四级」「考六级」。"
        />
        <Step
          icon={<CheckSquareIcon size={12} color="#D9B26A" />}
          badge="事项"
          badgeColor="#D9B26A"
          title="某一天能完成的具体事"
          text="例如「学习从句」。与目标相关的事项请关联到目标或阶段，完成它才能推动目标前进；临时杂事可建为独立事项。"
        />
      </View>

      <View style={styles.actions}>
        <Btn
          title={goals.length ? '查看我的目标' : '创建第一个目标'}
          small
          onPress={() => router.push('/(tabs)/goals')}
        />
        <Btn title="知道了" variant="ghost" small onPress={dismiss} />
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
