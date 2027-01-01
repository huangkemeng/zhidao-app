import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError } from '@/lib/api'
import {
  formatFull,
  formatMD,
  localDateOfISO,
  monthMatrix,
  monthRange,
  monthTitle,
  todayStr,
  toDateStr,
} from '@/lib/date'
import {
  goalAccent,
  groupCalendarDay,
  sortTasks,
  taskOverdueState,
} from '@/lib/format'
import { DISPLAY_STATUS_LABEL, OVERDUE_STATE_LABEL } from '@/lib/format'
import { goalDisplayStatus, goalOverdueState } from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { TaskForm, OptionSheet } from '@/components/task-form'
import { GoalForm } from '@/components/goal-forms'
import { TaskRow } from '@/components/task-row'
import { Btn, EmptyState, ErrorBlock, OverdueTag, StatusDot } from '@/components/ui'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'

const WEEK_HEAD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

function sameMonth(y: number, m: number, d: string): boolean {
  const [yy, mm] = d.split('-').map(Number)
  return yy === y && (mm || 1) - 1 === m
}

export default function CalendarPage() {
  const styles = createStyles()
  const insets = useSafeAreaInsets()
  const { user, goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [monthIndex, setMonthIndex] = useState(now.getMonth())
  const [selectedDate, setSelectedDate] = useState(todayStr())
  const [items, setItems] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedKey, setLoadedKey] = useState('')
  const [goalFilter, setGoalFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [filterSheet, setFilterSheet] = useState<'goal' | 'assignee' | null>(null)
  const [taskModal, setTaskModal] = useState<
    { mode: 'create'; date: string } | { mode: 'edit'; task: TaskItem } | null
  >(null)
  const [goalModalOpen, setGoalModalOpen] = useState(false)

  const today = todayStr()
  const cells = useMemo(() => monthMatrix(year, monthIndex), [year, monthIndex])
  const range = useMemo(() => monthRange(year, monthIndex), [year, monthIndex])
  const rangeKey = `${range.start}_${range.end}`

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .calendar(range.start, range.end)
      .then((res) => {
        if (cancelled) return
        setItems(res.items || [])
        setLoadedKey(rangeKey)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) return
        setError(err instanceof Error ? err.message : '加载失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [range.start, range.end, rangeKey, dataVersion])

  // 负责人候选：目标成员 + 当月事项的负责人 + 当前用户
  useEffect(() => {
    if (goalFilter !== 'all' && goalFilter !== '__standalone__' && !goals.some((g) => g.id === goalFilter))
      setGoalFilter('all')
  }, [goals, goalFilter])

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>()
    goals.forEach((g) => (g.members || []).forEach((m) => map.set(m.id, m.nickname)))
    items.forEach((it) => {
      if (it.assigneeId) map.set(it.assigneeId, it.assigneeName || '未命名')
    })
    if (user) map.set(user.id, user.nickname)
    return [...map.entries()].map(([id, nickname]) => ({ id, nickname }))
  }, [goals, items, user])

  const filtered = useMemo(
    () =>
      items.filter(
        (it) =>
          (goalFilter === 'all' || it.goalId === goalFilter) &&
          (goalFilter !== '__standalone__' || !it.goalId) &&
          (assigneeFilter === 'all' || it.assigneeId === assigneeFilter),
      ),
    [items, goalFilter, assigneeFilter],
  )

  const byDate = useMemo(() => {
    const map: Record<string, TaskItem[]> = {}
    filtered.forEach((it) => {
      const d = it.occurDate || it.dueDate
      if (!d) return
      if (!map[d]) map[d] = []
      map[d].push(it)
    })
    Object.keys(map).forEach((d) => {
      map[d] = sortTasks(map[d])
    })
    return map
  }, [filtered])

  const showData = !loading && loadedKey === rangeKey
  const selectedItems = byDate[selectedDate] || []
  const dayGroups = groupCalendarDay(goals, selectedItems)

  const firstSelectedFor = (y: number, m: number) => {
    const t = todayStr()
    return sameMonth(y, m, t) ? t : toDateStr(new Date(y, m, 1))
  }

  const goMonth = (delta: number) => {
    const d = new Date(year, monthIndex + delta, 1)
    setYear(d.getFullYear())
    setMonthIndex(d.getMonth())
    setSelectedDate(firstSelectedFor(d.getFullYear(), d.getMonth()))
  }

  const goToday = () => {
    const d = new Date()
    setYear(d.getFullYear())
    setMonthIndex(d.getMonth())
    setSelectedDate(todayStr())
  }

  const toggleTask = async (task: TaskItem) => {
    if (task.status === 'done' || task.status === 'ended') return
    try {
      if (task.status === 'doing') {
        const res = await api.completeTask(task.id)
        if (task.isRecurring) {
          if (res.task.status === 'ended') toast('已完成，该循环已结束')
          else toast('已完成本期，下一期会自动推进')
        } else {
          toast('已完成')
        }
      } else {
        await api.startTask(task.id)
        toast('已标记为进行中')
      }
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title}>日子</Text>
            <Text style={styles.subtitle}>循环的事会提前排好，点开一天看看</Text>
          </View>
        </View>

        <View style={styles.toolbar}>
          <Pressable onPress={() => goMonth(-1)} hitSlop={6} style={styles.navBtn}>
            <ChevronLeftIcon size={17} color={colors.textSecondary} />
          </Pressable>
          <Text style={styles.monthTitle}>{monthTitle(year, monthIndex)}</Text>
          <Pressable onPress={() => goMonth(1)} hitSlop={6} style={styles.navBtn}>
            <ChevronRightIcon size={17} color={colors.textSecondary} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Btn title="写个目标" variant="ghost" small onPress={() => setGoalModalOpen(true)} />
          <Btn title="回到今天" variant="ghost" small onPress={goToday} />
          <Btn title="记一件事" small onPress={() => setTaskModal({ mode: 'create', date: selectedDate })} />
        </View>

        <View style={styles.filterRow}>
          <Pressable style={styles.filterChip} onPress={() => setFilterSheet('goal')}>
            <Text style={styles.filterText} numberOfLines={1}>
              {goalFilter === 'all' ? '所有目标' : goalFilter === '__standalone__' ? '独立的事' : goals.find((g) => g.id === goalFilter)?.title || '所有目标'}
            </Text>
            <Text style={styles.filterArrow}>▾</Text>
          </Pressable>
          <Pressable style={styles.filterChip} onPress={() => setFilterSheet('assignee')}>
            <Text style={styles.filterText} numberOfLines={1}>
              {assigneeFilter === 'all' ? '所有人' : assigneeOptions.find((a) => a.id === assigneeFilter)?.nickname || '所有人'}
            </Text>
            <Text style={styles.filterArrow}>▾</Text>
          </Pressable>
        </View>

        <View style={styles.legendRow}>
          <LegendDot color={colors.accent} label="待完成" />
          <LegendDot color={colors.danger} label="逾期" />
          <LegendDot color={colors.textFaint} label="已完成" />
          <Text style={styles.legendNote}>色条对应所属目标，灰色为独立事项</Text>
        </View>

        {error ? (
          <View style={{ padding: 16 }}>
            <ErrorBlock message={error} onRetry={() => void refreshAll()} />
          </View>
        ) : null}

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.weekHead}>
            {WEEK_HEAD.map((w) => (
              <Text key={w} style={styles.weekHeadText}>
                {w}
              </Text>
            ))}
          </View>
          <View style={styles.grid}>
            {cells.map((cell) => {
              const dayItems = showData ? byDate[cell.date] || [] : []
              const visible = dayItems.slice(0, 2)
              const more = dayItems.length - visible.length
              const hasOverdue = dayItems.some((it) => {
                const state = taskOverdueState(it)
                return state === 'overdue' || state === 'severe'
              })
              const isToday = cell.date === today
              const isSelected = cell.date === selectedDate
              return (
                <Pressable
                  key={cell.date}
                  onPress={() => setSelectedDate(cell.date)}
                  style={[
                    styles.cell,
                    !cell.inMonth && { opacity: 0.35 },
                    isSelected && styles.cellSelected,
                  ]}
                >
                  <View style={styles.cellHead}>
                    <Text
                      style={[
                        styles.cellDay,
                        isToday && { color: colors.accent, fontWeight: '700' },
                        isSelected && { color: colors.text },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {isToday ? (
                      <View style={styles.todayTag}>
                        <Text style={{ color: '#FFFFFF', fontSize: 8, fontWeight: '700' }}>今天</Text>
                      </View>
                    ) : null}
                    {hasOverdue ? <View style={styles.alertDot} /> : null}
                  </View>
                  {visible.map((it) => {
                    const done = it.completed || it.status === 'done' || it.status === 'ended'
                    const future = Boolean(it.occurDate) && it.occurDate > today && !done
                    const state = future ? null : taskOverdueState(it)
                    const overdueCell = state === 'severe'
                    const warnCell = state === 'overdue'
                    return (
                      <View
                        key={it.key || `${it.id}-${it.occurDate}`}
                        style={[
                          styles.chip,
                          done && { opacity: 0.45 },
                          future && { opacity: 0.55 },
                          overdueCell && { backgroundColor: colors.dangerSoft },
                          warnCell && { backgroundColor: colors.warnSoft },
                          { borderLeftColor: it.goalId ? goalAccent(it.goalId) : colors.textFaint },
                        ]}
                      >
                        <Text style={styles.chipText} numberOfLines={1}>
                          {it.isRecurring ? '↻ ' : ''}
                          {it.title}
                        </Text>
                      </View>
                    )
                  })}
                  {more > 0 ? (
                    <Text style={styles.moreText}>+{more} 件</Text>
                  ) : null}
                </Pressable>
              )
            })}
          </View>

          <View style={styles.dayPanel}>
            <View style={styles.dayHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>
                  {selectedDate === today ? '今天' : formatFull(selectedDate).split(' ')[1]} ·{' '}
                  {selectedDate < today ? '已过去' : selectedDate > today ? '未来' : '当天'}
                </Text>
                <Text style={styles.dayTitle}>{formatMD(selectedDate)}</Text>
                <Text style={styles.daySub}>
                  {formatFull(selectedDate)} · {selectedItems.length} 个事项
                </Text>
              </View>
              <Btn
                title="＋ 在这天新建"
                small
                onPress={() => setTaskModal({ mode: 'create', date: selectedDate })}
              />
            </View>

            {selectedItems.length > 0 ? (
              <View style={{ gap: 12 }}>
                {dayGroups.goals.map((group) => {
                  const goal = goals.find((g) => g.id === group.id)
                  const goalStatus = goal ? goalDisplayStatus(goal) : 'pending'
                  const goalOverdue = goal ? goalOverdueState(goal) : 'normal'
                  const total =
                    group.directTasks.length +
                    group.stages.reduce((sum, sg) => sum + sg.tasks.length, 0)
                  return (
                    <View
                      key={group.id}
                      style={[styles.group, { borderLeftColor: goalAccent(group.id) }]}
                    >
                      <Pressable
                        style={styles.groupHead}
                        onPress={() => router.push(`/goal/${group.id}`)}
                      >
                        <Text style={styles.groupTitle} numberOfLines={1}>
                          {group.title}
                        </Text>
                        <StatusDot status={goalStatus} label={DISPLAY_STATUS_LABEL[goalStatus]} />
                        <OverdueTag
                          state={goalOverdue}
                          label={goalOverdue ? OVERDUE_STATE_LABEL[goalOverdue] : ''}
                        />
                        <Text style={styles.groupCount}>{total}</Text>
                      </Pressable>

                      {group.stages.map((sg) => (
                        <View key={sg.id} style={{ gap: 6 }}>
                          <View style={styles.stageHead}>
                            <Text style={styles.stageTitle} numberOfLines={1}>
                              {sg.title}
                            </Text>
                            <Text style={styles.stageCount}>{sg.tasks.length}</Text>
                          </View>
                          {sg.tasks.map((it) => (
                            <DayTaskRow
                              key={it.key || `${it.id}-${it.occurDate}`}
                              task={it}
                              today={today}
                              onToggle={toggleTask}
                              onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                            />
                          ))}
                        </View>
                      ))}

                      {group.directTasks.length > 0 ? (
                        <View style={{ gap: 6 }}>
                          <Text style={styles.directLabel}>直接关联目标 · {group.directTasks.length}</Text>
                          {group.directTasks.map((it) => (
                            <DayTaskRow
                              key={it.key || `${it.id}-${it.occurDate}`}
                              task={it}
                              today={today}
                              onToggle={toggleTask}
                              onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                            />
                          ))}
                        </View>
                      ) : null}
                    </View>
                  )
                })}

                {dayGroups.standalone.length > 0 ? (
                  <View style={[styles.group, { borderLeftColor: colors.textFaint }]}>
                    <Text style={styles.directLabel}>独立事项 · {dayGroups.standalone.length}</Text>
                    {dayGroups.standalone.map((it) => (
                      <DayTaskRow
                        key={it.key || `${it.id}-${it.occurDate}`}
                        task={it}
                        today={today}
                        onToggle={toggleTask}
                        onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            ) : (
              <EmptyState
                title={loading ? '正在看这一天…' : '这天是空的'}
                description={loading ? undefined : '没有安排。歇一天也挺好，或者随手记一件。'}
              />
            )}

            <View style={styles.dayFoot}>
              {selectedDate !== today ? (
                <Btn title="回到今天" variant="ghost" small onPress={goToday} />
              ) : (
                <Text style={styles.dayTip}>没做完的事会一直在这儿等你，不用急。</Text>
              )}
            </View>
          </View>
        </ScrollView>
      </View>

      {taskModal ? (
        <TaskForm
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals}
          defaultDate={taskModal.mode === 'create' ? taskModal.date : undefined}
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}

      {goalModalOpen ? (
        <GoalForm
          mode="create"
          onClose={() => setGoalModalOpen(false)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {filterSheet ? (
        <OptionSheet
          visible
          title={filterSheet === 'goal' ? '看哪个目标' : '看谁的事'}
          options={
            filterSheet === 'goal'
              ? [
                  { value: 'all', label: '全部目标' },
                  { value: '__standalone__', label: '独立事项（未关联目标）' },
                  ...goals.map((g) => ({ value: g.id, label: g.title })),
                ]
              : [
                  { value: 'all', label: '全部负责人' },
                  ...assigneeOptions.map((a) => ({
                    value: a.id,
                    label: `${a.nickname}${user && a.id === user.id ? '（我）' : ''}`,
                  })),
                ]
          }
          value={filterSheet === 'goal' ? goalFilter : assigneeFilter}
          onSelect={(v) => {
            if (filterSheet === 'goal') setGoalFilter(v)
            else setAssigneeFilter(v)
            setFilterSheet(null)
          }}
          onClose={() => setFilterSheet(null)}
        />
      ) : null}
    </>
  )
}

/** 图例小圆点 */
function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ color: colors.textMuted, fontSize: 10.5 }}>{label}</Text>
    </View>
  )
}

/** 当天列表里的一行事项：未来周期与过往循环期不能在这一天继续操作 */
function DayTaskRow({
  task,
  today,
  onToggle,
  onEdit,
}: {
  task: TaskItem
  today: string
  onToggle: (task: TaskItem) => void | Promise<void>
  onEdit: (task: TaskItem) => void
}) {
  const done = task.completed || task.status === 'done' || task.status === 'ended'
  const future = Boolean(task.occurDate) && task.occurDate > today && !done
  const recurringDoneNotToday =
    task.isRecurring && done && localDateOfISO(task.completedAt) !== today
  const disable = future || recurringDoneNotToday
  const reason = future
    ? '计划中的未来周期，到期后才能完成'
    : recurringDoneNotToday
      ? '循环事项仅可在完成当天撤销'
      : undefined
  return (
    <TaskRow
      task={task}
      onToggle={onToggle}
      onEdit={onEdit}
      hidePath
      toggleDisabled={disable}
      toggleDisabledReason={reason}
    />
  )
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 26, fontWeight: '300', letterSpacing: 1 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '48%',
  },
  filterText: { color: colors.textSecondary, fontSize: 11.5, flexShrink: 1 },
  filterArrow: { color: colors.textFaint, fontSize: 10 },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  legendNote: { color: colors.textFaint, fontSize: 10.5, marginLeft: 'auto' },
  todayTag: {
    backgroundColor: colors.accent,
    borderRadius: 3,
    paddingHorizontal: 3,
    paddingVertical: 0.5,
  },
  navBtn: { padding: 4 },
  monthTitle: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  weekHead: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingBottom: 6,
  },
  weekHeadText: {
    flex: 1,
    textAlign: 'center',
    color: colors.textFaint,
    fontSize: 11,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    gap: 3,
  },
  cell: {
    width: `${100 / 7 - 1}%` as `${number}%`,
    minHeight: 58,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    padding: 4,
    gap: 2,
    marginBottom: 3,
  },
  cellSelected: { borderColor: colors.accent },
  cellHead: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cellDay: { color: colors.textSecondary, fontSize: 12, fontVariant: ['tabular-nums'] },
  alertDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.danger },
  chip: {
    borderLeftWidth: 2,
    paddingLeft: 3,
    borderRadius: 2,
  },
  chipText: { color: colors.textSecondary, fontSize: 9 },
  moreText: { color: colors.textFaint, fontSize: 9 },
  dayPanel: { padding: 16, gap: 12 },
  dayHeadRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dayTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  daySub: { color: colors.textMuted, fontSize: 12 },
  group: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { color: colors.text, fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  groupCount: { color: colors.textMuted, fontSize: 11 },
  stageHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stageTitle: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '600', flexShrink: 1 },
  stageCount: { color: colors.textFaint, fontSize: 11 },
  directLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  dayFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  dayTip: { color: colors.textFaint, fontSize: 11.5, textAlign: 'center' },
})
