import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Stack } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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
  const insets = useSafeAreaInsets()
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
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title}>你</Text>
            <Text style={styles.subtitle}>账号与偏好都在这里</Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 16, paddingBottom: 40 }}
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
                    {formatYMD(joined)} 来的
                  </Text>
                ) : null}
              </View>
            </View>

            <Field
              label="昵称"
              error={error}
              hint={error ? undefined : '大家怎么叫你'}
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

          <View style={styles.card}>
            <Text style={styles.cardTitle}>走到哪儿了</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{goals.length}</Text>
                <Text style={styles.statLabel}>在意的目标</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{myPending}</Text>
                <Text style={styles.statLabel}>手上的事</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{myShared}</Text>
                <Text style={styles.statLabel}>一起做的</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>提醒</Text>
            <SwitchRow
              label="到点叫我"
              hint="快到点的事会提醒你，应用在后台也照常。"
              value={notifSettings.taskReminders}
              onChange={(v) => void toggleTaskReminders(v)}
            />
            <View style={styles.divider} />
            <SwitchRow
              label="每天叫一次"
              hint="固定时间，问问你今天打算做什么。"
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
            <Text style={styles.cardTitle}>外观</Text>
            <Field label="主题">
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
              label="允许选中文字复制"
              hint="关着的时候不容易误触；想要复制时再打开。"
              value={allowTextSelection}
              onChange={(v) => void setAllowTextSelection(v)}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>数据在哪儿</Text>
            <Pressable style={styles.timeBtn} onPress={() => setServerOpen(true)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <ServerIcon size={16} color={colors.textMuted} />
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, flexShrink: 1 }} numberOfLines={1} selectable={allowTextSelection}>
                  {getApiBaseUrl() || '还没配置，点这里填写'}
                </Text>
              </View>
              {usingCustomServer ? (
                <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.warnSoft }}>
                  <Text style={{ color: colors.warn, fontSize: 10 }}>自定义</Text>
                </View>
              ) : null}
            </Pressable>
            <Text style={{ color: colors.textFaint, fontSize: 11.5, lineHeight: 17 }}>
              自建了后端的话，把地址填在这里；改完需要重新登录一次。
            </Text>
          </View>

          <View style={styles.card}>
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
        title="要走了？"
        message="本机的登录状态会被清除，云端的事还在原处，随时回来。"
        confirmLabel="退出"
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
        subtitle="留空则清除应用内地址，回到 .env 配置的默认值"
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
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  eyebrow: { color: colors.textFaint, fontSize: 11.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 26, fontWeight: '300', letterSpacing: 1 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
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
