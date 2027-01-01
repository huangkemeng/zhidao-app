import { useState } from 'react'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Text, View } from 'react-native'
import { api, ApiError } from '@/lib/api'
import { datePart, joinDateTime, timePart, todayStr } from '@/lib/date'
import { colors } from '@/lib/theme'
import type { Goal, Stage } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input, Sheet, SwitchRow } from './ui'

interface GoalFormProps {
  mode: 'create' | 'edit'
  goal?: Goal
  onClose: () => void
  onSaved: (goal: Goal) => void
}

export function GoalForm({ mode, goal, onClose, onSaved }: GoalFormProps) {
  const { toast } = useApp()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [useDue, setUseDue] = useState(Boolean(goal?.dueDate))
  const [dueDate, setDueDate] = useState(goal?.dueDate || todayStr())
  const [showPicker, setShowPicker] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 50) errs.title = '请输入 1-50 字的目标标题'
    if (description.length > 500) errs.description = '描述不能超过 500 字'
    if (useDue) {
      if (!dueDate) errs.dueDate = '请选择达成时间'
      else if (dueDate < todayStr()) errs.dueDate = '达成时间不能早于今天'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const body = { title: trimmed, description, dueDate: useDue ? dueDate : '' }
      const res =
        mode === 'create' && !goal ? await api.createGoal(body) : await api.updateGoal(goal!.id, body)
      toast(mode === 'create' ? '目标已创建' : '已保存')
      onSaved(res.goal)
      onClose()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : '保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Sheet
        visible
        title={mode === 'create' ? '新建目标' : '编辑目标'}
        subtitle="目标是你想长期达成的结果，不循环，只需设定一个达成时间即可"
        onClose={onClose}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Btn title="取消" variant="ghost" onPress={onClose} disabled={busy} />
            <Btn
              title={busy ? '保存中…' : mode === 'create' ? '创建目标' : '保存修改'}
              onPress={submit}
              busy={busy}
            />
          </View>
        }
      >
        {formError ? <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text> : null}
        <Field label="标题" required error={errors.title} hint="写下想长期达成的结果，而不是某个具体动作。">
          <Input value={title} maxLength={60} onChangeText={setTitle} placeholder="例如：能熟练使用英语交流" />
        </Field>
        <Field label="描述" error={errors.description} hint={`${description.length} / 500`}>
          <Input
            value={description}
            maxLength={520}
            onChangeText={setDescription}
            multiline
            placeholder="为什么这件事重要？达成它意味着什么？"
          />
        </Field>
        <Field label="达成时间" error={errors.dueDate}>
          <SwitchRow
            label="设置达成时间（可选）"
            value={useDue}
            onChange={setUseDue}
          />
          {useDue ? (
            <Btn title={dueDate ? `达成时间：${dueDate}` : '选择日期'} variant="ghost" block onPress={() => setShowPicker(true)} />
          ) : (
            <Text style={{ color: colors.textFaint, fontSize: 11.5, lineHeight: 16 }}>
              不设达成时间也可以，目标可以长期推进，之后再补上。
            </Text>
          )}
        </Field>
      </Sheet>
      {showPicker ? (
        <NativeDateOnly
          value={dueDate || todayStr()}
          onChange={(iso) => {
            setDueDate(iso)
            setShowPicker(false)
          }}
          onCancel={() => setShowPicker(false)}
        />
      ) : null}
    </>
  )
}

/** 仅日期选择的轻量封装（iOS 弹层内滚轮 / Android 系统对话框） */
export function NativeDateOnly({
  value,
  onChange,
  onCancel,
}: {
  value: string
  onChange: (iso: string) => void
  onCancel: () => void
}) {
  const [y, m, d] = value.split('-').map(Number)
  return (
    <NativeDate
      value={new Date(y || 2026, (m || 1) - 1, d || 1)}
      onChange={onChange}
      onCancel={onCancel}
    />
  )
}

