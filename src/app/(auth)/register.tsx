import { useState } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Link, Redirect, router, Stack } from 'expo-router'
import * as Application from 'expo-application'
import { ApiError } from '@/lib/api'
import { processEnv } from '@/lib/env'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input } from '@/components/ui'
import { LogoMark } from '@/components/icons'

export default function RegisterPage() {
  const { register, toast, user, booting } = useApp()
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
    if (nick.length < 2 || nick.length > 20) errs.nickname = '请输入 2-20 字的昵称'
    const v = email.trim()
    if (!v) errs.email = '请输入邮箱'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs.email = '请输入正确的邮箱地址'
    if (password.length < 8 || password.length > 32) {
      errs.password = '密码需为 8-32 位，且同时包含字母和数字'
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errs.password = '密码需为 8-32 位，且同时包含字母和数字'
    }
    if (confirm !== password) errs.confirm = '两次输入的密码不一致'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      await register(nick, v, password)
      toast('注册成功，开始规划吧')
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
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <LogoMark size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.brandName}>知到</Text>
              <Text style={styles.brandSub}>ZHIDAO</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>注册知到</Text>
            <Text style={styles.desc}>免费使用，数据保存在云端，多端同步。</Text>

            {formError ? (
              <View style={styles.formError}>
                <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text>
              </View>
            ) : null}

            <Field label="昵称" error={errors.nickname}>
              <Input
                value={nickname}
                maxLength={30}
                onChangeText={setNickname}
                placeholder="2-20 个字，团队里显示这个名字"
                autoFocus
              />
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
                    placeholder="8-32 位，同时包含字母和数字"
                    secureTextEntry={!showPw}
                    autoComplete="new-password"
                  />
                </View>
                <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={6}>
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>{showPw ? '隐藏' : '显示'}</Text>
                </Pressable>
              </View>
            </Field>

            <Field label="确认密码" error={errors.confirm}>
              <Input
                value={confirm}
                onChangeText={setConfirm}
                placeholder="再输入一次密码"
                secureTextEntry={!showPw}
              />
            </Field>

            <Btn title={busy ? '注册中…' : '注册并开始'} onPress={submit} busy={busy} block />
            <Text style={styles.switchLine}>
              已经有账号？
              <Link href="/login" asChild>
                <Pressable>
                  <Text style={{ color: colors.accent, fontWeight: '600' }}> 返回登录</Text>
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
  container: { flexGrow: 1, padding: 24, gap: 12, justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  brandName: { color: colors.text, fontSize: 20, fontWeight: '700' },
  brandSub: { color: colors.textFaint, fontSize: 11, letterSpacing: 3 },
  card: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 18,
    gap: 14,
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  desc: { color: colors.textMuted, fontSize: 13, marginTop: -8 },
  formError: {
    backgroundColor: colors.dangerSoft,
    padding: 10,
    borderRadius: radius.sm,
  },
  switchLine: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  version: {
    color: colors.textFaint,
    fontSize: 10,
    textAlign: 'right',
    opacity: 0.6,
    marginTop: 4,
  },
})
