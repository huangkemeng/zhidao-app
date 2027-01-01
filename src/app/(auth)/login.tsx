import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Link, Redirect, router, Stack } from 'expo-router'
import * as Application from 'expo-application'
import { ApiError } from '@/lib/api'
import { clearCredentials, saveCredentials } from '@/lib/storage'
import { processEnv } from '@/lib/env'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input, SwitchRow } from '@/components/ui'
import { LogoMark } from '@/components/icons'

export default function LoginPage() {
  const { login, toast, user, booting, themeMode, setTheme, loadSavedCredentials } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  // 上次勾选过「记住密码」时回填：凭据由安全存储解出，退出登录后依然可用
  useEffect(() => {
    let cancelled = false
    loadSavedCredentials()
      .then((saved) => {
        if (cancelled || !saved) return
        setEmail(saved.email)
        setPassword(saved.password)
        setRemember(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [loadSavedCredentials])

  if (!booting && user) return <Redirect href="/(tabs)" />

  const submit = async () => {
    const errs: { email?: string; password?: string } = {}
    const v = email.trim()
    if (!v) errs.email = '请输入邮箱'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs.email = '请输入正确的邮箱地址'
    if (!password) errs.password = '请输入密码'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      await login(v, password)
      // 登录成功后再记：避免把输错的密码存进去；凭据存储不可用时不阻塞登录
      try {
        if (remember) await saveCredentials(v, password)
        else await clearCredentials()
      } catch {
        // 忽略凭据存储失败
      }
      toast('登录成功，欢迎回来')
      router.replace('/(tabs)')
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : '登录失败，请稍后重试')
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
          <View style={styles.topBar}>
            <View style={styles.brand}>
              <LogoMark size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.brandName}>知到</Text>
                <Text style={styles.brandSub}>ZHIDAO</Text>
              </View>
            </View>
            <Pressable onPress={() => void setTheme(themeMode === 'dark' ? 'light' : 'dark')} style={styles.themeBtn}>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {themeMode === 'dark' ? '🌙 深色' : '☀️ 浅色'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.slogan}>知所向，从容到</Text>
          <Text style={styles.lead}>
            把目标拆成阶段，把阶段落成今天的事项。循环到点会自动推进，团队可以一起做同一个目标。
          </Text>

          <View style={styles.card}>
            <Text style={styles.title}>登录知到</Text>
            <Text style={styles.desc}>继续推进你的目标与今天的事项。</Text>

            {formError ? (
              <View style={styles.formError}>
                <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text>
              </View>
            ) : null}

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
                    placeholder="输入密码"
                    secureTextEntry={!showPw}
                    autoComplete="current-password"
                  />
                </View>
                <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={6}>
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>{showPw ? '隐藏' : '显示'}</Text>
                </Pressable>
              </View>
            </Field>

            <SwitchRow label="记住密码，下次自动填写" value={remember} onChange={setRemember} />

            <Btn title={busy ? '登录中…' : '登录'} onPress={submit} busy={busy} block />
            <Text style={styles.switchLine}>
              还没有账号？
              <Link href="/register" asChild>
                <Pressable>
                  <Text style={{ color: colors.accent, fontWeight: '600' }}> 注册新账号</Text>
                </Pressable>
              </Link>
            </Text>
          </View>

          <Text style={styles.foot}>目标 · 阶段 · 事项｜云端同步 · 免费使用</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandName: { color: colors.text, fontSize: 20, fontWeight: '700' },
  brandSub: { color: colors.textFaint, fontSize: 11, letterSpacing: 3 },
  themeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  slogan: { color: colors.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.5 },
  lead: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, marginBottom: 16 },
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
  foot: { color: colors.textFaint, fontSize: 11, textAlign: 'center', marginTop: 24 },
  version: {
    color: colors.textFaint,
    fontSize: 10,
    textAlign: 'right',
    opacity: 0.6,
    marginTop: 4,
  },
})
