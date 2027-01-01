import { useState } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Link, Redirect, router, Stack } from 'expo-router'
import * as Application from 'expo-application'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApiError } from '@/lib/api'
import { processEnv } from '@/lib/env'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input } from '@/components/ui'
import { ServerSetup } from '@/components/server-config'
import { LogoMark } from '@/components/icons'

export default function RegisterPage() {
  const { register, toast, user, booting } = useApp()
  const insets = useSafeAreaInsets()
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!booting && user) return <Redirect href="/(tabs)" />

  const submit = async () => {
    const errs: Record<string, string> = {}
    const nick = nickname.trim()
    if (nick.length < 2 || nick.length > 20) errs.nickname = '起个名字吧，2 到 20 个字'
    const v = email.trim()
    if (!v) errs.email = '请输入邮箱'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs.email = '这个邮箱好像不太对'
    if (password.length < 8 || password.length > 32) {
      errs.password = '密码要 8 到 32 位，包含字母和数字'
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errs.password = '密码要 8 到 32 位，包含字母和数字'
    }
    if (confirm !== password) errs.confirm = '两次输入的密码不一样'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      await register(nick, v, password)
      toast('开始了')
      router.replace('/(tabs)')
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : '注册失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior={processEnv.os === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.bg }}
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <LogoMark size={34} />
            <Text style={styles.brandName}>知到</Text>
          </View>

          <View style={styles.hero}>
            <Text style={styles.slogan}>从一个念头开始</Text>
            <Text style={styles.lead}>写下一个想做的事，今天先走出第一步。</Text>
          </View>

          <View style={styles.card}>
            <ServerSetup />
            {formError ? (
              <View style={styles.formError}>
                <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text>
              </View>
            ) : null}

            <Field label="怎么称呼你" error={errors.nickname}>
              <Input value={nickname} maxLength={30} onChangeText={setNickname} placeholder="团队里显示的名字" />
            </Field>

            <Field label="邮箱" error={errors.email}>
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </Field>

            <Field label="密码" error={errors.password}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Input
                    value={password}
                    onChangeText={setPassword}
                    placeholder="8 到 32 位，字母加数字"
                    secureTextEntry={!showPw}
                    autoComplete="new-password"
                  />
                </View>
                <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={6}>
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>{showPw ? '隐藏' : '显示'}</Text>
                </Pressable>
              </View>
            </Field>

            <Field label="再说一遍密码" error={errors.confirm}>
              <Input value={confirm} onChangeText={setConfirm} placeholder="确认密码" secureTextEntry={!showPw} />
            </Field>

            <Btn title={busy ? '正在准备…' : '开始使用'} onPress={submit} busy={busy} block />
            <Text style={styles.switchLine}>
              已经有账号？
              <Link href="/login" asChild>
                <Pressable>
                  <Text style={{ color: colors.accent, fontWeight: '600' }}> 去登录</Text>
                </Pressable>
              </Link>
            </Text>
          </View>

          <Text style={styles.version}>
            {Application.nativeApplicationVersion ? `v${Application.nativeApplicationVersion}` : ''}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  )
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 28, gap: 28, justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: 1 },
  hero: { gap: 10 },
  slogan: { color: colors.text, fontSize: 30, fontWeight: '300', letterSpacing: 2 },
  lead: { color: colors.textMuted, fontSize: 14.5, lineHeight: 22 },
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 22,
    gap: 16,
  },
  formError: {
    backgroundColor: colors.dangerSoft,
    padding: 12,
    borderRadius: radius.sm,
  },
  switchLine: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  version: {
    color: colors.textFaint,
    fontSize: 10,
    textAlign: 'right',
    opacity: 0.6,
    alignSelf: 'flex-end',
  },
})
