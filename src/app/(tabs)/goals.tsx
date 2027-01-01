import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { api } from '@/lib/api'
import { formatMD } from '@/lib/date'
import { QUADRANTS, quadrantOfTask, sortGoals, sortTasks } from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { Goal, TaskItem } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { GoalForm } from '@/components/goal-forms'
import { TaskForm } from '@/components/task-form'
import { TaskRow } from '@/components/task-row'
import { GoalCard } from '@/components/goal-card'
import { Btn, EmptyState, ErrorBlock, Segmented, Spinner } from '@/components/ui'

type GoalsView = 'list' | 'quadrant'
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
  const { goals, goalsLoading, goalsError, refreshGoals, refreshAll, toast, notifyError } = useApp()
  const [view, setView] = useState<GoalsView>('list')
  const [goalModal, setGoalModal] = useState<{ mode: 'create' } | null>(null)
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

        <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
          <Segmented
            options={[
              { value: 'list', label: '列表' },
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
        ) : (
          <QuadrantView
            goals={goals}
            onCreateTask={(quadrant) => setTaskModal({ mode: 'create', quadrant })}
            onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
            onToggleTask={toggleTask}
          />
        )}
      </View>

      {goalModal ? (
        <GoalForm
          mode="create"
          onClose={() => setGoalModal(null)}
          onSaved={(g) => {
            void refreshAll()
            router.push(`/goal/${g.id}`)
          }}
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

function QuadrantView({
  goals,
  onCreateTask,
  onEditTask,
  onToggleTask,
}: {
  goals: Goal[]
  onCreateTask: (quadrant: string) => void
  onEditTask: (task: TaskItem) => void
  onToggleTask: (task: TaskItem) => void | Promise<void>
}) {
  const allTasks = goals.flatMap((g) => g.tasks || [])
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12, paddingBottom: 40 }}
    >
      <Text style={styles.quadrantHint}>
        轻触事项进行编辑；从目标里的事项进入编辑后可调整重要/紧急。
      </Text>
      {QUADRANTS.map((q) => {
        const items = sortTasks(
          allTasks.filter((t) => quadrantOfTask(t) === q.key && (t.status === 'pending' || t.status === 'doing')),
        )
        return (
          <View key={q.key} style={[styles.quadrantCard]}>
            <View style={styles.quadrantHead}>
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}>
                {q.index} {q.label}
              </Text>
              <Text style={{ color: colors.textFaint, fontSize: 11 }}>{q.hint}</Text>
              <View style={{ flex: 1 }} />
              <Btn title="＋" small onPress={() => onCreateTask(q.key)} />
            </View>
            {items.length > 0 ? (
              <View style={{ gap: 8 }}>
                {items.map((t) => (
                  <TaskRow key={t.key || `${t.id}-${t.occurDate}`} task={t} onToggle={onToggleTask} onEdit={onEditTask} hidePath />
                ))}
              </View>
            ) : (
              <Text style={{ color: colors.textFaint, fontSize: 12 }}>这一象限暂时没有待办事项。</Text>
            )}
          </View>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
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
  quadrantCard: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
  },
  quadrantHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  quadrantHint: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
})
