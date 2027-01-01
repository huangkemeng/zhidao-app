import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { api, ApiError } from '@/lib/api'
import { formatMD } from '@/lib/date'
import { sortGoals, sortTasks } from '@/lib/format'
import { colors } from '@/lib/theme'
import type { TaskItem, TeamResp } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { TaskRow } from '@/components/task-row'
import { TaskForm } from '@/components/task-form'
import { GoalCard } from '@/components/goal-card'
import { Btn, EmptyState, ErrorBlock, Spinner } from '@/components/ui'

export default function TeamPage() {
  const styles = createStyles()
  const { goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const [data, setData] = useState<TeamResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<TaskItem | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .team()
      .then((res) => {
        if (!cancelled) setData(res)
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
  }, [dataVersion])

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

  const assigned = sortTasks(data?.assigned || [])
  const sharedGoals = sortGoals(data?.sharedGoals || [])

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>一起推进</Text>
            <Text style={styles.title}>团队</Text>
            <Text style={styles.subtitle}>看看指派给我的事项，以及团队正在共享的目标。</Text>
          </View>
        </View>

        {error && !data ? (
          <View style={{ padding: 16 }}>
            <ErrorBlock message={error} onRetry={() => void refreshAll()} />
          </View>
        ) : loading && !data ? (
          <Spinner label="正在同步团队事项…" />
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 18, paddingBottom: 40 }}
          >
            <View style={{ gap: 10 }}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>指派给我的事项</Text>
                <View style={styles.countPill}>
                  <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>
                    {assigned.length}
                  </Text>
                </View>
              </View>
              <Text style={styles.sectionNote}>按开始、结束时间与优先级排序，逾期事项优先出现在今日</Text>
              {assigned.length > 0 ? (
                <View style={{ gap: 8 }}>
                  {assigned.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      onToggle={toggleTask}
                      onEdit={setEditing}
                      onOpenGoal={(goalId) => router.push(`/goal/${goalId}`)}
                    />
                  ))}
                </View>
              ) : (
                <EmptyState
                  title="暂时没有指派给你的事项"
                  description="当团队成员在共享目标里把事项指派给你时，会出现在这里。你也可以先进入共享目标自己新建一个事项。"
                >
                  <Btn title="查看目标" variant="ghost" small onPress={() => router.push('/(tabs)/goals')} />
                </EmptyState>
              )}
            </View>

            <View style={{ gap: 10 }}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>共享目标</Text>
                <View style={styles.countPill}>
                  <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>
                    {sharedGoals.length}
                  </Text>
                </View>
              </View>
              <Text style={styles.sectionNote}>成员都可以查看与编辑目标下的阶段和所有事项</Text>
              {sharedGoals.length > 0 ? (
                <View style={{ gap: 10 }}>
                  {sharedGoals.map((g) => (
                    <GoalCard
                      key={g.id}
                      goal={g}
                      onOpen={() => router.push(`/goal/${g.id}`)}
                    />
                  ))}
                </View>
              ) : (
                <EmptyState
                  title="还没有共享目标"
                  description="进入任意目标详情，点击「管理成员」添加成员后，它就会成为共享目标，团队可以一起推进并互相指派事项。"
                >
                  <Btn title="去目标里选择一个目标" variant="ghost" small onPress={() => router.push('/(tabs)/goals')} />
                </EmptyState>
              )}
            </View>
          </ScrollView>
        )}
      </View>

      {editing ? (
        <TaskForm
          mode="edit"
          task={editing}
          goals={goals}
          onClose={() => setEditing(null)}
          onChanged={refreshAll}
        />
      ) : null}
    </>
  )
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { padding: 16, paddingBottom: 10 },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { color: colors.textMuted, fontSize: 12.5, marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionNote: { color: colors.textFaint, fontSize: 11.5 },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  countPill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 999,
  },
})
