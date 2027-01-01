import { useState } from 'react'
import * as Haptics from 'expo-haptics'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  datePart,
  formatDateTimeShort,
  formatMD,
  formatMDTime,
  relativeDue,
  timePart,
  todayStr,
} from '@/lib/date'
import {
  DISPLAY_STATUS_LABEL,
  QUADRANT_MAP,
  describeRecurrence,
  taskDisplayStatus,
  taskOverdueState,
} from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { RepeatIcon } from './icons'
import { Avatar, Chip, OverdueTag, StatusDot } from './ui'

interface TaskRowProps {
  task: TaskItem
  onToggle: (task: TaskItem) => void | Promise<void>
  onEdit: (task: TaskItem) => void
  onOpenGoal?: (goalId: string) => void
  hidePath?: boolean
  /** 显示「目标：xxx」「阶段：xxx」分组标签（四象限/看板使用） */
  showPathLabels?: boolean
  toggleDisabled?: boolean
  toggleDisabledReason?: string
}

export function TaskRow({
  task,
  onToggle,
  onEdit,
  onOpenGoal,
  hidePath = false,
  showPathLabels = false,
  toggleDisabled = false,
  toggleDisabledReason,
}: TaskRowProps) {
  const { user } = useApp()
  const styles = createStyles()
  const [busy, setBusy] = useState(false)

  const loopEnded = task.isRecurring && task.status === 'ended'
  const doing = task.status === 'doing'
  const done = task.completed || task.status === 'done' || task.status === 'ended'
  const taskStatus = taskDisplayStatus(task)
  const toggleLocked = done
  const displayDate = !task.isRecurring && task.dueDate ? task.dueDate : task.occurDate || task.dueDate
  const displayDay = datePart(displayDate)
  const dueTime = !task.isRecurring ? timePart(displayDate) : ''
  const isToday = displayDay === todayStr()
  const isFutureOccurrence =
    !done && task.isRecurring && Boolean(task.occurDate) && displayDay > todayStr()
  // 逾期只看时间维度；循环事项尚未到来的期次、以及没有设置时间的不参与逾期判断
  const overdueState = isFutureOccurrence ? null : taskOverdueState(task)
  const overdue = overdueState === 'severe'
  const overdueWarn = overdueState === 'overdue'
  const showRange =
    !done && !isFutureOccurrence && !task.isRecurring && Boolean(task.startDate) && task.startDate !== displayDay

  const dateText = done
    ? task.completedAt
      ? `完成于 ${formatDateTimeShort(task.completedAt)}`
      : '已完成'
    : isFutureOccurrence
      ? `排在 ${formatMD(displayDay)}`
      : task.isRecurring
        ? `下一期 ${isToday ? '今天' : relativeDue(displayDay)}`
        : isToday
          ? dueTime
            ? `今天 ${dueTime}`
            : '今天'
          : displayDate
            ? `${relativeDue(displayDay)}${!overdue && dueTime ? ` ${dueTime}` : ''}`
            : '没定时间'

  const disabled = toggleLocked || busy || toggleDisabled
  const toggleLabel = toggleLocked
    ? loopEnded
      ? '循环已结束'
      : '已完成'
    : doing
      ? '标记完成'
      : '开始做'
  const isMe = Boolean(user && task.assigneeId === user.id)

  const dateColor = overdue ? colors.danger : overdueWarn ? colors.warn : colors.textMuted

  const handleToggle = async () => {
    if (disabled) return
    if (process.env.EXPO_OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
    setBusy(true)
    try {
      await onToggle(task)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={[styles.row, overdue && styles.rowOverdue]}>
      <Pressable
        onPress={handleToggle}
        disabled={disabled}
        accessibilityLabel={toggleLabel}
        accessibilityHint={toggleDisabled ? toggleDisabledReason : undefined}
        style={({ pressed }) => [
          styles.check,
          done && styles.checkDone,
          doing && styles.checkDoing,
          (busy || pressed) && { opacity: 0.6 },
          disabled && !done && { borderWidth: 1.4, borderColor: colors.border },
        ]}
      >
        {done ? (
          <Text style={styles.checkMark}>✓</Text>
        ) : doing ? (
          <View style={styles.checkDot} />
        ) : null}
      </Pressable>

      <Pressable style={styles.main} onPress={() => onEdit(task)}>
        <View style={styles.titleLine}>
          <Text style={[styles.title, done && styles.titleDone]} numberOfLines={2}>
            {task.title}
          </Text>
          {task.isRecurring ? (
            <View style={[styles.recurChip, loopEnded && { opacity: 0.5 }]}>
              <RepeatIcon size={10} color={colors.textMuted} />
              <Text style={styles.recurText}>
                {loopEnded ? '已结束' : describeRecurrence(task.recurrence)}
              </Text>
            </View>
          ) : null}
          <Chip label={QUADRANT_MAP[taskDisplayQuadrant(task)].label} />
        </View>
        <View style={styles.metaLine}>
          <StatusDot status={taskStatus} label={DISPLAY_STATUS_LABEL[taskStatus]} />
          {!hidePath ? (
            task.goalId ? (
              showPathLabels ? (
                <>
                  <Text
                    style={styles.path}
                    onPress={onOpenGoal ? () => onOpenGoal(task.goalId) : undefined}
                    numberOfLines={1}
                  >
                    {task.goalTitle}
                  </Text>
                  {task.stageTitle ? (
                    <Text style={[styles.path, { color: colors.textMuted }]} numberOfLines={1}>
                      {task.stageTitle}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text
                  style={styles.path}
                  onPress={onOpenGoal ? () => onOpenGoal(task.goalId) : undefined}
                  numberOfLines={1}
                >
                  {task.goalTitle}
                  {task.stageTitle ? ` · ${task.stageTitle}` : ''}
                </Text>
              )
            ) : (
              <Text style={[styles.path, { color: colors.textFaint }]}>独立事项</Text>
            )
          ) : null}
          <Text style={[styles.due, { color: dateColor }]} numberOfLines={1}>
            {showRange ? `${formatMDTime(task.startDate)} 起 · ` : ''}
            {dateText}
          </Text>
          <OverdueTag state={overdueState} label={overdueStateLabel(overdueState)} />
        </View>
        {!done || task.completedByName ? (
          <View style={styles.footLine}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Avatar name={task.assigneeName || '未'} size={16} />
              <Text style={styles.assignee} numberOfLines={1}>
                {task.assigneeName || '还没定人'}
                {isMe ? '（你）' : ''}
              </Text>
            </View>
            {done && task.completedByName && task.completedBy !== task.assigneeId ? (
              <Text style={styles.byText} numberOfLines={1}>
                {task.completedByName} 帮忙完成的
              </Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </View>
  )
}

function overdueStateLabel(state: string | null): string {
  if (state === 'severe') return '过了'
  if (state === 'overdue') return '该开始了'
  return '正好'
}

function taskDisplayQuadrant(task: TaskItem): string {
  return task.quadrant || (task.important && task.urgent ? 'q1' : task.important ? 'q2' : task.urgent ? 'q3' : 'q4')
}

const createStyles = () => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowOverdue: { opacity: 1 },
  check: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.4,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkDone: { backgroundColor: colors.ok, borderColor: colors.ok },
  checkDoing: { borderColor: colors.doing },
  checkDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.doing },
  checkMark: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  main: { flex: 1, gap: 5 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { color: colors.text, fontSize: 15, fontWeight: '500', flexShrink: 1, lineHeight: 21 },
  titleDone: { textDecorationLine: 'line-through', color: colors.textMuted, fontWeight: '400' },
  recurChip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  recurText: { color: colors.textMuted, fontSize: 11 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  path: { color: colors.textMuted, fontSize: 12, flexShrink: 2 },
  due: { fontSize: 12 },
  footLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  assignee: { color: colors.textMuted, fontSize: 12 },
  byText: { color: colors.textFaint, fontSize: 11 },
})
