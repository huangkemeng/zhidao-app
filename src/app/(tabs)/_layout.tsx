import { Tabs, Redirect } from 'expo-router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors } from '@/lib/theme'
import { useApp } from '@/state/app-context'
import { Spinner } from '@/components/ui'
import {
  CalendarIcon,
  CheckSquareIcon,
  FlagIcon,
  MeIcon,
  TeamIcon,
} from '@/components/icons'

export default function TabsLayout() {
  const { user, booting } = useApp()
  const insets = useSafeAreaInsets()
  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <Spinner label="正在进入知到…" />
      </View>
    )
  }
  if (!user) return <Redirect href="/login" />

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.border,
          height: 54 + insets.bottom,
          paddingBottom: 4 + insets.bottom,
        },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarLabelStyle: { fontSize: 10 },
        tabBarIconStyle: { marginBottom: -2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '今日',
          tabBarIcon: ({ color }) => <CheckSquareIcon size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: '目标',
          tabBarIcon: ({ color }) => <FlagIcon size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: '日历',
          tabBarIcon: ({ color }) => <CalendarIcon size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: '团队',
          tabBarIcon: ({ color }) => <TeamIcon size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: '我的',
          tabBarIcon: ({ color }) => <MeIcon size={21} color={color} />,
        }}
      />
    </Tabs>
  )
}
