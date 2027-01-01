import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { api, ApiError } from '@/lib/api'
import { datePart, joinDateTime, parseDate, timePart, todayStr } from '@/lib/date'
import { QUADRANT_MAP, WEEKDAY_OPTIONS, quadrantOf } from '@/lib/format'
import { colors, radius } from '@/lib/theme'
import type { Goal, Recurrence, TaskItem, User } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { Btn, ConfirmDialog, Field, Input, Segmented, Sheet, SwitchRow } from './ui'

function isoWeekday(s: string): number {
  const d = parseDate(s)
  return ((d.getDay() + 6) % 7) + 1
}

function membersOf(goal: Goal | undefined, user: User | null): User[] {
  if (goal?.members?.length) return goal.members
  return user ? [user] : []
}

function pickAssignee(goal: Goal | undefined, preferred: string, user: User | null): string {
  const members = membersOf(goal, user)
  if (preferred && members.some((m) => m.id === preferred)) return preferred
  if (user && members.some((m) => m.id === user.id)) return user.id
  return members[0]?.id ?? ''
}

function normalizeWeekdays(days: number[]): string {
  return [...(days || [])].sort((a, b) => a - b).join(',')
}

/** YYYY-MM-DD -> Date（用于日期选择器显示） */
function dateToDate(s: string): Date {
  const d = parseDate(s || todayStr())
  return d
}

/** HH:mm -> Date */
function timeToDate(s: string): Date {
  const [h, m] = (s || '09:00').split(':').map(Number)
  const d = new Date()
  d.setHours(Number.isInteger(h) ? h : 9, Number.isInteger(m) ? m : 0, 0, 0)
  return d
}

interface TaskFormProps {
  mode: 'create' | 'edit'
  task?: TaskItem
  goals: Goal[]
  defaultGoalId?: string
  defaultStageId?: string
  defaultDate?: string
  defaultAssigneeId?: string
  defaultImportant?: boolean
  defaultUrgent?: boolean
  onClose: () => void
  onChanged: () => void | Promise<void>
}

type ConfirmAction = 'rule' | 'endLoop' | 'delete' | null

