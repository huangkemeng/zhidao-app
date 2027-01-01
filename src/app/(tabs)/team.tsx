import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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
  const insets = useSafeAreaInsets()
  const { user, goals, dataVersion, refreshAll, toast, notifyError } = useApp()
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
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title}>一起做</Text>
            <Text style={styles.subtitle}>{user?.nickname} 的事，和大家的目标</Text>
          </View>
        </View>

        {error && !data ? (
          <View style={{ padding: 16 }}>
            <ErrorBlock message={error} onRetry={() => void refreshAll()} />
          </View>
        ) : loading && !data ? (
          <Spinner label="正在看看大家…" />
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 22, paddingBottom: 40 }}
          >
            <View style={{ gap: 10 }}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>别人托付给你的</Text>
                <View style={styles.countPill}>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    {assigned.length}
                  </Text>
                </View>
              </View>
              {assigned.length > 0 ? (
                <View style={{ gap: 4 }}>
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
                  title="暂时没人找你"
                  description="队友在共享目标里把事情托付给你时，会出现在这里。"
                >
                  <Btn title="去看看目标" variant="ghost" small onPress={() => router.push('/(tabs)/goals')} />
                </EmptyState>
              )}
            </View>

            <View style={{ gap: 10 }}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>一起做的目标</Text>
                <View style={styles.countPill}>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    {sharedGoals.length}
                  </Text>
                </View>
              </View>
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
                  title="还在单打独斗"
                  description="在目标详情里点「管理成员」，拉上伙伴，目标就变成大家的事了。"
                >
                  <Btn title="挑一个目标" variant="ghost" small onPress={() => router.push('/(tabs)/goals')} />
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
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 26, fontWeight: '300', letterSpacing: 1 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionNote: { color: colors.textFaint, fontSize: 11.5 },
  sectionTitle: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', letterSpacing: 0.5 },
  countPill: {
    backgroundColor: colors.bgInput,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
  },
})
