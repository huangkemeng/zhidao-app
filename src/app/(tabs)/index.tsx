import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError } from '@/lib/api'
import { formatFull, formatMD, todayStr } from '@/lib/date'
import { sortTasks } from '@/lib/format'
import { syncTaskReminders } from '@/lib/notifications'
import { colors } from '@/lib/theme'
import type { TaskItem, TodayResp } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { TaskRow } from '@/components/task-row'
import { TaskForm } from '@/components/task-form'
import { GuideCard } from '@/components/guide-card'
import { Btn, EmptyState, ErrorBlock, Segmented, Spinner } from '@/components/ui'
import { ChevronDownIcon, ChevronRightIcon, ClockIcon } from '@/components/icons'

export default function TodayPage() {
  const styles = createStyles()
  const insets = useSafeAreaInsets()
  const { goals, dataVersion, refreshAll, toast, notifyError, notifSettings } = useApp()
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const [data, setData] = useState<TodayResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<TaskItem | null>(null)
  const [completedOpen, setCompletedOpen] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .today(scope)
      .then((res) => {
        if (cancelled) return
        setData(res)
        // 同步系统级到点提醒（后台与杀进程后由系统送达）
        void syncTaskReminders([...res.overdue, ...res.today, ...res.completed], notifSettings)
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
  }, [scope, dataVersion, notifSettings])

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

  const openGoal = useCallback((goalId: string) => {
    router.push(`/goal/${goalId}`)
  }, [])

  const overdue = sortTasks(data?.overdue || [])
  const todayItems = sortTasks(data?.today || [])
  const completed = sortTasks(data?.completed || [])
  const dateLabel = formatFull(data?.date || todayStr())

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title}>今天</Text>
            <Text style={styles.subtitle}>{dateLabel}</Text>
          </View>
          <Btn title="记一件事" onPress={() => setCreateOpen(true)} small />
        </View>

        <GuideCard />

        <View style={styles.scopeRow}>
          <Segmented
            options={[
              { value: 'mine', label: '我的' },
              { value: 'all', label: '大家的' },
            ]}
            value={scope}
            onChange={setScope}
          />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, overdue.length > 0 ? { color: colors.danger } : { color: colors.textFaint }]}>
              {overdue.length}
            </Text>
            <Text style={styles.statLabel}>等着补</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, { color: colors.text }]}>{todayItems.length}</Text>
            <Text style={styles.statLabel}>今天做</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNum, { color: colors.ok }]}>{completed.length}</Text>
            <Text style={styles.statLabel}>已完成</Text>
          </View>
        </View>

        {error && !data ? (
          <ErrorBlock message={error} onRetry={() => void refreshAll()} />
        ) : loading && !data ? (
          <Spinner label="正在整理今天的事项…" />
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 18, paddingBottom: 40 }}
          >
            {overdue.length > 0 ? (
              <Section
                markColor={colors.danger}
                markIcon={<ClockIcon size={13} color={colors.danger} />}
                title="先补这些"
                count={overdue.length}
              >
                {overdue.map((t) => (
                  <TaskRow
                    key={t.key || t.id}
                    task={t}
                    onToggle={toggleTask}
                    onEdit={setEditing}
                    onOpenGoal={openGoal}
                  />
                ))}
              </Section>
            ) : null}

            <Section
              markColor={colors.accent}
              title="今天做"
              count={todayItems.length}
            >
              {todayItems.length > 0 ? (
                todayItems.map((t) => (
                  <TaskRow
                    key={t.key || t.id}
                    task={t}
                    onToggle={toggleTask}
                    onEdit={setEditing}
                    onOpenGoal={openGoal}
                  />
                ))
              ) : (
                <EmptyState
                  title={overdue.length > 0 ? '今天没有新安排' : '今天还很空'}
                  description={
                    overdue.length > 0
                      ? '先把上面欠的补上，或者从目标里挑一小步。'
                      : '从目标里挑一小步，或者随手记一件要做的事。'
                  }
                >
                  <Btn title="记一件事" onPress={() => setCreateOpen(true)} small />
                  <Btn title="看看目标" variant="ghost" small onPress={() => router.push('/(tabs)/goals')} />
                </EmptyState>
              )}
            </Section>

            <Section
              markColor={colors.ok}
              title="做完了"
              count={completed.length}
              collapsible
              open={completedOpen}
              onToggle={() => setCompletedOpen((v) => !v)}
            >
              {completed.length > 0 ? (
                completed.map((t) => (
                  <TaskRow
                    key={t.key || t.id}
                    task={t}
                    onToggle={toggleTask}
                    onEdit={setEditing}
                    onOpenGoal={openGoal}
                  />
                ))
              ) : (
                <Text style={styles.mutedLine}>完成一件，它就会来这里等你回头看。</Text>
              )}
            </Section>
          </ScrollView>
        )}
      </View>

      {createOpen ? (
        <TaskForm
          mode="create"
          goals={goals}
          defaultDate={todayStr()}
          onClose={() => setCreateOpen(false)}
          onChanged={refreshAll}
        />
      ) : null}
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

function Section({
  title,
  count,
  note,
  markColor,
  markIcon,
  collapsible,
  open,
  onToggle,
  children,
}: {
  markColor: string
  title: string
  count: number
  note?: string
  markIcon?: React.ReactNode
  collapsible?: boolean
  open?: boolean
  onToggle?: () => void
  children: React.ReactNode
}) {
  const styles = createStyles()
  return (
    <View style={{ gap: 10 }}>
      <Pressable
        onPress={collapsible ? onToggle : undefined}
        style={styles.sectionHead}
        disabled={!collapsible}
      >
        <View style={[styles.mark, { backgroundColor: `${markColor}2E` }]}>
          {markIcon ? (
            markIcon
          ) : collapsible ? (
            open ? (
              <ChevronDownIcon size={13} color={markColor} />
            ) : (
              <ChevronRightIcon size={13} color={markColor} />
            )
          ) : (
            <View style={[styles.markDot, { backgroundColor: markColor }]} />
          )}
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={[styles.countPill, { backgroundColor: `${markColor}22` }]}>
          <Text style={{ color: markColor, fontSize: 11, fontWeight: '700' }}>{count}</Text>
        </View>
        {note ? (
          <Text style={[styles.sectionNote, { flex: 1 }]} numberOfLines={1}>
            {note}
          </Text>
        ) : null}
      </Pressable>
      {open !== false ? <View style={{ gap: 8 }}>{children}</View> : null}
    </View>
  )
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 26, fontWeight: '300', letterSpacing: 1 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  scopeRow: { paddingHorizontal: 16, paddingBottom: 10 },
  statsRow: {
    flexDirection: 'row',
    gap: 0,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    gap: 2,
  },
  statLabel: { color: colors.textMuted, fontSize: 11.5 },
  statNum: { color: colors.text, fontSize: 24, fontWeight: '300', fontVariant: ['tabular-nums'] },
  statHint: { color: colors.textFaint, fontSize: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 20, marginBottom: 4 },
  mark: {
    width: 18,
    height: 18,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markDot: { width: 5, height: 5, borderRadius: 3 },
  sectionTitle: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', letterSpacing: 0.5 },
  countPill: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  sectionNote: { color: colors.textFaint, fontSize: 11 },
  mutedLine: { color: colors.textFaint, fontSize: 12.5, padding: 8 },
})
