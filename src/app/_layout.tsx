import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { Stack } from 'expo-router/stack'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { View } from 'react-native'
import { AppProvider, useApp } from '@/state/app-context'
import { ToastHost } from '@/components/toast-host'
import { colors } from '@/lib/theme'
import {
  addNotificationResponseListener,
  configureNotificationHandler,
} from '@/lib/notifications'

configureNotificationHandler()

function AppShell() {
  const { themeMode } = useApp()
  // 浅色主题用深色状态栏文字，深色主题反之
  const statusBarStyle = themeMode === 'dark' ? 'light' : 'dark'
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="goal/[id]" />
      </Stack>
      <ToastHost />
    </View>
  )
}

export default function RootLayout() {
  // 通知点击跳转（回到今日）
  useEffect(() => {
    const sub = addNotificationResponseListener()
    return () => {
      sub.remove()
    }
  }, [])

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </GestureHandlerRootView>
  )
}