export function TaskForm({
  mode,
  task,
  goals,
  defaultGoalId,
  defaultStageId,
  defaultDate,
  defaultAssigneeId,
  defaultImportant,
  defaultUrgent,
  onClose,
  onChanged,
}: TaskFormProps) {
  const styles = createStyles()
  const { user, toast } = useApp()
  const initialGoalId = task ? task.goalId : defaultGoalId || goals[0]?.id || ''
  const initialGoal = goals.find((g) => g.id === initialGoalId)
  const initialDue = datePart(task?.dueDate || defaultDate || todayStr())
  const initialRec = task?.recurrence

  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [goalId, setGoalId] = useState(initialGoalId)
  const [stageId, setStageId] = useState(task ? task.stageId : defaultStageId || '')
  const [assigneeId, setAssigneeId] = useState(
    task?.assigneeId ||
      pickAssignee(initialGoal, defaultAssigneeId || user?.id || '', user),
  )
  const [startDate, setStartDate] = useState(datePart(task?.startDate ?? ''))
  const [startTime, setStartTime] = useState(timePart(task?.startDate ?? ''))
  const [dueDate, setDueDate] = useState(initialDue)
  const [dueTime, setDueTime] = useState(timePart(task?.dueDate || ''))
  const [isRecurring, setIsRecurring] = useState(task?.isRecurring ?? false)
  const [important, setImportant] = useState(task?.important ?? defaultImportant ?? true)
  const [urgent, setUrgent] = useState(task?.urgent ?? defaultUrgent ?? false)
  const [freq, setFreq] = useState<Recurrence['freq']>(
    initialRec && initialRec.freq ? initialRec.freq : 'daily',
  )
  const [weekdays, setWeekdays] = useState<number[]>(
    initialRec && initialRec.weekdays && initialRec.weekdays.length
      ? initialRec.weekdays
      : [isoWeekday(initialDue)],
  )
  const [monthDay, setMonthDay] = useState(
    String(initialRec && initialRec.day ? initialRec.day : parseDate(initialDue).getDate()),
  )
  const [useEnd, setUseEnd] = useState(Boolean(initialRec?.endDate))
  const [endDate, setEndDate] = useState(initialRec?.endDate || '')
  const [showStartPicker, setShowStartPicker] = useState<'date' | 'time' | null>(null)
  const [showDuePicker, setShowDuePicker] = useState<'date' | 'time' | null>(null)
  const [showEndDatePicker, setShowEndDatePicker] = useState(false)
  const [pickerGoal, setPickerGoal] = useState(false)
  const [pickerStage, setPickerStage] = useState(false)
  const [pickerAssignee, setPickerAssignee] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)

  const selectedGoal = goals.find((g) => g.id === goalId)
  const stages = selectedGoal?.stages ?? []
  const members = membersOf(selectedGoal, user)
  const loopEnded = mode === 'edit' && task?.isRecurring === true && task?.status === 'ended'
  const schedulingDisabled = loopEnded
  const quadrantKey = quadrantOf(important, urgent)
  const quadrantMeta = QUADRANT_MAP[quadrantKey]

  const onGoalChange = (nextGoalId: string) => {
    setGoalId(nextGoalId)
    setStageId('')
    const g = goals.find((x) => x.id === nextGoalId)
    setAssigneeId((prev) => pickAssignee(g, prev, user))
    setPickerGoal(false)
  }

  const onDueDateChange = (v: string) => {
    setDueDate(v)
    if (v && freq === 'monthly') setMonthDay(String(parseDate(v).getDate()))
  }

  const toggleRecurring = (checked: boolean) => {
    setIsRecurring(checked)
    if (checked) {
      setDueTime('')
      if (!weekdays.length) setWeekdays([isoWeekday(dueDate)])
      if (freq === 'monthly') setMonthDay(String(parseDate(dueDate).getDate()))
    }
  }

  const buildRecurrence = (): Recurrence | null => {
    if (!isRecurring) return null
    return {
      freq,
      weekdays: freq === 'weekly' ? [...weekdays].sort((a, b) => a - b) : [],
      day: freq === 'monthly' ? Number(monthDay) : 0,
      endDate: useEnd ? endDate : '',
    }
  }

  const validate = (): Record<string, string> => {
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 80) errs.title = '请输入 1-80 字的事项标题'
    if (description.length > 300) errs.description = '描述不能超过 300 字'
    if (goalId && stageId && !stages.some((s) => s.id === stageId))
      errs.association = '关联的阶段不存在'
    if (!assigneeId) errs.assignee = '请选择负责人'
    if (!dueDate) errs.dueDate = isRecurring ? '请选择首次日期' : '请选择结束时间'
    else if (
      dueDate < todayStr() &&
      (mode === 'create' || dueDate !== datePart(task?.dueDate || ''))
    )
      errs.dueDate = isRecurring ? '首次日期不能早于今天' : '结束时间不能早于今天'
    if (
      startDate &&
      dueDate &&
      (startDate > dueDate || (startDate === dueDate && startTime && dueTime && startTime > dueTime))
    )
      errs.startDate = isRecurring ? '开始时间不能晚于首次日期' : '开始时间不能晚于结束时间'
    if (isRecurring && !schedulingDisabled) {
      if (freq === 'weekly' && !weekdays.length) errs.recurrence = '请至少选择一个星期'
      if (freq === 'monthly') {
        const n = Number(monthDay)
        if (!Number.isInteger(n) || n < 1 || n > 31) errs.recurrence = '请输入 1-31 之间的日期'
      }
      if (useEnd) {
        if (!endDate) errs.recurrence = '请选择循环结束日期'
        else if (endDate < todayStr()) errs.recurrence = '循环结束日期不能早于今天'
        else if (dueDate && endDate < dueDate) errs.recurrence = '循环结束日期不能早于首次日期'
      }
    }
    return errs
  }

  const scheduleChanged = (): boolean => {
    if (mode !== 'edit' || !task) return false
    const old = task.recurrence
    if (task.isRecurring !== isRecurring) return true
    if (!isRecurring) return false
    if (task.dueDate !== dueDate) return true
    if ((old?.freq || '') !== freq) return true
    if (freq === 'weekly' && normalizeWeekdays(old?.weekdays || []) !== normalizeWeekdays(weekdays))
      return true
    if (freq === 'monthly' && (old?.day || 0) !== Number(monthDay)) return true
    if ((old?.endDate || '') !== (useEnd ? endDate : '')) return true
    return false
  }

  const persist = async () => {
    setBusy(true)
    setFormError('')
    try {
      const payload = {
        goalId,
        stageId,
        title: title.trim(),
        description,
        assigneeId,
        startDate: joinDateTime(startDate, startTime),
        dueDate: joinDateTime(dueDate, isRecurring ? '' : dueTime),
        isRecurring,
        important,
        urgent,
        recurrence: buildRecurrence(),
      }
      if (mode === 'create') {
        await api.createTask(payload)
        toast('事项已创建')
      } else {
        await api.updateTask(task!.id, payload)
        toast('已保存')
      }
      await onChanged()
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (scheduleChanged()) {
      setConfirmAction('rule')
      return
    }
    void persist()
  }

  const doEndLoop = async () => {
    if (!task) return
    setBusy(true)
    setFormError('')
    try {
      await api.endLoop(task.id)
      toast('循环已结束')
      setConfirmAction(null)
      await onChanged()
      onClose()
    } catch (err) {
      setConfirmAction(null)
      setFormError(err instanceof ApiError ? err.message : '操作失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    if (!task) return
    setBusy(true)
    setFormError('')
    try {
      await api.deleteTask(task.id)
      toast('事项已删除')
      setConfirmAction(null)
      await onChanged()
      onClose()
    } catch (err) {
      setConfirmAction(null)
      setFormError(err instanceof ApiError ? err.message : '删除失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const statusNote = useMemo(() => {
    if (mode !== 'edit' || !task) return ''
    if (task.status === 'ended')
      return '这个循环已结束，仅可修改名称、描述、负责人与关联对象。'
    if (task.status === 'done') return '这个事项已完成。'
    if (task.status === 'doing') return '这个事项正在进行中，再点一次勾选框即可完成。'
    return ''
  }, [mode, task])

  return (
    <>
      <Sheet
        visible
        title={mode === 'create' ? '新建事项' : '编辑事项'}
        subtitle={
          mode === 'create'
            ? '事项服务于目标：关联到目标或阶段，临时杂事可建为独立事项'
            : task?.title
        }
        onClose={onClose}
        footer={
          <View style={styles.footRow}>
            {mode === 'edit' && task ? (
              <View style={styles.footLeft}>
                <Btn title="删除" variant="ghost" small onPress={() => setConfirmAction('delete')} disabled={busy} />
                {task.isRecurring && (task.status === 'pending' || task.status === 'doing') ? (
                  <Btn title="结束循环" variant="ghost" small onPress={() => setConfirmAction('endLoop')} disabled={busy} />
                ) : null}
              </View>
            ) : (
              <View style={styles.footLeft} />
            )}
            <View style={styles.footRight}>
              <Btn title="取消" variant="ghost" onPress={onClose} disabled={busy} />
              <Btn
                title={busy ? '保存中…' : mode === 'create' ? '创建事项' : '保存修改'}
                onPress={submit}
                busy={busy}
              />
            </View>
          </View>
        }
      >
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        {statusNote ? <Text style={styles.formNote}>{statusNote}</Text> : null}

        <Field label="标题" required error={errors.title}>
          <Input
            value={title}
            maxLength={100}
            onChangeText={setTitle}
            placeholder="例如：学习从句"
            autoFocus={mode === 'create'}
          />
        </Field>

        <Field label="描述" error={errors.description} hint={`${description.length} / 300`}>
          <Input
            value={description}
            maxLength={320}
            onChangeText={setDescription}
            multiline
            placeholder="补充说明（可选）"
          />
        </Field>

        <Field label="优先级" hint="重要＝值得长期投入；紧急＝需要尽快处理。两项组合决定四象限。">
          <View style={styles.checkRow}>
            <Pressable style={styles.checkLine} onPress={() => setImportant((v) => !v)} disabled={false}>
              <View style={[styles.checkBox, important && styles.checkBoxOn]}>
                {important ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkText}>重要</Text>
            </Pressable>
            <Pressable style={styles.checkLine} onPress={() => setUrgent((v) => !v)}>
              <View style={[styles.checkBox, urgent && styles.checkBoxOn]}>
                {urgent ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkText}>紧急</Text>
            </Pressable>
            <View style={styles.quadrantTag}>
              <Text style={{ color: colors.accent, fontSize: 11 }}>
                {quadrantMeta.label} · {quadrantMeta.hint}
              </Text>
            </View>
          </View>
        </Field>

        <Field label="关联目标（可选）" error={errors.association}>
          <Pressable style={styles.selectBox} onPress={() => setPickerGoal(true)}>
            <Text style={{ color: goalId ? colors.text : colors.textFaint, fontSize: 14 }} numberOfLines={1}>
              {goalId ? selectedGoal?.title || '未知目标' : '不关联（独立事项）'}
            </Text>
            <Text style={{ color: colors.textFaint, fontSize: 12 }}>▾</Text>
          </Pressable>
        </Field>

        {goalId ? (
          <Field label="关联阶段（可选）">
            <Pressable
              style={[styles.selectBox, stages.length === 0 && { opacity: 0.5 }]}
              onPress={() => stages.length > 0 && setPickerStage(true)}
            >
              <Text style={{ color: stageId ? colors.text : colors.textFaint, fontSize: 14 }} numberOfLines={1}>
                {stageId ? stages.find((s) => s.id === stageId)?.title || '' : '直接关联目标（不选阶段）'}
              </Text>
              <Text style={{ color: colors.textFaint, fontSize: 12 }}>▾</Text>
            </Pressable>
          </Field>
        ) : (
          <Text style={styles.fieldHint}>
            独立事项适合马上能做完的临时杂事，不归属任何目标或阶段。与目标相关的事项，建议关联到目标或阶段，完成它才能推动目标前进。
          </Text>
        )}

        {selectedGoal?.status === 'completed' ? (
          <Text style={styles.fieldHint}>
            「{selectedGoal.title}」当前已达成；新增或移入事项后会自动回到进行中。
          </Text>
        ) : null}

        <Field label="负责人" required error={errors.assignee}>
          <Pressable style={styles.selectBox} onPress={() => setPickerAssignee(true)}>
            <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={1}>
              {members.find((m) => m.id === assigneeId)?.nickname || '请选择'}
              {assigneeId && user && assigneeId === user.id ? '（我）' : ''}
            </Text>
            <Text style={{ color: colors.textFaint, fontSize: 12 }}>▾</Text>
          </Pressable>
        </Field>

        <Field
          label={isRecurring ? '首次日期' : '结束时间'}
          required
          error={errors.dueDate || errors.startDate}
          hint={
            isRecurring
              ? '循环事项按日期排期；开始时间可选时分，日期不能晚于首次日期。'
              : '结束时间必填；开始与结束时间均可选时分，开始不能晚于结束。'
          }
        >
          <View style={styles.pickerRow}>
            <Pressable
              style={[styles.selectBox, styles.pickerCell, schedulingDisabled && { opacity: 0.5 }]}
              onPress={() => !schedulingDisabled && setShowStartPicker('date')}
            >
              <Text style={{ color: startDate ? colors.text : colors.textFaint, fontSize: 13.5 }}>
                {startDate ? `开始 ${startDate}` : '开始时间（可选）'}
              </Text>
            </Pressable>
            {startDate ? (
              <Pressable
                style={[styles.selectBox, styles.pickerCell, schedulingDisabled && { opacity: 0.5 }]}
                onPress={() => !schedulingDisabled && setShowStartPicker('time')}
              >
                <Text style={{ color: startTime ? colors.text : colors.textFaint, fontSize: 13.5 }}>
                  {startTime || '时分'}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.pickerRow}>
            <Pressable
              style={[styles.selectBox, styles.pickerCell, schedulingDisabled && { opacity: 0.5 }]}
              onPress={() => !schedulingDisabled && setShowDuePicker('date')}
            >
              <Text style={{ color: colors.text, fontSize: 13.5 }}>
                {isRecurring ? '首次 ' : '结束 '}
                {dueDate || '选择日期'}
              </Text>
            </Pressable>
            {!isRecurring ? (
              <Pressable
                style={[styles.selectBox, styles.pickerCell, schedulingDisabled && { opacity: 0.5 }]}
                onPress={() => !schedulingDisabled && setShowDuePicker('time')}
              >
                <Text style={{ color: dueTime ? colors.text : colors.textFaint, fontSize: 13.5 }}>
                  {dueTime || '时分'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Field>

        <View style={[styles.recurrenceBox, schedulingDisabled && { opacity: 0.6 }]}>
          <SwitchRow
            label="设为循环事项"
            value={isRecurring}
            onChange={toggleRecurring}
            disabled={schedulingDisabled}
          />
          {isRecurring ? (
            <View style={{ gap: 12 }}>
              <Segmented
                options={[
                  { value: 'daily', label: '每天' },
                  { value: 'weekly', label: '每周' },
                  { value: 'monthly', label: '每月' },
                ]}
                value={freq}
                onChange={setFreq}
                disabled={schedulingDisabled}
              />
              {freq === 'weekly' ? (
                <View style={styles.weekdayRow}>
                  {WEEKDAY_OPTIONS.map((w) => {
                    const active = weekdays.includes(w.value)
                    return (
                      <Pressable
                        key={w.value}
                        onPress={() =>
                          setWeekdays((prev) =>
                            prev.includes(w.value)
                              ? prev.filter((x) => x !== w.value)
                              : [...prev, w.value].sort((a, b) => a - b),
                          )
                        }
                        disabled={schedulingDisabled}
                        style={[styles.weekdayChip, active && styles.weekdayChipActive]}
                      >
                        <Text style={{ color: active ? '#FFFFFF' : colors.textMuted, fontSize: 12 }}>
                          {w.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              ) : null}
              {freq === 'monthly' ? (
                <View style={styles.monthRow}>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>每月</Text>
                  <Input
                    value={monthDay}
                    keyboardType="number-pad"
                    maxLength={2}
                    onChangeText={setMonthDay}
                    style={{ width: 64, paddingVertical: 7, textAlign: 'center' }}
                  />
                  <Text style={{ color: colors.textFaint, fontSize: 12 }}>日（当月没有该日时取当月最后一天）</Text>
                </View>
              ) : null}
              <SwitchRow
                label="设置循环结束日期（可选）"
                value={useEnd}
                onChange={setUseEnd}
                disabled={schedulingDisabled}
              />
              {useEnd ? (
                <Pressable
                  style={styles.selectBox}
                  onPress={() => !schedulingDisabled && setShowEndDatePicker(true)}
                >
                  <Text style={{ color: endDate ? colors.text : colors.textFaint, fontSize: 13.5 }}>
                    {endDate || '选择结束日期'}
                  </Text>
                </Pressable>
              ) : null}
              {errors.recurrence ? (
                <Text style={{ color: colors.danger, fontSize: 12 }}>{errors.recurrence}</Text>
              ) : null}
              <Text style={styles.fieldHint}>
                {freq === 'daily'
                  ? '每天生成一期，完成后自动推进到下一期。'
                  : freq === 'weekly'
                    ? '在选中的星期生成每一期。'
                    : '每月在指定日期生成每一期。'}
                完成当天可撤销，逾期未完成的期不会补生成。
              </Text>
            </View>
          ) : null}
        </View>
      </Sheet>

      {/* 目标选择 */}
      <OptionSheet
        visible={pickerGoal}
        title="选择关联目标"
        options={[
          { value: '', label: '不关联（独立事项）' },
          ...goals.map((g) => ({ value: g.id, label: g.title })),
        ]}
        value={goalId}
        onSelect={(v) => onGoalChange(v)}
        onClose={() => setPickerGoal(false)}
      />
      <OptionSheet
        visible={pickerStage}
        title="选择关联阶段"
        options={[
          { value: '', label: '直接关联目标（不选阶段）' },
          ...stages.map((s) => ({ value: s.id, label: s.title })),
        ]}
        value={stageId}
        onSelect={(v) => {
          setStageId(v)
          setPickerStage(false)
        }}
        onClose={() => setPickerStage(false)}
      />
      <OptionSheet
        visible={pickerAssignee}
        title="选择负责人"
        options={members.map((m) => ({
          value: m.id,
          label: `${m.nickname}${user && m.id === user.id ? '（我）' : ''}`,
        }))}
        value={assigneeId}
        onSelect={(v) => {
          setAssigneeId(v)
          setPickerAssignee(false)
        }}
        onClose={() => setPickerAssignee(false)}
      />

      {/* 日期/时间选择器（原生弹窗） */}
      {showStartPicker ? (
        <NativePicker
          mode={showStartPicker}
          value={showStartPicker === 'date' ? dateToDate(startDate || dueDate || todayStr()) : timeToDate(startTime)}
          onChange={(iso) => {
            if (showStartPicker === 'date') setStartDate(iso)
            else setStartTime(iso)
            setShowStartPicker(null)
          }}
          onCancel={() => setShowStartPicker(null)}
        />
      ) : null}
      {showDuePicker ? (
        <NativePicker
          mode={showDuePicker}
          value={showDuePicker === 'date' ? dateToDate(dueDate || todayStr()) : timeToDate(dueTime)}
          onChange={(iso) => {
            if (showDuePicker === 'date') onDueDateChange(iso)
            else setDueTime(iso)
            setShowDuePicker(null)
          }}
          onCancel={() => setShowDuePicker(null)}
        />
      ) : null}
      {showEndDatePicker ? (
        <NativePicker
          mode="date"
          value={dateToDate(endDate || todayStr())}
          onChange={(iso) => {
            setEndDate(iso)
            setShowEndDatePicker(false)
          }}
          onCancel={() => setShowEndDatePicker(false)}
        />
      ) : null}

      {confirmAction === 'rule' ? (
        <ConfirmDialog
          visible
          title="修改循环规则？"
          message="修改循环规则或首次日期后，当前未完成的一期将按新规则重新开始计算，已完成的历史记录会保留。"
          confirmLabel="确认修改"
          busy={busy}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => {
            setConfirmAction(null)
            void persist()
          }}
        />
      ) : null}
      {confirmAction === 'endLoop' ? (
        <ConfirmDialog
          visible
          title="结束这个循环？"
          message="结束后不再生成新的周期，已完成的历史记录会保留。"
          confirmLabel="结束循环"
          danger
          busy={busy}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void doEndLoop()}
        />
      ) : null}
      {confirmAction === 'delete' ? (
        <ConfirmDialog
          visible
          title="删除这个事项？"
          message={
            task?.isRecurring
              ? '删除后，该循环事项及其全部历史记录将一并删除，且无法恢复。'
              : '删除后无法恢复，确定要删除吗？'
          }
          confirmLabel="删除"
          danger
          busy={busy}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void doDelete()}
        />
      ) : null}
    </>
  )
}

/** 通用选项底部弹层（替代 select） */
export function OptionSheet({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean
  title: string
  options: { value: string; label: string }[]
  value: string
  onSelect: (v: string) => void
  onClose: () => void
}) {
  const styles = createStyles()
  if (!visible) return null
  return (
    <Sheet visible title={title} onClose={onClose} maxHeight="70%">
      <View style={{ gap: 4 }}>
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <Pressable
              key={opt.value || '__none__'}
              onPress={() => onSelect(opt.value)}
              style={[styles.optionRow, active && styles.optionRowActive]}
            >
              <Text style={{ color: active ? colors.text : colors.textSecondary, fontSize: 14, flex: 1 }} numberOfLines={2}>
                {opt.label}
              </Text>
              {active ? <Text style={{ color: colors.accent, fontWeight: '700' }}>✓</Text> : null}
            </Pressable>
          )
        })}
      </View>
    </Sheet>
  )
}

/**
 * 原生日期/时间选择器封装：
 * Android 直接弹系统对话框；iOS 在底部弹层内展示滚轮。
 */
function NativePicker({
  mode,
  value,
  timeValue,
  onChange,
  onCancel,
}: {
  mode: 'date' | 'time'
  value: Date
  timeValue?: string
  onChange: (value: string) => void
  onCancel: () => void
}) {
  const styles = createStyles()
  const [temp, setTemp] = useState(value)
  if (process.env.EXPO_OS === 'android') {
    return (
      <DateTimePicker
        value={value}
        mode={mode}
        is24Hour
        onChange={(_, selected) => {
          if (!selected) {
            onCancel()
            return
          }
          if (mode === 'date') {
            const y = selected.getFullYear()
            const m = String(selected.getMonth() + 1).padStart(2, '0')
            const d = String(selected.getDate()).padStart(2, '0')
            onChange(`${y}-${m}-${d}`)
          } else {
            onChange(
              `${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}`,
            )
          }
        }}
      />
    )
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <Sheet
      visible
      title={mode === 'date' ? '选择日期' : '选择时间'}
      onClose={onCancel}
      footer={
        <View style={styles.footRight}>
          <Btn title="取消" variant="ghost" onPress={onCancel} />
          <Btn
            title="确定"
            onPress={() => {
              if (mode === 'date') {
                const y = temp.getFullYear()
                const m = String(temp.getMonth() + 1).padStart(2, '0')
                const d = String(temp.getDate()).padStart(2, '0')
                onChange(`${y}-${m}-${d}`)
              } else {
                onChange(`${pad(temp.getHours())}:${pad(temp.getMinutes())}`)
              }
            }}
          />
        </View>
      }
    >
      <DateTimePicker
        value={value}
        mode={mode}
        is24Hour
        display="spinner"
        themeVariant="dark"
        onChange={(_, selected) => {
          if (selected) setTemp(selected)
        }}
      />
    </Sheet>
  )
}

const createStyles = () => StyleSheet.create({
  footRow: { flexDirection: 'row', alignItems: 'center' },
  footLeft: { flexDirection: 'row', gap: 8, flex: 1 },
  footRight: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  formError: {
    color: colors.danger,
    fontSize: 13,
    backgroundColor: colors.dangerSoft,
    padding: 10,
    borderRadius: radius.sm,
  },
  formNote: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  checkLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkMark: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  checkText: { color: colors.text, fontSize: 13.5 },
  quadrantTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: colors.accentSoft,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerRow: { flexDirection: 'row', gap: 8 },
  pickerCell: { flex: 1 },
  pickerSpacing: { flex: 1 },
  recurrenceBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  weekdayRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  weekdayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weekdayChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fieldHint: { color: colors.textFaint, fontSize: 11.5, lineHeight: 16 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  optionRowActive: { backgroundColor: colors.accentSoft },
})
