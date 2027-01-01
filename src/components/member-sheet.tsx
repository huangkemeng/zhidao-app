import { useState } from 'react'
import { Text, View } from 'react-native'
import { api, ApiError } from '@/lib/api'
import { colors } from '@/lib/theme'
import type { Goal, User } from '@/lib/types'
import { useApp } from '@/state/app-context'
import { Avatar, Btn, Field, Input, Sheet } from './ui'

interface MemberSheetProps {
  goal: Goal
  onClose: () => void
  onChanged: () => void | Promise<void>
}

export function MemberSheet({ goal, onClose, onChanged }: MemberSheetProps) {
  const { user, toast } = useApp()
  const isCreator = Boolean(user && user.id === goal.creatorId)
  const members = goal.members || []
  const [email, setEmail] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<User | null>(null)
  const [transferTo, setTransferTo] = useState('')
  const [removeError, setRemoveError] = useState('')
  const [removing, setRemoving] = useState(false)

  const pendingOf = (memberId: string) =>
    goal.tasks.filter(
      (t) => t.assigneeId === memberId && (t.status === 'pending' || t.status === 'doing'),
    ).length

  const addMember = async () => {
    const value = email.trim()
    if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setAddError('请输入正确的邮箱地址')
      return
    }
    setAdding(true)
    setAddError('')
    try {
      const res = await api.addMember(goal.id, value)
      toast(`已添加成员 ${res.user.nickname}`)
      setEmail('')
      await onChanged()
    } catch (err) {
      setAddError(err instanceof ApiError ? err.message : '添加失败，请重试')
    } finally {
      setAdding(false)
    }
  }

  const beginRemove = (member: User) => {
    setRemoveError('')
    setRemoveTarget(member)
    const others = members.filter((m) => m.id !== member.id)
    setTransferTo(others[0]?.id || '')
  }

  const confirmRemove = async () => {
    if (!removeTarget) return
    const pending = pendingOf(removeTarget.id)
    if (pending > 0 && !transferTo) {
      setRemoveError('请选择未完成事项的接收人')
      return
    }
    setRemoving(true)
    setRemoveError('')
    try {
      const res = await api.removeMember(goal.id, removeTarget.id, pending > 0 ? transferTo : undefined)
      toast(res.message || '已移除成员')
      setRemoveTarget(null)
      await onChanged()
    } catch (err) {
      setRemoveError(err instanceof ApiError ? err.message : '移除失败，请重试')
    } finally {
      setRemoving(false)
    }
  }

  const transferOptions = removeTarget ? members.filter((m) => m.id !== removeTarget.id) : []

  if (removeTarget) {
    const pending = pendingOf(removeTarget.id)
    return (
      <Sheet
        visible
        title={`移除成员：${removeTarget.nickname}`}
        onClose={() => setRemoveTarget(null)}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
            <Btn title="取消" variant="ghost" onPress={() => setRemoveTarget(null)} disabled={removing} />
            <Btn title={removing ? '处理中…' : '确认移除'} variant="danger" onPress={confirmRemove} busy={removing} />
          </View>
        }
      >
        {pending > 0 ? (
          <>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              该成员在这个目标下有 {pending} 个未完成的事项，移除前需要先转移给其他成员：
            </Text>
            <Field label="转移给" error={removeError}>
              <View style={{ gap: 4 }}>
                {transferOptions.map((m) => (
                  <Btn
                    key={m.id}
                    title={m.nickname}
                    variant="ghost"
                    block
                    onPress={() => setTransferTo(m.id)}
                  />
                ))}
              </View>
            </Field>
          </>
        ) : (
          <>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              移除后，该成员将无法再查看这个目标，确定要移除吗？
            </Text>
            {removeError ? <Text style={{ color: colors.danger, fontSize: 12.5 }}>{removeError}</Text> : null}
          </>
        )}
      </Sheet>
    )
  }

  return (
    <Sheet
      visible
      title="共享成员"
      subtitle={`「${goal.title}」· 成员可查看与编辑目标下的阶段和所有事项`}
      onClose={onClose}
    >
      {!isCreator ? (
        <Text style={{ color: colors.textMuted, fontSize: 12.5, lineHeight: 18 }}>
          仅目标创建者可以添加或移除成员，你可以查看当前成员。
        </Text>
      ) : (
        <Field label="通过邮箱添加成员" error={addError}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="输入对方注册知到的邮箱"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>
            <Btn title={adding ? '添加中…' : '添加'} onPress={addMember} busy={adding} />
          </View>
        </Field>
      )}

      <View style={{ gap: 8 }}>
        {members.map((m) => {
          const pending = pendingOf(m.id)
          const isOwner = m.id === goal.creatorId
          const isSelf = user?.id === m.id
          return (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar name={m.nickname} size={30} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }}>
                  {m.nickname}
                  {isSelf ? '（我）' : ''}
                </Text>
                <Text style={{ color: colors.textFaint, fontSize: 11.5 }} numberOfLines={1}>
                  {m.email}
                </Text>
              </View>
              {isOwner ? (
                <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.accentSoft }}>
                  <Text style={{ color: colors.accent, fontSize: 10, fontWeight: '600' }}>创建者</Text>
                </View>
              ) : null}
              {pending > 0 ? (
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>待完成 {pending}</Text>
              ) : null}
              {isCreator && !isOwner ? (
                <Btn title="移除" variant="ghost" small onPress={() => beginRemove(m)} />
              ) : null}
            </View>
          )
        })}
      </View>
    </Sheet>
  )
}
