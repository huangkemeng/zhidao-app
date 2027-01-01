import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { formatMD, nowTime, todayStr } from '@/lib/date'
import {
  QUADRANTS,
  QUADRANT_MAP,
  defaultOpenStageId,
  goalAccent,
  goalDisplayStatus,
  goalOverdueState,
  quadrantOfTask,
  sortGoals,
  sortStages,
  sortTasks,
  stageCompactTime,
  stageDisplayStatus,
  stageOverdueState,
} from '@/lib/format'
import { DISPLAY_STATUS_LABEL, OVERDUE_STATE_LABEL } from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { Goal, TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { TaskRow } from './task-row'
import { Avatar, Btn, OverdueTag, ProgressBar, Segmented, StatusDot } from './ui'
import { ChevronRightIcon } from './icons'

type GoalStatusFilter = 'all' | 'active' | 'completed'
type TaskStatusFilter = 'all' | 'pending' | 'doing' | 'done'

/** 目标状态 / 只看我负责 两个筛选的公共控件 */
function FilterBar({
  statusFilter,
  statusOptions,
  onStatusFilter,
  mineOnly,
  onMineOnly,
}: {
  statusFilter: GoalStatusFilter | TaskStatusFilter
  statusOptions: { value: string; label: string }[]
  onStatusFilter: (v: string) => void
  mineOnly: boolean
  onMineOnly: (v: boolean) => void
}) {
  const styles = createStyles()
  return (
    <View style={styles.filterBar}>
      <View style={styles.filterGroup}>
        <Text style={styles.filterLabel}>状态</Text>
        <View style={{ flex: 1 }}>
          <Segmented
            options={statusOptions as { value: never; label: string }[]}
            value={statusFilter as never}
            onChange={(v) => onStatusFilter(v)}
          />
        </View>
      </View>
      <View style={styles.mineToggle}>
        <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>只看我负责的事项</Text>
        <Switch
          value={mineOnly}
          onValueChange={onMineOnly}
          trackColor={{ false: colors.bgInput, true: colors.accent }}
          thumbColor="#FFFFFF"
          style={{ transform: [{ scale: 0.8 }] }}
        />
      </View>
    </View>
  )
}

/* ---------------- 四象限视图 ---------------- */

interface QuadrantViewProps {
  goals: Goal[]
  onCreateTask: (quadrant: string) => void
  onEditTask: (task: TaskItem) => void
  onToggleTask: (task: TaskItem) => void | Promise<void>
  onMoveTask: (task: TaskItem, important: boolean, urgent: boolean) => Promise<void>
}

export function QuadrantView({
  goals,
  onCreateTask,
  onEditTask,
  onToggleTask,
  onMoveTask,
}: QuadrantViewProps) {
  const styles = createStyles()
  const { user } = useApp()
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all')
  const [mineOnly, setMineOnly] = useState(false)
  const [moveTarget, setMoveTarget] = useState<TaskItem | null>(null)
  const [movingId, setMovingId] = useState('')

  const filtered = sortTasks(
    goals.flatMap((goal) => goal.tasks).filter((task) => {
      if (mineOnly && user && task.assigneeId !== user.id) return false
      if (statusFilter === 'pending') return task.status === 'pending'
      if (statusFilter === 'doing') return task.status === 'doing'
      if (statusFilter === 'done') return task.status === 'done' || task.status === 'ended'
      return true
    }),
  )

  // 移动端没有拖拽：点击象限卡片上的「移动」后，选择目标象限
  const moveTo = async (quadrant: string) => {
    const task = moveTarget
    setMoveTarget(null)
    if (!task || quadrantOfTask(task) === quadrant) return
    setMovingId(task.id)
    try {
      await onMoveTask(task, quadrant === 'q1' || quadrant === 'q2', quadrant === 'q1' || quadrant === 'q3')
    } finally {
      setMovingId('')
    }
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12, paddingBottom: 40 }}
    >
      <FilterBar
        statusFilter={statusFilter}
        statusOptions={[
          { value: 'all', label: '全部' },
          { value: 'pending', label: '待跟进' },
          { value: 'doing', label: '进行中' },
          { value: 'done', label: '已完成' },
        ]}
        onStatusFilter={(v) => setStatusFilter(v as TaskStatusFilter)}
        mineOnly={mineOnly}
        onMineOnly={setMineOnly}
      />
      <Text style={styles.mutedLine}>
        点击事项进行编辑；通过「移动」可直接修改它的重要与紧急程度。
      </Text>

      {QUADRANTS.map((q) => {
        const meta = QUADRANT_MAP[q.key]
        const items = filtered.filter((task) => quadrantOfTask(task) === q.key)
        return (
          <View key={q.key} style={styles.quadrantCard}>
            <View style={styles.quadrantHead}>
              <Text style={styles.quadrantIndex}>{meta.index}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}>
                  {meta.label}
                </Text>
                <Text style={{ color: colors.textFaint, fontSize: 11 }}>{meta.hint}</Text>
              </View>
              <View style={[styles.countPill, { backgroundColor: `${goalAccent(q.key)}22` }]}>
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                  {items.length}
                </Text>
              </View>
              <Btn title="＋" small onPress={() => onCreateTask(q.key)} />
            </View>
            {items.length === 0 ? (
              <Text style={styles.quadrantEmpty}>这个象限暂时没有事项</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {items.map((task) => (
                  <View key={task.key || `${task.id}-${task.occurDate}`}>
                    <TaskRow
                      task={task}
                      onToggle={onToggleTask}
                      onEdit={onEditTask}
                      showPathLabels
                    />
                    {(task.status === 'pending' || task.status === 'doing') && movingId !== task.id ? (
                      <Pressable
                        style={styles.moveLink}
                        onPress={() => setMoveTarget(task)}
                      >
                        <Text style={{ color: colors.accent, fontSize: 11.5 }}>移动到其他象限</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>
        )
      })}

      {moveTarget ? (
        <QuadrantMoveSheet
          task={moveTarget}
          busy={Boolean(movingId)}
          onPick={(q) => void moveTo(q)}
          onClose={() => setMoveTarget(null)}
        />
      ) : null}
    </ScrollView>
  )
}

function QuadrantMoveSheet({
  task,
  busy,
  onPick,
  onClose,
}: {
  task: TaskItem
  busy: boolean
  onPick: (quadrant: string) => void
  onClose: () => void
}) {
  const styles = createStyles()
  const current = quadrantOfTask(task)
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={[StyleSheet.absoluteFill, styles.overlay]} onPress={onClose} />
      <View style={styles.moveSheet}>
        <Text style={styles.moveSheetTitle}>移动「{task.title}」到</Text>
        <View style={{ gap: 6 }}>
          {QUADRANTS.map((q) => {
            const active = q.key === current
            return (
              <Pressable
                key={q.key}
                disabled={active || busy}
                onPress={() => onPick(q.key)}
                style={[styles.moveOption, active && { opacity: 0.4 }]}
              >
                <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600', flex: 1 }}>
                  {q.index} {q.label}
                  {active ? '（当前）' : ''}
                </Text>
                <Text style={{ color: colors.textFaint, fontSize: 11 }}>{q.hint}</Text>
              </Pressable>
            )
          })}
        </View>
        <Btn title="取消" variant="ghost" block onPress={onClose} />
      </View>
    </View>
  )
}

/* ---------------- 看板视图 ---------------- */

interface BoardViewProps {
  goals: Goal[]
  onOpenGoal: (goalId: string) => void
  onCreateStage: (goal: Goal) => void
  onCreateTask: (goal: Goal) => void
  onEditTask: (task: TaskItem) => void
  onToggleTask: (task: TaskItem) => void | Promise<void>
}

export function BoardView({
  goals,
  onOpenGoal,
  onCreateStage,
  onCreateTask,
  onEditTask,
  onToggleTask,
}: BoardViewProps) {
  const styles = createStyles()
  const { user } = useApp()
  const [statusFilter, setStatusFilter] = useState<GoalStatusFilter>('all')
  const [mineOnly, setMineOnly] = useState(false)
  // 手动展开/折叠过的阶段；未手动操作时按「离现在最近」的规则默认展开一个
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({})

  const filtered = sortGoals(goals.filter((g) => statusFilter === 'all' || g.status === statusFilter))
  const nowKey = `${todayStr()}T${nowTime()}`

  const tasksFor = (tasks: TaskItem[]) =>
    mineOnly && user ? tasks.filter((t) => t.assigneeId === user.id) : tasks

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12, paddingBottom: 40 }}
    >
      <FilterBar
        statusFilter={statusFilter}
        statusOptions={[
          { value: 'all', label: '全部' },
          { value: 'active', label: '进行中' },
          { value: 'completed', label: '已完成' },
        ]}
        onStatusFilter={(v) => setStatusFilter(v as GoalStatusFilter)}
        mineOnly={mineOnly}
        onMineOnly={setMineOnly}
      />

      {filtered.length === 0 ? (
        <Text style={styles.mutedLine}>当前筛选下没有目标。</Text>
      ) : (
        filtered.map((goal) => {
          const directTasks = sortTasks(
            tasksFor(goal.tasks.filter((t) => !t.stageId || !goal.stages.some((s) => s.id === t.stageId))),
          )
          const stageGroups = sortStages(goal.stages)
            .map((stage) => ({ stage, tasks: sortTasks(tasksFor(goal.tasks.filter((t) => t.stageId === stage.id))) }))
            .filter((group) => !mineOnly || group.tasks.length > 0)
          const defaultOpenStage = defaultOpenStageId(
            stageGroups.map((group) => group.stage),
            nowKey,
          )
          const isEmpty = directTasks.length === 0 && stageGroups.length === 0
          const goalStatus = goalDisplayStatus(goal)
          const goalOverdue = goalOverdueState(goal)
          return (
            <View
              key={goal.id}
              style={[styles.boardCol, goalStatus === 'done' && { opacity: 0.75 }]}
            >
              <Pressable style={styles.boardColHead} onPress={() => onOpenGoal(goal.id)}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.boardColTitle} numberOfLines={2}>
                    {goal.title}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <StatusDot status={goalStatus} label={DISPLAY_STATUS_LABEL[goalStatus]} />
                    <OverdueTag
                      state={goalOverdue}
                      label={goalOverdue ? OVERDUE_STATE_LABEL[goalOverdue] : ''}
                    />
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                      {goal.dueDate
                        ? `${goalOverdue === 'severe' ? '已严重逾期 · ' : ''}达成时间 ${formatMD(goal.dueDate)}`
                        : '不设达成时间'}
                    </Text>
                  </View>
                  <ProgressBar done={goal.progress.done} total={goal.progress.total} />
                </View>
              </Pressable>

              <View style={{ gap: 8 }}>
                {stageGroups.map(({ stage, tasks }) => {
                  const isOpen = openOverrides[stage.id] ?? stage.id === defaultOpenStage
                  const stageStatus = stageDisplayStatus(stage.id, goal.tasks)
                  const stageOverdue = stageOverdueState(stage, goal.tasks)
                  return (
                    <View
                      key={stage.id}
                      style={[
                        styles.boardStage,
                        stageStatus === 'done' && { opacity: 0.65 },
                        isOpen && styles.boardStageOpen,
                      ]}
                    >
                      <Pressable
                        style={styles.boardStageHead}
                        onPress={() =>
                          setOpenOverrides((prev) => ({ ...prev, [stage.id]: !isOpen }))
                        }
                      >
                        <ChevronRightIcon
                          size={12}
                          color={colors.textMuted}
                          style={isOpen ? { transform: [{ rotate: '90deg' }] } : undefined}
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                            {stage.title}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <StatusDot status={stageStatus} label={DISPLAY_STATUS_LABEL[stageStatus]} />
                            <OverdueTag
                              state={stageOverdue}
                              label={stageOverdue ? OVERDUE_STATE_LABEL[stageOverdue] : ''}
                            />
                            <Text style={{ color: colors.textFaint, fontSize: 10.5 }}>
                              {stageCompactTime(stage.startDate, stage.dueDate)}
                            </Text>
                          </View>
                        </View>
                        <Text style={{ color: colors.textFaint, fontSize: 11 }}>
                          {stage.progress.done}/{stage.progress.total}
                        </Text>
                      </Pressable>
                      {isOpen ? (
                        tasks.length ? (
                          <View style={{ gap: 8, paddingHorizontal: 10, paddingBottom: 10 }}>
                            {tasks.map((t) => (
                              <TaskRow
                                key={t.id}
                                task={t}
                                onToggle={onToggleTask}
                                onEdit={onEditTask}
                                hidePath
                              />
                            ))}
                          </View>
                        ) : (
                          <Text style={[styles.mutedLine, { paddingHorizontal: 10, paddingBottom: 10 }]}>
                            这个阶段还没有事项
                          </Text>
                        )
                      ) : null}
                    </View>
                  )
                })}

                {directTasks.length > 0 ? (
                  <View style={styles.boardStage}>
                    <View style={styles.boardStageHead}>
                      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600', flex: 1 }}>
                        直接关联目标
                      </Text>
                      <Text style={{ color: colors.textFaint, fontSize: 11 }}>
                        {directTasks.length}
                      </Text>
                    </View>
                    <View style={{ gap: 8, paddingHorizontal: 10, paddingBottom: 10 }}>
                      {directTasks.map((t) => (
                        <TaskRow
                          key={t.id}
                          task={t}
                          onToggle={onToggleTask}
                          onEdit={onEditTask}
                          hidePath
                        />
                      ))}
                    </View>
                  </View>
                ) : null}

                {isEmpty ? (
                  <Text style={styles.mutedLine}>
                    {mineOnly ? '没有我负责的事项。' : '还没有阶段或事项，先拆出第一个阶段或事项吧。'}
                  </Text>
                ) : null}
              </View>

              <View style={styles.boardColFoot}>
                <Btn title="＋ 阶段" variant="ghost" small onPress={() => onCreateStage(goal)} />
                <Btn title="＋ 事项" variant="ghost" small onPress={() => onCreateTask(goal)} />
              </View>
            </View>
          )
        })
      )}
    </ScrollView>
  )
}

