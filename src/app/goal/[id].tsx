import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError } from '@/lib/api'
import { formatMD, formatYMDTime, todayStr } from '@/lib/date'
import {
  DISPLAY_STATUS_LABEL,
  OVERDUE_STATE_LABEL,
  goalDisplayStatus,
  goalOverdueState,
  sortStages,
  sortTasks,
  stageDisplayStatus,
  stageOverdueState,
} from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { Goal, Stage, TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { GoalForm, StageForm } from '@/components/goal-forms'
import { TaskForm } from '@/components/task-form'
import { MemberSheet } from '@/components/member-sheet'
import { TaskRow } from '@/components/task-row'
import {
  Avatar,
  Btn,
  ConfirmDialog,
  EmptyState,
  OverdueTag,
  ProgressBar,
  Spinner,
  StatusDot,
} from '@/components/ui'
import { ChevronLeftIcon, TeamIcon } from '@/components/icons'

export default function GoalDetailPage() {
  const styles = createStyles()
  const { id } = useLocalSearchParams<{ id: string }>()
  const goalId = id || ''
  const { user, goals, dataVersion, refreshAll, toast, notifyError, allowTextSelection } = useApp()
  const [goal, setGoal] = useState<Goal | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [goalEditOpen, setGoalEditOpen] = useState(false)
  const [stageModal, setStageModal] = useState<{ mode: 'create' } | { mode: 'edit'; stage: Stage } | null>(null)
  const [taskModal, setTaskModal] = useState<
    { mode: 'create'; stageId: string } | { mode: 'edit'; task: TaskItem } | null
  >(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'deleteGoal' } | { kind: 'deleteStage'; stage: Stage } | null>(null)
  const [actionBusy, setActionBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError('')
    if (!goalId) {
      setNotFound(true)
      setLoading(false)
      return
    }
    api
      .getGoal(goalId)
      .then((res) => {
        if (cancelled) return
        setGoal(res.goal)
        setNotFound(false)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) return
        if (err instanceof ApiError && err.status === 404) {
          setGoal(null)
          setNotFound(true)
          setError(err.message)
        } else {
          setError(err instanceof Error ? err.message : '加载失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [goalId, dataVersion])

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

  const doDeleteGoal = async () => {
    if (!goal) return
    setActionBusy(true)
    try {
      await api.deleteGoal(goal.id)
      setConfirm(null)
      toast('目标已删除')
      await refreshAll()
      router.replace('/(tabs)/goals')
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  const doDeleteStage = async (stage: Stage) => {
    if (!goal) return
    setActionBusy(true)
    try {
      const hasTasks = goal.tasks.some((t) => t.stageId === stage.id)
      await api.deleteStage(stage.id)
      setConfirm(null)
      toast(hasTasks ? '阶段已删除，其下的事项已改为直接关联目标' : '阶段已删除')
      await refreshAll()
    } catch (err) {
      setConfirm(null)
      notifyError(err)
    } finally {
      setActionBusy(false)
    }
  }

  if (loading && !goal) {
    return (
      <View style={styles.page}>
        <DetailHeader />
        <Spinner label="正在打开这个目标…" />
      </View>
    )
  }

  if (!goal) {
    return (
      <View style={styles.page}>
        <DetailHeader />
        <View style={{ padding: 16 }}>
          <EmptyState
            title={notFound ? '找不到这个目标' : '加载失败'}
            description={notFound ? '它可能已被删除，或者你没有查看权限。' : error || '请稍后重试。'}
          >
            <Btn title="回到目标列表" onPress={() => router.replace('/(tabs)/goals')} small />
            {!notFound ? (
              <Btn title="重新加载" variant="ghost" small onPress={() => void refreshAll()} />
            ) : null}
          </EmptyState>
        </View>
      </View>
    )
  }

  const isCreator = Boolean(user && user.id === goal.creatorId)
  const goalStatus = goalDisplayStatus(goal)
  const completed = goalStatus === 'done'
  const pct =
    goal.progress.total > 0
      ? Math.min(100, Math.round((goal.progress.done / goal.progress.total) * 100))
      : 0
  const orderedStages = sortStages(goal.stages)
  const directTasks = sortTasks(goal.tasks.filter((t) => !t.stageId))
  const pendingCount = goal.tasks.filter((t) => t.status === 'pending').length
  const doingCount = goal.tasks.filter((t) => t.status === 'doing').length
  const doneCount = goal.tasks.filter((t) => t.status === 'done').length
  const endedCount = goal.tasks.filter((t) => t.status === 'ended').length
  const goalOverdue = goalOverdueState(goal)
  const stageDoneCount = goal.stages.filter((s) => s.status === 'completed').length
  const directDoneCount = directTasks.filter(
    (t) => t.status === 'done' || t.status === 'ended',
  ).length
  const confirmStageTaskCount =
    confirm?.kind === 'deleteStage'
      ? goal.tasks.filter((t) => t.stageId === confirm.stage.id).length
      : 0

  return (
    <>
      <DetailHeader title={goal.title} />
      <ScrollView
        style={styles.page}
        contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 14, paddingBottom: 40 }}
      >
        <View style={[styles.card, completed && { borderColor: `${colors.ok}55` }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <StatusDot status={goalStatus} label={DISPLAY_STATUS_LABEL[goalStatus]} />
            <OverdueTag
              state={goalOverdue}
              label={goalOverdue ? OVERDUE_STATE_LABEL[goalOverdue] : ''}
            />
            {goal.shared ? (
              <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.warnSoft }}>
                <Text style={{ color: colors.warn, fontSize: 10, fontWeight: '600' }}>共享中</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.goalTitle} selectable={allowTextSelection}>
            {goal.title}
          </Text>
          <Text
            style={goal.description ? styles.goalDesc : [styles.goalDesc, { color: colors.textFaint }]}
            selectable={allowTextSelection}
          >
            {goal.description || '还没有描述，点击「编辑目标」补充它的意义。'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Text style={styles.metaChip}>
              {goal.dueDate
                ? `${goalOverdue === 'severe' ? '过了期限 · ' : ''}${formatMD(goal.dueDate)} 前想到达`
                : '不赶时间'}
            </Text>
            <Text style={styles.metaChip}>{goal.stages.length} 段路</Text>
            <Text style={styles.metaChip}>{goal.taskCount} 件事</Text>
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>走到了</Text>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {pct}%
              </Text>
            </View>
            <ProgressBar done={goal.progress.done} total={goal.progress.total} height={6} />
            <Text style={{ color: colors.textFaint, fontSize: 11, lineHeight: 16 }}>
              {goal.stages.length} 段路走完了 {stageDoneCount} 段，手头 {directTasks.length} 件事办成了{' '}
              {directDoneCount} 件。全办完，这个目标就算到了。
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn title="记一件事" onPress={() => setTaskModal({ mode: 'create', stageId: '' })} small />
          <Btn title="加一段路" variant="ghost" onPress={() => setStageModal({ mode: 'create' })} small />
          <Btn title="编辑" variant="ghost" onPress={() => setGoalEditOpen(true)} small />
          {isCreator ? (
            <Btn title="删除" variant="ghost" danger small onPress={() => setConfirm({ kind: 'deleteGoal' })} />
          ) : null}
        </View>

        {completed ? (
          <Text style={styles.note}>
            到了。新的事加进来，它就又开始往前走。
          </Text>
        ) : null}

        <View style={{ gap: 10 }}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>路上的关卡</Text>
            <View style={styles.countPill}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                {goal.stages.length}
              </Text>
            </View>
            <View style={{ flex: 1 }} />
            <Btn title="加一段" variant="ghost" small onPress={() => setStageModal({ mode: 'create' })} />
          </View>

          {orderedStages.length === 0 ? (
            <EmptyState
              title="还没分段"
              description="把目标拆成几段来走会轻松些。也可以先只记事项，想到再分。"
            >
              <Btn title="＋ 新建阶段" onPress={() => setStageModal({ mode: 'create' })} small />
            </EmptyState>
          ) : (
            orderedStages.map((stage) => {
              const stageTasks = sortTasks(goal.tasks.filter((t) => t.stageId === stage.id))
              const stageStatus = stageDisplayStatus(stage.id, goal.tasks)
              const stageDone = stageStatus === 'done'
              const stageOverdue = stageOverdueState(stage, goal.tasks)
              return (
                <View
                  key={stage.id}
                  style={[
                    styles.stageBlock,
                    stageDone && { opacity: 0.6 },
                    stageOverdue === 'severe' && { borderColor: `${colors.danger}66` },
                  ]}
                >
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '700', flexShrink: 1 }} selectable={allowTextSelection}>
                        {stage.title}
                      </Text>
                      <StatusDot status={stageStatus} label={DISPLAY_STATUS_LABEL[stageStatus]} />
                      <OverdueTag
                        state={stageOverdue}
                        label={stageOverdue ? OVERDUE_STATE_LABEL[stageOverdue] : ''}
                      />
                    </View>
                    {stage.description ? (
                      <Text style={styles.stageDesc} selectable={allowTextSelection}>
                        {stage.description}
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <Text
                        style={[
                          styles.metaChip,
                          stageOverdue === 'severe' && { color: colors.danger },
                          stageOverdue === 'overdue' && { color: colors.warn },
                        ]}
                      >
                        {stage.startDate || stage.dueDate
                          ? `${
                              stageOverdue === 'severe'
                                ? '已严重逾期 · '
                                : stageOverdue === 'overdue'
                                  ? '已逾期 · '
                                  : ''
                            }${stage.startDate ? `开始：${formatYMDTime(stage.startDate)}` : ''}${
                              stage.startDate && stage.dueDate ? ' · ' : ''
                            }${stage.dueDate ? `结束：${formatYMDTime(stage.dueDate)}` : ''}`
                          : '不设时间'}
                      </Text>
                      <Text style={styles.metaChip}>
                        {stage.progress.done}/{stage.progress.total} 个事项
                      </Text>
                    </View>
                  </View>

                  {stageTasks.length > 0 ? (
                    <View style={{ gap: 8 }}>
                      {stageTasks.map((t) => (
                        <TaskRow
                          key={t.id}
                          task={t}
                          onToggle={toggleTask}
                          onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                          hidePath
                        />
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.note}>
                      这个阶段还没有事项。为它添加一个事项后，事项全部完成时阶段会自动完成。
                    </Text>
                  )}

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn
                      title="＋ 事项"
                      variant="ghost"
                      small
                      onPress={() => setTaskModal({ mode: 'create', stageId: stage.id })}
                    />
                    <Btn title="编辑" variant="ghost" small onPress={() => setStageModal({ mode: 'edit', stage })} />
                    <Btn
                      title="删除"
                      variant="ghost"
                      small
                      onPress={() => setConfirm({ kind: 'deleteStage', stage })}
                    />
                  </View>
                </View>
              )
            })
          )}
        </View>

        <View style={{ gap: 10 }}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>不分段的事</Text>
            <View style={styles.countPill}>
              <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>
                {directTasks.length}
              </Text>
            </View>
            <View style={{ flex: 1 }} />
            <Btn title="＋ 新建事项" variant="ghost" small onPress={() => setTaskModal({ mode: 'create', stageId: '' })} />
          </View>
          {directTasks.length > 0 ? (
            <View style={{ gap: 8 }}>
              {directTasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  onToggle={toggleTask}
                  onEdit={(task) => setTaskModal({ mode: 'edit', task })}
                  hidePath
                />
              ))}
            </View>
          ) : (
            <Text style={styles.note}>这些事不挂在任何阶段下，做完一样算数。</Text>
          )}
        </View>

        <View style={[styles.card, { gap: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TeamIcon size={15} color={colors.textMuted} />
            <Text style={styles.cardTitle}>共享成员</Text>
            <View style={{ flex: 1 }} />
            <Btn
              title={isCreator ? '管理成员' : '查看成员'}
              variant="ghost"
              small
              onPress={() => setMembersOpen(true)}
            />
          </View>
          <View style={{ gap: 8 }}>
            {(goal.members || []).map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar name={m.nickname} size={26} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                    {m.nickname}
                    {user && m.id === user.id ? '（我）' : ''}
                  </Text>
                  <Text style={{ color: colors.textFaint, fontSize: 11 }} numberOfLines={1}>
                    {m.id === goal.creatorId ? '创建者' : m.email}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={{ color: colors.textFaint, fontSize: 11, lineHeight: 16 }}>
            {goal.members.length <= 1
              ? '还没有其他成员。添加成员后，可以一起推进这个目标，并把事项指派给对方。'
              : '成员都可以查看、编辑、完成或删除阶段与事项，并指派负责人。'}
          </Text>
        </View>

        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.cardTitle}>事项统计</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              ['待跟进', pendingCount],
              ['进行中', doingCount],
              ['已完成', doneCount],
              ['循环结束', endedCount],
            ].map(([label, num]) => (
              <View key={label as string} style={styles.statItem}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                  {num}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 10.5 }}>{label}</Text>
              </View>
            ))}
          </View>
          <Text style={{ color: colors.textFaint, fontSize: 11, lineHeight: 16 }}>
            点一下勾选框先标记为进行中，再点一次才完成；循环事项完成一期后自动推进。
          </Text>
        </View>
      </ScrollView>

      {goalEditOpen ? (
        <GoalForm mode="edit" goal={goal} onClose={() => setGoalEditOpen(false)} onSaved={() => void refreshAll()} />
      ) : null}

      {stageModal ? (
        <StageForm
          mode={stageModal.mode}
          goal={goal}
          stage={stageModal.mode === 'edit' ? stageModal.stage : undefined}
          onClose={() => setStageModal(null)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {taskModal ? (
        <TaskForm
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals.length ? goals : [goal]}
          defaultGoalId={goal.id}
          defaultStageId={taskModal.mode === 'create' ? taskModal.stageId || undefined : undefined}
          defaultDate={todayStr()}
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}

      {membersOpen ? <MemberSheet goal={goal} onClose={() => setMembersOpen(false)} onChanged={refreshAll} /> : null}

      {confirm ? (
        <ConfirmDialog
          visible
          title={confirm.kind === 'deleteGoal' ? '删除这个目标？' : `删除阶段「${confirm.stage.title}」？`}
          message={
            confirm.kind === 'deleteGoal'
              ? '删除后，这个目标下的所有阶段、事项以及循环历史记录都会一并删除，且无法恢复。'
              : confirmStageTaskCount > 0
                ? `删除后，阶段下的 ${confirmStageTaskCount} 个事项不会被删除，将改为直接关联到目标「${goal.title}」，历史记录会保留。`
                : '删除后无法恢复，确定要删除这个阶段吗？'
          }
          confirmLabel={confirm.kind === 'deleteGoal' ? '删除目标' : '删除阶段'}
          danger
          busy={actionBusy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm.kind === 'deleteGoal') void doDeleteGoal()
            else void doDeleteStage(confirm.stage)
          }}
        />
      ) : null}
    </>
  )
}

function DetailHeader({ title }: { title?: string }) {
  const styles = createStyles()
  const insets = useSafeAreaInsets()
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          title: title || '目标详情',
        }}
      />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <ChevronLeftIcon size={16} color={colors.textSecondary} />
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>返回</Text>
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {title || '目标详情'}
        </Text>
        <View style={{ width: 52 }} />
      </View>
    </>
  )
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  topBarTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
  },
  goalTitle: { color: colors.text, fontSize: 19, fontWeight: '700', lineHeight: 26, letterSpacing: -0.3 },
  goalDesc: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  metaChip: {
    color: colors.textMuted,
    fontSize: 11,
    backgroundColor: colors.bgInput,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 4,
    overflow: 'hidden',
  },
  note: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  statItem: {
    flex: 1,
    backgroundColor: colors.bgInput,
    borderRadius: radius.sm,
    padding: 10,
    gap: 2,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  countPill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 999,
  },
  stageBlock: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  stageDesc: { color: colors.textMuted, fontSize: 12.5, lineHeight: 17 },
})
