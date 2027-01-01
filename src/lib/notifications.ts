import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { datePart, splitHM, todayStr } from './date'
import type { TaskItem } from './types'
import type { NotifSettings } from './storage'

const ANDROID_CHANNEL_ID = 'zhidao-reminders'
/** 事项到点提醒的标识前缀，用于重排前清理旧通知 */
const TASK_ID_PREFIX = 'task-remind-'
const DAILY_ID = 'daily-summary'
/** 本地通知数量上限，避免刷爆系统通知中心 */
const MAX_SCHEDULED = 40

export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
}

/** 监听通知点击，跳回今日页 */
export function addNotificationResponseListener() {
  return Notifications.addNotificationResponseReceivedListener(() => {
    router.navigate('/(tabs)')
  })
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) return false
  const req = await Notifications.requestPermissionsAsync()
  return req.granted
}

/**
 * Android 14+ 默认拒绝精确闹钟，而到点提醒需要它。
 * 已授权（或低版本系统）时静默返回 true；未授权时请求一次。
 */
async function ensureExactAlarmIfNeeded(): Promise<boolean> {
  if (process.env.EXPO_OS !== 'android') return true
  try {
    const status = await Notifications.getExactAlarmPermissionsAsync()
    if (status.granted) return true
    if (!status.canAskAgain) return false
    const req = await Notifications.requestExactAlarmPermissionsAsync()
    return req.granted
  } catch {
    // 未声明权限或平台不支持时按可用处理，让系统自行降级
    return true
  }
}

async function ensureAndroidChannel() {
  if (process.env.EXPO_OS !== 'android') return
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: '事项提醒',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#5E6AD2',
  })
}

function contentOf(task: TaskItem): { title: string; body: string } {
  const path = task.goalId ? `${task.goalTitle}${task.stageTitle ? ` / ${task.stageTitle}` : ''}` : '独立事项'
  return {
    title: `事项到点：${task.title}`,
    body: `${path}${task.assigneeName ? ` · 负责人 ${task.assigneeName}` : ''}`,
  }
}

/** 取消全部已排期的事项提醒与每日提醒 */
async function cancelScheduled(prefixes: string[]) {
  const pending = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(
    pending
      .filter((n) => prefixes.some((p) => n.identifier.startsWith(p)))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  )
}

/**
 * 按设置重排每日提醒（每天固定时间提醒查看今日事项）。
 * 本地通知由系统在应用后台/被杀掉时照常送达。
 */
export async function syncDailySummary(settings: NotifSettings) {
  await ensureAndroidChannel()
  await cancelScheduled([DAILY_ID])
  if (!settings.dailySummary) return
  const granted = await ensureNotificationPermission()
  if (!granted) return
  const alarmOk = await ensureExactAlarmIfNeeded()
  if (!alarmOk) return
  const { hour, minute } = splitHM(settings.dailyTime)
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: {
      title: '知到 · 今日待办',
      body: '打开知到，看看今天要做的事。先完成最重要的一件。',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      channelId: ANDROID_CHANNEL_ID,
      hour,
      minute,
    },
  })
}

/**
 * 同步「事项到点提醒」：清理旧排期后，把未来 48 小时内到点、仍未完成的
 * 事项排成系统本地通知（后台与杀进程后同样生效）。
 */
export async function syncTaskReminders(tasks: TaskItem[], settings: NotifSettings) {
  await ensureAndroidChannel()
  await cancelScheduled([TASK_ID_PREFIX])
  if (!settings.taskReminders) return
  const granted = await ensureNotificationPermission()
  if (!granted) return
  const alarmOk = await ensureExactAlarmIfNeeded()
  if (!alarmOk) return

  const today = todayStr()
  const horizon = new Date()
  horizon.setDate(horizon.getDate() + 2)
  const horizonStr = `${horizon.getFullYear()}-${String(horizon.getMonth() + 1).padStart(2, '0')}-${String(horizon.getDate()).padStart(2, '0')}`

  const open = tasks.filter((t) => t.status === 'pending' || t.status === 'doing')
  const scheduled: Promise<unknown>[] = []
  for (const task of open) {
    if (scheduled.length >= MAX_SCHEDULED) break
    const due = task.dueDate
    if (!due) continue
    const tmIndex = due.indexOf('T')
    if (tmIndex < 0) continue
    const day = datePart(due)
    if (day < today || day > horizonStr) continue
    const [h, m] = due.slice(tmIndex + 1, tmIndex + 6).split(':').map(Number)
    if (!Number.isInteger(h) || !Number.isInteger(m)) continue
    const dueDate = new Date()
    dueDate.setFullYear(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)))
    dueDate.setHours(h, m, 0, 0)
    if (dueDate.getTime() <= Date.now()) continue
    const { title, body } = contentOf(task)
    scheduled.push(
      Notifications.scheduleNotificationAsync({
        identifier: `${TASK_ID_PREFIX}${task.key || task.id}`,
        content: { title, body, sound: 'default' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          channelId: ANDROID_CHANNEL_ID,
          date: dueDate,
        },
      }),
    )
  }
  await Promise.all(scheduled)
}