function NativeDate({
  value,
  onChange,
  onCancel,
}: {
  value: Date
  onChange: (iso: string) => void
  onCancel: () => void
}) {
  const [temp, setTemp] = useState(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  if (process.env.EXPO_OS === 'android') {
    return (
      <DateTimePicker
        value={value}
        mode="date"
        onChange={(_, selected) => {
          if (!selected) {
            onCancel()
            return
          }
          onChange(`${selected.getFullYear()}-${pad(selected.getMonth() + 1)}-${pad(selected.getDate())}`)
        }}
      />
    )
  }
  return (
    <Sheet
      visible
      title="选择日期"
      onClose={onCancel}
      footer={
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
          <Btn title="取消" variant="ghost" onPress={onCancel} />
          <Btn
            title="确定"
            onPress={() =>
              onChange(`${temp.getFullYear()}-${pad(temp.getMonth() + 1)}-${pad(temp.getDate())}`)
            }
          />
        </View>
      }
    >
      <DateTimePicker
        value={value}
        mode="date"
        display="spinner"
        themeVariant="dark"
        onChange={(_, selected) => {
          if (selected) setTemp(selected)
        }}
      />
    </Sheet>
  )
}

interface StageFormProps {
  mode: 'create' | 'edit'
  goal: Goal
  stage?: Stage
  onClose: () => void
  onSaved: (stage: Stage) => void
}

export function StageForm({ mode, goal, stage, onClose, onSaved }: StageFormProps) {
  const { toast } = useApp()
  const [title, setTitle] = useState(stage?.title ?? '')
  const [description, setDescription] = useState(stage?.description ?? '')
  const [startDate, setStartDate] = useState(datePart(stage?.startDate || ''))
  const [startTime, setStartTime] = useState(timePart(stage?.startDate || ''))
  const [dueDate, setDueDate] = useState(datePart(stage?.dueDate || ''))
  const [dueTime, setDueTime] = useState(timePart(stage?.dueDate || ''))
  const [picker, setPicker] = useState<'start' | 'startTime' | 'due' | 'dueTime' | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const errs: Record<string, string> = {}
    const trimmed = title.trim()
    if (trimmed.length < 1 || trimmed.length > 40) errs.title = '请输入 1-40 字的阶段标题'
    if (description.length > 300) errs.description = '描述不能超过 300 字'
    if (dueDate) {
      if (dueDate < todayStr() && (mode === 'create' || dueDate !== datePart(stage?.dueDate || '')))
        errs.dueDate = '结束时间不能早于今天'
      else if (goal.dueDate && dueDate > goal.dueDate)
        errs.dueDate = `阶段结束时间不能晚于目标达成时间（${goal.dueDate}）`
    }
    if (startDate) {
      if (
        dueDate &&
        (startDate > dueDate || (startDate === dueDate && startTime && dueTime && startTime > dueTime))
      )
        errs.startDate = '开始时间不能晚于结束时间'
      else if (goal.dueDate && startDate > goal.dueDate)
        errs.startDate = `阶段开始时间不能晚于目标达成时间（${goal.dueDate}）`
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const body = {
        title: trimmed,
        description,
        startDate: joinDateTime(startDate, startTime),
        dueDate: joinDateTime(dueDate, dueTime),
      }
      const res =
        mode === 'create'
          ? await api.createStage(goal.id, body)
          : await api.updateStage(stage!.id, body)
      toast(mode === 'create' ? '阶段已创建' : '已保存')
      onSaved(res.stage)
      onClose()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : '保存失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const pad = (n: number) => String(n).padStart(2, '0')
  const toDate = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return new Date(y || 2026, (m || 1) - 1, d || 1)
  }
  const toTime = (s: string) => {
    const [h, m] = (s || '09:00').split(':').map(Number)
    const d = new Date()
    d.setHours(Number.isInteger(h) ? h : 9, Number.isInteger(m) ? m : 0, 0, 0)
    return d
  }

  return (
    <>
      <Sheet
        visible
        title={mode === 'create' ? '新建阶段' : '编辑阶段'}
        subtitle={`目标：${goal.title}`}
        onClose={onClose}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Btn title="取消" variant="ghost" onPress={onClose} disabled={busy} />
            <Btn
              title={busy ? '保存中…' : mode === 'create' ? '创建阶段' : '保存修改'}
              onPress={submit}
              busy={busy}
            />
          </View>
        }
      >
        {formError ? <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text> : null}
        <Field label="标题" required error={errors.title} hint="阶段是通往目标的关键一步，例如「考四级」。">
          <Input value={title} maxLength={50} onChangeText={setTitle} placeholder="例如：考四级" />
        </Field>
        <Field label="描述" error={errors.description} hint={`${description.length} / 300`}>
          <Input
            value={description}
            maxLength={320}
            onChangeText={setDescription}
            multiline
            placeholder="这个阶段要达成什么？"
          />
        </Field>
        <Field label="阶段时间（可选）" error={errors.startDate || errors.dueDate}
          hint={
            goal.dueDate
              ? `可以只填一个或留空；日期不能晚于目标达成时间：${goal.dueDate}`
              : '可以只填一个或留空；结束日期不能早于今天。'
          }
        >
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn
                title={startDate ? `开始 ${startDate}` : '开始时间（可选）'}
                variant="ghost"
                block
                onPress={() => setPicker('start')}
              />
              {startDate ? (
                <Btn
                  title={startTime || '时分'}
                  variant="ghost"
                  block
                  onPress={() => setPicker('startTime')}
                />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn
                title={dueDate ? `结束 ${dueDate}` : '结束时间（可选）'}
                variant="ghost"
                block
                onPress={() => setPicker('due')}
              />
              {dueDate ? (
                <Btn title={dueTime || '时分'} variant="ghost" block onPress={() => setPicker('dueTime')} />
              ) : null}
            </View>
          </View>
        </Field>
      </Sheet>
      {picker ? (
        <DateTimePicker
          value={picker === 'start' ? toDate(startDate || todayStr()) : picker === 'due' ? toDate(dueDate || todayStr()) : picker === 'startTime' ? toTime(startTime) : toTime(dueTime)}
          mode={picker === 'start' || picker === 'due' ? 'date' : 'time'}
          is24Hour
          onChange={(_, selected) => {
            if (!selected) {
              setPicker(null)
              return
            }
            if (picker === 'start') setStartDate(`${selected.getFullYear()}-${pad(selected.getMonth() + 1)}-${pad(selected.getDate())}`)
            else if (picker === 'due') setDueDate(`${selected.getFullYear()}-${pad(selected.getMonth() + 1)}-${pad(selected.getDate())}`)
            else if (picker === 'startTime') setStartTime(`${pad(selected.getHours())}:${pad(selected.getMinutes())}`)
            else setDueTime(`${pad(selected.getHours())}:${pad(selected.getMinutes())}`)
            setPicker(null)
          }}
        />
      ) : null}
    </>
  )
}
