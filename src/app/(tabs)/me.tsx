import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Stack } from 'expo-router'
import * as Application from 'expo-application'
import { api, ApiError } from '@/lib/api'
import { formatYMD, localDateOfISO } from '@/lib/date'
import { syncDailySummary, ensureNotificationPermission, syncTaskReminders } from '@/lib/notifications'
import { getApiBaseUrl, DEFAULT_API_BASE_URL } from '@/lib/config'
import { colors, radius } from '@/lib/theme'
import type { ThemeMode } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Avatar, Btn, ConfirmDialog, Field, Input, Segmented, Sheet, SwitchRow } from '@/components/ui'
import { ServerIcon } from '@/components/icons'

export default function MePage() {
  const {
    user,
    goals,
    setUser,
    refreshAll,
    logout,
    toast,
    notifSettings,
    updateNotifSettings,
    themeMode,
    setTheme,
    allowTextSelection,
    setAllowTextSelection,
  } = useApp()
  const [nickname, setNickname] = useState(user?.nickname || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [serverOpen, setServerOpen] = useState(false)
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl())
  const [serverError, setServerError] = useState('')
  const [savingServer, setSavingServer] = useState(false)
  const [showTimePicker, setShowTimePicker] = useState(false)

  useEffect(() => {
    if (user) setNickname(user.nickname)
  }, [user])

  if (!user) return null

  const allTasks = goals.flatMap((g) => g.tasks || [])
  const myPending = allTasks.filter(
    (t) => t.assigneeId === user.id && (t.status === 'pending' || t.status === 'doing'),
  ).length
  const myShared = goals.filter((g) => g.creatorId === user.id && g.shared).length
  const trimmed = nickname.trim()
  const changed = trimmed !== user.nickname
  const joined = user.createdAt ? localDateOfISO(user.createdAt) : ''

  const saveNickname = async () => {
    if (trimmed.length < 2 || trimmed.length > 20) {
      setError('请输入 2-20 字的昵称')
      return
    }
    if (!changed) return
    setSaving(true)
    setError('')
    try {
      const res = await api.updateMe({ nickname: trimmed })
      setUser(res.user)
      setNickname(res.user.nickname)
      toast('昵称已更新')
      await refreshAll()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  const pad = (n: number) => String(n).padStart(2, '0')

  const toggleTaskReminders = async (v: boolean) => {
    if (v) {
      const granted = await ensureNotificationPermission()
      if (!granted) {
        toast('未获得通知权限，请到系统设置中开启', 'error')
        return
      }
    }
    const next = { ...notifSettings, taskReminders: v }
    await updateNotifSettings(next)
    await syncTaskRemindersSafe(next)
    toast(v ? '事项提醒已开启' : '事项提醒已关闭')
  }

  const toggleDailySummary = async (v: boolean) => {
    if (v) {
      const granted = await ensureNotificationPermission()
      if (!granted) {
        toast('未获得通知权限，请到系统设置中开启', 'error')
        return
      }
    }
    const next = { ...notifSettings, dailySummary: v }
    await updateNotifSettings(next)
    await syncDailySummary(next)
    toast(v ? '每日提醒已开启' : '每日提醒已关闭')
  }

  const syncTaskRemindersSafe = async (settings = notifSettings) => {
    const tasks = goals.flatMap((g) => g.tasks || [])
    await syncTaskReminders(tasks, settings)
  }

  const saveServer = async () => {
    const value = serverUrl.trim().replace(/\/+$/, '')
    if (value && !/^https?:\/\//.test(value)) {
      setServerError('地址需以 http:// 或 https:// 开头')
      return
    }
    setSavingServer(true)
    setServerError('')
    try {
      const { saveServerUrl } = await import('@/lib/storage')
      await saveServerUrl(value)
      setServerOpen(false)
      toast('服务器地址已保存，请重新登录')
      await logout()
    } catch {
      setServerError('保存失败，请重试')
    } finally {
      setSavingServer(false)
    }
  }

  const usingCustomServer = getApiBaseUrl() !== DEFAULT_API_BASE_URL

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>个人中心</Text>
            <Text style={styles.title}>我的</Text>
            <Text style={styles.subtitle}>管理昵称与账号，查看自己的参与情况。</Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 40 }}
        >
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={user.nickname} size={46} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
                  {user.nickname}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12.5 }} selectable={allowTextSelection}>
                  {user.email}
                </Text>
                {joined ? (
                  <Text style={{ color: colors.textFaint, fontSize: 11 }}>
                    注册于 {formatYMD(joined)}
                  </Text>
                ) : null}
              </View>
            </View>

            <Field
              label="昵称"
              error={error}
              hint={error ? undefined : '昵称会显示在团队成员、负责人和完成记录中。'}
            >
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Input value={nickname} maxLength={30} onChangeText={setNickname} placeholder="2-20 个字" />
                </View>
                <Btn
                  title={saving ? '保存中…' : '保存'}
                  onPress={saveNickname}
                  disabled={saving || !changed}
                  small
                />
              </View>
            </Field>
          </View>

          <Text style={styles.syncNote}>使用同一账号在任意设备登录即可同步。</Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>我的参与</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{goals.length}</Text>
                <Text style={styles.statLabel}>参与目标</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{myPending}</Text>
                <Text style={styles.statLabel}>我负责的待完成</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{myShared}</Text>
                <Text style={styles.statLabel}>我创建的共享</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>提醒</Text>
            <SwitchRow
              label="事项到点提醒"
              hint="未来 48 小时内到点的事项会发系统通知，应用在后台或被关闭时同样送达。"
              value={notifSettings.taskReminders}
              onChange={(v) => void toggleTaskReminders(v)}
            />
            <View style={styles.divider} />
            <SwitchRow
              label="每日待办提醒"
              hint="每天固定时间提醒你查看今天要做的事。"
              value={notifSettings.dailySummary}
              onChange={(v) => void toggleDailySummary(v)}
            />
            {notifSettings.dailySummary ? (
              <Pressable style={styles.timeBtn} onPress={() => setShowTimePicker(true)}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  提醒时间：{notifSettings.dailyTime}
                </Text>
                <Text style={{ color: colors.textFaint, fontSize: 12 }}>修改</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>外观与通用</Text>
            <Field label="主题" hint="默认浅色；切换后立即生效。">
              <Segmented
                options={[
                  { value: 'light', label: '浅色' },
                  { value: 'dark', label: '深色' },
                ]}
                value={themeMode}
                onChange={(v) => void setTheme(v as ThemeMode)}
              />
            </Field>
            <View style={styles.divider} />
            <SwitchRow
              label="允许在应用内选中并复制文本"
              hint="默认关闭，避免点击时误选；打开后可长按选中界面文字并复制。"
              value={allowTextSelection}
              onChange={(v) => void setAllowTextSelection(v)}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>服务器</Text>
            <Pressable style={styles.timeBtn} onPress={() => setServerOpen(true)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <ServerIcon size={16} color={colors.textMuted} />
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, flexShrink: 1 }} numberOfLines={1} selectable={allowTextSelection}>
                  {getApiBaseUrl()}
                </Text>
              </View>
              {usingCustomServer ? (
                <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.warnSoft }}>
                  <Text style={{ color: colors.warn, fontSize: 10 }}>自定义</Text>
                </View>
              ) : null}
            </Pressable>
            <Text style={{ color: colors.textFaint, fontSize: 11, lineHeight: 16 }}>
              对接私有化部署的 zhidao-serverless 后端时，在这里填入自建服务地址；默认使用 .env 配置的官方地址。修改后会退出登录以重新连接。
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>账号操作</Text>
            <Text style={{ color: colors.textFaint, fontSize: 11.5, lineHeight: 16 }}>
              退出后会清除本机登录状态，需要重新登录才能继续同步数据。云端数据不受影响。
            </Text>
            <Btn
              title="退出登录"
              variant="ghost"
              block
              onPress={() => setLogoutOpen(true)}
            />
          </View>

          <Text style={styles.version}>
            {Application.nativeApplicationVersion ? `v${Application.nativeApplicationVersion}` : ''}
          </Text>
        </ScrollView>
      </View>

      <ConfirmDialog
        visible={logoutOpen}
        title="退出登录？"
        message="退出后会清除本机登录状态，需要重新登录才能继续同步数据。云端数据不受影响。"
        confirmLabel="退出登录"
        danger
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false)
          void logout()
        }}
      />

      <Sheet
        visible={serverOpen}
        title="服务器地址"
        subtitle="留空恢复默认（.env 中配置的地址）"
        onClose={() => setServerOpen(false)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Btn title="取消" variant="ghost" onPress={() => setServerOpen(false)} disabled={savingServer} />
            <Btn
              title={savingServer ? '保存中…' : '保存并重新登录'}
              onPress={saveServer}
              busy={savingServer}
            />
          </View>
        }
      >
        {serverError ? <Text style={{ color: colors.danger, fontSize: 12.5 }}>{serverError}</Text> : null}
        <Field label="API 基础地址" hint={`默认：${DEFAULT_API_BASE_URL}`}>
          <Input
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            keyboardType="url"
            placeholder={DEFAULT_API_BASE_URL}
          />
        </Field>
      </Sheet>

      {showTimePicker ? (
        <DateTimePicker
          value={(() => {
            const { hour, minute } = splitHm(notifSettings.dailyTime)
            const d = new Date()
            d.setHours(hour, minute, 0, 0)
            return d
          })()}
          mode="time"
          is24Hour
          onValueChange={(_, selected) => {
            setShowTimePicker(false)
            void (async () => {
              const next = {
                ...notifSettings,
                dailyTime: `${pad(selected.getHours())}:${pad(selected.getMinutes())}`,
              }
              await updateNotifSettings(next)
              await syncDailySummary(next)
              toast('提醒时间已更新')
            })()
          }}
          onDismiss={() => setShowTimePicker(false)}
        />
      ) : null}
    </>
  )
}

function splitHm(hm: string): { hour: number; minute: number } {
  const [h, m] = hm.split(':').map(Number)
  return {
    hour: Number.isInteger(h) && h >= 0 && h <= 23 ? h : 9,
    minute: Number.isInteger(m) && m >= 0 && m <= 59 ? m : 0,
  }
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  header: { padding: 16, paddingBottom: 10 },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { color: colors.textMuted, fontSize: 12.5, marginTop: 3 },
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    gap: 12,
  },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statItem: {
    flex: 1,
    backgroundColor: colors.bgInput,
    borderRadius: radius.sm,
    padding: 10,
    gap: 2,
  },
  statNum: { color: colors.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.textMuted, fontSize: 10.5 },
  divider: { height: 1, backgroundColor: colors.border },
  syncNote: { color: colors.textFaint, fontSize: 11.5, marginTop: -4 },
  timeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgInput,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  version: {
    color: colors.textFaint,
    fontSize: 10,
    textAlign: 'right',
    opacity: 0.6,
  },
})
