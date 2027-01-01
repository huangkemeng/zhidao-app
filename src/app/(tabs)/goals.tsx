import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { api } from '@/lib/api'
import { formatMD } from '@/lib/date'
import { QUADRANT_MAP, quadrantOf, sortGoals } from '@/lib/format'
import { colors } from '@/lib/theme'
import type { Goal, TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { GoalForm, StageForm } from '@/components/goal-forms'
import { TaskForm } from '@/components/task-form'
import { GoalCard } from '@/components/goal-card'
import { BoardView, QuadrantView } from '@/components/goal-views'
import { Btn, EmptyState, ErrorBlock, Segmented, Spinner } from '@/components/ui'
import { DiamondIcon, FlagIcon } from '@/components/icons'

type GoalsView = 'list' | 'board' | 'quadrant'
type GoalModalState = { mode: 'create' } | { mode: 'edit'; goal: Goal }
type StageModalState = { goal: Goal } | null
type TaskModalState =
  | { mode: 'create'; goal?: Goal; quadrant?: string }
  | { mode: 'edit'; task: TaskItem }
  | null

// 从某个象限新建事项时，把象限翻译成「重要」「紧急」两个默认勾选
function quadrantFlags(quadrant?: string): { important?: boolean; urgent?: boolean } {
  if (!quadrant) return {}
  return {
    important: quadrant === 'q1' || quadrant === 'q2',
    urgent: quadrant === 'q1' || quadrant === 'q3',
  }
}

export default function GoalsPage() {
  const styles = createStyles()
  const { goals, goalsLoading, goalsError, refreshGoals, refreshAll, toast, notifyError } = useApp()
  const [view, setView] = useState<GoalsView>('list')
  const [goalModal, setGoalModal] = useState<GoalModalState | null>(null)
  const [stageModal, setStageModal] = useState<StageModalState>(null)
  const [taskModal, setTaskModal] = useState<TaskModalState>(null)

  const toggleTask = async (task: TaskItem) => {
    if (task.status === 'done' || task.status === 'ended') return
    try {
      if (task.status === 'doing') {
        const res = await api.completeTask(task.id)
        if (task.isRecurring) {
          if (res.task.status === 'ended') toast('已完成，该循环已结束')
          else toast(`已完成本期，下一期 ${formatMD(res.task.dueDate)}`)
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

  // 四象限移动：只改重要/紧急，其余字段原样回传，避免影响排期与关联
  const moveTask = async (task: TaskItem, important: boolean, urgent: boolean) => {
    try {
      await api.updateTask(task.id, {
        goalId: task.goalId,
        stageId: task.stageId,
        title: task.title,
        description: task.description,
        assigneeId: task.assigneeId,
        startDate: task.startDate,
        dueDate: task.dueDate,
        isRecurring: task.isRecurring,
        important,
        urgent,
        recurrence: task.isRecurring ? task.recurrence : null,
      })
      toast(`已移到「${QUADRANT_MAP[quadrantOf(important, urgent)].label}」`)
      await refreshAll()
    } catch (err) {
      notifyError(err)
    }
  }

  const openGoal = (goalId: string) => router.push(`/goal/${goalId}`)

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>目标地图</Text>
            <Text style={styles.title}>目标</Text>
            <Text style={styles.subtitle}>目标是方向，阶段是路线，事项是今天要做的事。</Text>
          </View>
          <Btn title="＋ 新建目标" onPress={() => setGoalModal({ mode: 'create' })} small />
        </View>

        <View style={styles.hierarchyStrip}>
          <View style={styles.hierarchyFlow}>
            <View style={[styles.levelBadge, { backgroundColor: 'rgba(108, 121, 232, 0.18)' }]}>
              <FlagIcon size={11} color="#9BA6F1" />
              <Text style={{ color: '#9BA6F1', fontSize: 10.5, fontWeight: '600' }}>目标</Text>
            </View>
            <Text style={styles.hierarchyArrow}>→</Text>
            <View style={[styles.levelBadge, { backgroundColor: 'rgba(63, 184, 174, 0.16)' }]}>
              <DiamondIcon size={11} color="#7ED4CC" />
              <Text style={{ color: '#7ED4CC', fontSize: 10.5, fontWeight: '600' }}>阶段</Text>
            </View>
            <Text style={styles.hierarchyArrow}>→</Text>
            <View style={[styles.levelBadge, { backgroundColor: 'rgba(217, 178, 106, 0.16)' }]}>
              <Text style={{ color: '#D9B26A', fontSize: 10.5, fontWeight: '600' }}>事项</Text>
            </View>
          </View>
          <Text style={styles.hierarchyText}>
            先写目标（想达成的结果，如「能熟练使用英语交流」），再拆阶段（如「考四级」），最后列出事项（如「学习从句」）。相关事项请挂在目标或阶段下，用完成事项来推进目标；临时杂事可建为独立事项。
          </Text>
        </View>

        <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
          <Segmented
            options={[
              { value: 'list', label: '列表' },
              { value: 'board', label: '看板' },
              { value: 'quadrant', label: '四象限' },
            ]}
            value={view}
            onChange={setView}
          />
        </View>

        {goalsError && goals.length === 0 ? (
          <View style={{ padding: 16 }}>
            <ErrorBlock message={goalsError} onRetry={() => void refreshGoals()} />
          </View>
        ) : goalsLoading && goals.length === 0 ? (
          <Spinner label="正在整理目标…" />
        ) : goals.length === 0 ? (
          <View style={{ padding: 16 }}>
            <EmptyState
              title="还没有目标"
              description="先写下一个真正想达成的目标，再把它拆成阶段，以及今天就能完成的事项。"
            >
              <Btn title="＋ 新建目标" onPress={() => setGoalModal({ mode: 'create' })} small />
            </EmptyState>
          </View>
        ) : view === 'list' ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 10, paddingBottom: 40 }}
          >
            {sortGoals(goals).map((g) => (
              <GoalCard key={g.id} goal={g} onOpen={() => openGoal(g.id)} />
            ))}
          </ScrollView>
        ) : view === 'board' ? (
          <BoardView
            goals={goals}
            onOpenGoal={openGoal}
            onCreateStage={(goal) => setStageModal({ goal })}
            onCreateTask={(goal) => setTaskModal({ mode: 'create', goal })}
            onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
            onToggleTask={toggleTask}
          />
        ) : (
          <QuadrantView
            goals={goals}
            onCreateTask={(quadrant) => setTaskModal({ mode: 'create', quadrant })}
            onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
            onToggleTask={toggleTask}
            onMoveTask={moveTask}
          />
        )}
      </View>

      {goalModal ? (
        <GoalForm
          mode={goalModal.mode}
          goal={goalModal.mode === 'edit' ? goalModal.goal : undefined}
          onClose={() => setGoalModal(null)}
          onSaved={(g) => {
            const wasCreate = goalModal.mode === 'create'
            void refreshAll()
            if (wasCreate) router.push(`/goal/${g.id}`)
          }}
        />
      ) : null}

      {stageModal ? (
        <StageForm
          mode="create"
          goal={stageModal.goal}
          onClose={() => setStageModal(null)}
          onSaved={() => void refreshAll()}
        />
      ) : null}

      {taskModal ? (
        <TaskForm
          mode={taskModal.mode}
          task={taskModal.mode === 'edit' ? taskModal.task : undefined}
          goals={goals}
          defaultGoalId={taskModal.mode === 'create' ? taskModal.goal?.id : undefined}
          defaultImportant={
            taskModal.mode === 'create' ? quadrantFlags(taskModal.quadrant).important : undefined
          }
          defaultUrgent={
            taskModal.mode === 'create' ? quadrantFlags(taskModal.quadrant).urgent : undefined
          }
          onClose={() => setTaskModal(null)}
          onChanged={refreshAll}
        />
      ) : null}
    </>
  )
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    paddingBottom: 10,
  },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { color: colors.textMuted, fontSize: 12.5, marginTop: 3 },
  hierarchyStrip: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  hierarchyFlow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  hierarchyArrow: { color: colors.textFaint, fontSize: 11 },
  hierarchyText: { color: colors.textMuted, fontSize: 11.5, lineHeight: 17 },
})
