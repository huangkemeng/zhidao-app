import { Pressable, StyleSheet, Text, View } from 'react-native'
import { formatMD } from '@/lib/date'
import {
  DISPLAY_STATUS_LABEL,
  OVERDUE_STATE_LABEL,
  goalDisplayStatus,
  goalOverdueState,
} from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { Goal } from '@/lib/types'
import { OverdueTag, ProgressBar, StatusDot } from './ui'

export function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const status = goalDisplayStatus(goal)
  const overdueState = goalOverdueState(goal)
  const members = goal.members || []
  const showMembers = goal.shared && members.length > 1
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.cardTop}>
        <StatusDot status={status} label={DISPLAY_STATUS_LABEL[status]} />
        <OverdueTag
          state={overdueState}
          label={overdueState ? OVERDUE_STATE_LABEL[overdueState] : ''}
        />
        <View style={{ flex: 1 }} />
        {showMembers ? (
          <Text style={{ color: colors.textFaint, fontSize: 11 }}>{members.length} 人共享</Text>
        ) : null}
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>
        {goal.title}
      </Text>
      {goal.description ? (
        <Text style={styles.cardDesc} numberOfLines={2}>
          {goal.description}
        </Text>
      ) : null}
      <View style={styles.cardMeta}>
        <Text
          style={{ color: goal.dueDate ? colors.textMuted : colors.textFaint, fontSize: 11 }}
          numberOfLines={1}
        >
          {goal.dueDate
            ? `${overdueState === 'severe' ? '已严重逾期 · ' : ''}达成 ${formatMD(goal.dueDate)}`
            : '不设达成时间'}
        </Text>
        <Text style={styles.metaChip}>{goal.stages.length} 阶段</Text>
        <Text style={styles.metaChip}>{goal.taskCount} 事项</Text>
      </View>
      <ProgressBar done={goal.progress.done} total={goal.progress.total} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '700', lineHeight: 21 },
  cardDesc: { color: colors.textMuted, fontSize: 12.5, lineHeight: 17 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  metaChip: {
    color: colors.textMuted,
    fontSize: 11,
    backgroundColor: colors.bgInput,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
})
