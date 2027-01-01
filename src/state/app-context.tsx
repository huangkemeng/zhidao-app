import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { useRouter } from 'expo-router'
import { api, ApiError, onUnauthorized, setApiToken } from '@/lib/api'
import { applyThemeMode, type ThemeMode } from '@/lib/theme'
import {
  DEFAULT_NOTIF_SETTINGS,
  loadAllowTextSelection,
  loadCredentials,
  loadNotifSettings,
  loadServerUrl,
  loadThemeMode,
  loadToken,
  saveAllowTextSelection,
  saveNotifSettings,
  saveThemeMode,
  saveToken,
  type NotifSettings,
} from '@/lib/storage'
import type { Goal, User } from '@/lib/types'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

interface AppContextValue {
  user: User | null
  booting: boolean
  goals: Goal[]
  goalsLoading: boolean
  goalsError: string
  dataVersion: number
  notifSettings: NotifSettings
  updateNotifSettings: (next: NotifSettings) => Promise<void>
  themeMode: ThemeMode
  setTheme: (mode: ThemeMode) => Promise<void>
  allowTextSelection: boolean
  setAllowTextSelection: (allow: boolean) => Promise<void>
  loadSavedCredentials: () => Promise<{ email: string; password: string } | null>
  login: (email: string, password: string) => Promise<void>
  register: (nickname: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (u: User) => void
  refreshGoals: () => Promise<void>
  refreshAll: () => Promise<void>
  toast: (message: string, kind?: ToastKind) => void
  toasts: ToastItem[]
  dismissToast: (id: number) => void
  notifyError: (err: unknown, fallback?: string) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

let toastSeq = 1

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(true)
  const [goals, setGoals] = useState<Goal[]>([])
  const [goalsLoading, setGoalsLoading] = useState(false)
  const [goalsError, setGoalsError] = useState('')
  const [dataVersion, setDataVersion] = useState(0)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [notifSettings, setNotifSettings] = useState<NotifSettings>(DEFAULT_NOTIF_SETTINGS)
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light')
  const [allowTextSelection, setAllowTextSelectionState] = useState(false)
  const bootedRef = useRef(false)
  const userRef = useRef<User | null>(null)
  useEffect(() => {
    userRef.current = user
  }, [user])

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = toastSeq++
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3200)
  }, [])

  const notifyError = useCallback(
    (err: unknown, fallback = '操作失败，请重试') => {
      if (err instanceof ApiError) {
        toast(err.message || fallback, 'error')
      } else {
        toast(fallback, 'error')
      }
    },
    [toast],
  )

  const refreshGoals = useCallback(async () => {
    setGoalsLoading(true)
    setGoalsError('')
    try {
      const res = await api.listGoals()
      setGoals(res.goals || [])
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return
      setGoalsError(err instanceof Error ? err.message : '加载失败，点击重试')
    } finally {
      setGoalsLoading(false)
    }
  }, [])

  const refreshAll = useCallback(async () => {
    await refreshGoals()
    setDataVersion((v) => v + 1)
  }, [refreshGoals])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password })
      setApiToken(res.token)
      await saveToken(res.token)
      setUser(res.user)
      await refreshGoals()
    },
    [refreshGoals],
  )

  const register = useCallback(
    async (nickname: string, email: string, password: string) => {
      const res = await api.register({ nickname, email, password })
      setApiToken(res.token)
      await saveToken(res.token)
      setUser(res.user)
      await refreshGoals()
    },
    [refreshGoals],
  )

  const logout = useCallback(async () => {
    setApiToken('')
    await saveToken('')
    setUser(null)
    setGoals([])
    setGoalsError('')
    router.replace('/login')
  }, [router])

  const updateNotifSettings = useCallback(async (next: NotifSettings) => {
    setNotifSettings(next)
    await saveNotifSettings(next)
  }, [])

  const setTheme = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode)
    applyThemeMode(mode)
    await saveThemeMode(mode)
  }, [])

  const setAllowTextSelection = useCallback(async (allow: boolean) => {
    setAllowTextSelectionState(allow)
    await saveAllowTextSelection(allow)
  }, [])

  const loadSavedCredentials = useCallback(() => loadCredentials(), [])

  // 启动时：恢复服务器地址与令牌，校验会话
  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    ;(async () => {
      await loadServerUrl()
      setNotifSettings(await loadNotifSettings())
      const savedTheme = await loadThemeMode()
      setThemeModeState(savedTheme)
      applyThemeMode(savedTheme)
      setAllowTextSelectionState(await loadAllowTextSelection())
      const saved = await loadToken()
      if (!saved) {
        setBooting(false)
        router.replace('/login')
        return
      }
      setApiToken(saved)
      try {
        const res = await api.me()
        setUser(res.user)
        await refreshGoals()
      } catch {
        setApiToken('')
        await saveToken('')
        setUser(null)
        router.replace('/login')
      } finally {
        setBooting(false)
      }
    })()
  }, [refreshGoals, router])

  // 401 统一处理：清会话回登录页（恢复会话场景由 boot 分支处理）
  useEffect(() => {
    const off = onUnauthorized(() => {
      if (!userRef.current) return
      setUser(null)
      setGoals([])
      setApiToken('')
      void saveToken('')
      toast('登录已过期，请重新登录', 'error')
      router.replace('/login')
    })
    return () => {
      off()
    }
  }, [router, toast])

  const value = useMemo(
    () => ({
      user,
      booting,
      goals,
      goalsLoading,
      goalsError,
      dataVersion,
      notifSettings,
      updateNotifSettings,
      themeMode,
      setTheme,
      allowTextSelection,
      setAllowTextSelection,
      loadSavedCredentials,
      login,
      register,
      logout,
      setUser,
      refreshGoals,
      refreshAll,
      toast,
      toasts,
      dismissToast,
      notifyError,
    }),
    [
      user,
      booting,
      goals,
      goalsLoading,
      goalsError,
      dataVersion,
      notifSettings,
      updateNotifSettings,
      themeMode,
      setTheme,
      allowTextSelection,
      setAllowTextSelection,
      loadSavedCredentials,
      login,
      register,
      logout,
      refreshGoals,
      refreshAll,
      toast,
      toasts,
      dismissToast,
      notifyError,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