/* ---------------- 目标卡片（列表/团队共用） ---------------- */

export function GoalMembersStack({ goal }: { goal: Goal }) {
  const styles = createStyles()
  const members = goal.members || []
  if (!goal.shared && members.length <= 1) return null
  const visible = members.slice(0, 4)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ flexDirection: 'row' }}>
        {visible.map((m, i) => (
          <View key={m.id} style={{ marginLeft: i === 0 ? 0 : -6 }}>
            <Avatar name={m.nickname} size={18} />
          </View>
        ))}
        {members.length > 4 ? (
          <View style={styles.avatarMore}>
            <Text style={{ color: colors.textMuted, fontSize: 8 }}>+{members.length - 4}</Text>
          </View>
        ) : null}
      </View>
      <Text style={{ color: colors.textFaint, fontSize: 10.5 }}>共享</Text>
    </View>
  )
}

const createStyles = () => StyleSheet.create({
  filterBar: { gap: 8 },
  filterGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  mineToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  mutedLine: { color: colors.textFaint, fontSize: 11.5, lineHeight: 16 },
  countPill: {
    minWidth: 26,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
  },
  quadrantCard: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
  },
  quadrantHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  quadrantIndex: {
    color: colors.textFaint,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  quadrantEmpty: { color: colors.textFaint, fontSize: 12 },
  moveLink: { paddingHorizontal: 4, paddingVertical: 6 },
  overlay: { backgroundColor: colors.overlay },
  moveSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  moveSheetTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  moveOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boardCol: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  boardColHead: { gap: 6 },
  boardColTitle: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  boardStage: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  boardStageOpen: { borderColor: colors.borderStrong },
  boardStageHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  boardColFoot: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  avatarMore: {
    width: 18,
    height: 18,
    borderRadius: 999,
    marginLeft: -6,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
