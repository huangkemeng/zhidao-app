import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Link, Redirect, router, Stack } from 'expo-router'
import * as Application from 'expo-application'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApiError } from '@/lib/api'
import { clearCredentials, saveCredentials } from '@/lib/storage'
import { processEnv } from '@/lib/env'
import { colors, radius } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Btn, Field, Input } from '@/components/ui'
import { ServerSetup } from '@/components/server-config'
import { LogoMark } from '@/components/icons'

export default function LoginPage() {
  const { login, toast, user, booting, themeMode, setTheme, loadSavedCredentials } = useApp()
  const insets = useSafeAreaInsets()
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
      toast('欢迎回来')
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
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <View style={styles.brand}>
              <LogoMark size={34} />
              <Text style={styles.brandName}>知到</Text>
            </View>
            <Pressable onPress={() => void setTheme(themeMode === 'dark' ? 'light' : 'dark')} hitSlop={8}>
              <Text style={styles.themeText}>{themeMode === 'dark' ? '浅色' : '深色'}</Text>
            </Pressable>
          </View>

          <View style={styles.hero}>
            <Text style={styles.slogan}>知所向，从容到</Text>
            <Text style={styles.lead}>想清楚要去哪里，剩下的交给时间。</Text>
          </View>

          <View style={styles.card}>
            <ServerSetup />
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

            <Pressable style={styles.rememberRow} onPress={() => setRemember((v) => !v)}>
              <View style={[styles.rememberBox, remember && styles.rememberBoxOn]}>
                {remember ? <Text style={styles.rememberMark}>✓</Text> : null}
              </View>
              <Text style={styles.rememberText}>记住密码</Text>
            </Pressable>

            <Btn title={busy ? '正在进入…' : '进入'} onPress={submit} busy={busy} block />
            <Text style={styles.switchLine}>
              第一次来？
              <Link href="/register" asChild>
                <Pressable>
                  <Text style={{ color: colors.accent, fontWeight: '600' }}> 建一个账号</Text>
                </Pressable>
              </Link>
            </Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footLine}>目标，阶段，事项</Text>
            <Text style={styles.footLine}>一步一步来</Text>
            <Text style={styles.version}>
              {Application.nativeApplicationVersion ? `v${Application.nativeApplicationVersion}` : ''}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  )
}
const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 28, gap: 28, justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: 1 },
  themeText: { color: colors.textMuted, fontSize: 13 },
  hero: { gap: 10, marginTop: 8 },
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
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rememberBox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.4,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberBoxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  rememberMark: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  rememberText: { color: colors.textSecondary, fontSize: 13.5 },
  switchLine: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  footer: { alignItems: 'center', gap: 6, marginTop: 4 },
  footLine: { color: colors.textFaint, fontSize: 12, letterSpacing: 1, textAlign: 'center' },
  version: {
    color: colors.textFaint,
    fontSize: 10,
    textAlign: 'right',
    opacity: 0.6,
    alignSelf: 'flex-end',
    marginTop: 4,
  },
})
