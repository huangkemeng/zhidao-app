import { Stack } from 'expo-router/stack'
import { colors } from '@/lib/theme'
import { useApp } from '@/state/app-context'

export default function AuthLayout() {
  // 订阅全局 context：themeMode 变化会触发本组件重渲染，使 colors.bg 重新求值
  useApp()
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  )
}
