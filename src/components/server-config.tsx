import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getApiBaseUrl } from '@/lib/config'
import { saveServerUrl } from '@/lib/storage'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input, Sheet } from '@/components/ui'

/**
 * 未配置服务器时的提示条与配置入口。
 * 已配置（.env 或应用内填写过）时不渲染任何内容。
 */
export function ServerSetup() {
  const styles = createStyles()
  const [ready, setReady] = useState(() => !!getApiBaseUrl())
  const [open, setOpen] = useState(false)
  if (ready) return null
  return (
    <>
      <Pressable style={styles.notice} onPress={() => setOpen(true)}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.noticeTitle}>还没连接服务器</Text>
          <Text style={styles.noticeText}>先填上后端地址，再登录。</Text>
        </View>
        <Text style={styles.noticeGo}>去填写</Text>
      </Pressable>
      <ServerConfigSheet
        visible={open}
        onClose={() => setOpen(false)}
        onSaved={() => setReady(!!getApiBaseUrl())}
      />
    </>
  )
}

/** 服务器地址配置弹层：登录 / 注册页复用 */
export function ServerConfigSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean
  onClose: () => void
  onSaved?: () => void
}) {
  const { toast } = useApp()
  const styles = createStyles()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (visible) {
      setValue(getApiBaseUrl())
      setError('')
    }
  }, [visible])

  const save = async () => {
    const v = value.trim().replace(/\/+$/, '')
    if (v && !/^https?:\/\//.test(v)) {
      setError('地址需以 http:// 或 https:// 开头')
      return
    }
    setSaving(true)
    setError('')
    try {
      await saveServerUrl(v)
      onClose()
      onSaved?.()
      toast(v ? '地址已保存' : '已清除地址')
    } catch {
      setError('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      visible={visible}
      title="服务器地址"
      subtitle="只填域名和端口，不带 /api 后缀"
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
          <Btn title="取消" variant="ghost" onPress={onClose} disabled={saving} />
          <Btn title={saving ? '保存中…' : '保存'} onPress={() => void save()} busy={saving} />
        </View>
      }
    >
      <Field label="地址" error={error}>
        <Input
          value={value}
          onChangeText={setValue}
          placeholder="https://your-server.example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </Field>
      <Text style={styles.hint}>
        自建了后端的话，把地址填在这里；填好就能正常登录了。数据会发到这个地址，请确认是你信任的服务器。
      </Text>
    </Sheet>
  )
}

const createStyles = () =>
  StyleSheet.create({
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.warnSoft,
      borderRadius: radius.sm,
      padding: 12,
    },
    noticeTitle: { color: colors.text, fontSize: 13.5, fontWeight: '600' },
    noticeText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
    noticeGo: { color: colors.accent, fontSize: 12.5, fontWeight: '600' },
    hint: { color: colors.textFaint, fontSize: 11.5, lineHeight: 17 },
  })
