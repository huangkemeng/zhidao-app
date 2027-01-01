import { getApiBaseUrl } from './config'
import type {
  AuthResp,
  CalendarResp,
  GoalListResp,
  GoalResp,
  OkResp,
  StageResp,
  TaskItem,
  TaskPayload,
  TaskResp,
  TeamResp,
  TodayResp,
  User,
} from './types'

// 请求超时时间：3 分钟，与 web 端一致。
const REQUEST_TIMEOUT_MS = 3 * 60 * 1000

type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

/** 401 时由 request 触发；AppContext 订阅它统一跳回登录页 */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

// 令牌由 AppContext 注入（SecureStore 异步读写，api 层只持有内存副本）
let token = ''

export function setApiToken(next: string) {
  token = next || ''
}

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method: string
  path: string
  body?: unknown
  auth?: boolean
}

async function request<T>(opts: RequestOptions): Promise<T> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError(0, 'no_server', '还没连接服务器，请先填写服务器地址')
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.auth !== false && token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`${base}/api${opts.path}`, {
      method: opts.method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(timer)
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(0, 'timeout', '请求超时，请重试')
    }
    throw new ApiError(0, 'network_error', '网络异常，请检查网络后重试')
  }
  clearTimeout(timer)
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  const payload = (data ?? {}) as { code?: string; message?: string }
  if (res.status === 401) {
    for (const listener of unauthorizedListeners) listener()
    throw new ApiError(401, 'unauthorized', payload.message || '登录已过期，请重新登录')
  }
  if (!res.ok) {
    throw new ApiError(res.status, payload.code || 'error', payload.message || '操作失败，请重试')
  }
  return data as T
}

export const api = {
  register: (body: { nickname: string; email: string; password: string }) =>
    request<AuthResp>({ method: 'POST', path: '/auth/register', body, auth: false }),
  login: (body: { email: string; password: string }) =>
    request<AuthResp>({ method: 'POST', path: '/auth/login', body, auth: false }),
  me: () => request<{ user: User }>({ method: 'GET', path: '/me' }),
  updateMe: (body: { nickname: string }) =>
    request<{ user: User }>({ method: 'PUT', path: '/me', body }),

  listGoals: () => request<GoalListResp>({ method: 'GET', path: '/goals' }),
  getGoal: (id: string) => request<GoalResp>({ method: 'GET', path: `/goals/${id}` }),
  createGoal: (body: { title: string; description: string; dueDate: string }) =>
    request<GoalResp>({ method: 'POST', path: '/goals', body }),
  updateGoal: (id: string, body: { title: string; description: string; dueDate: string }) =>
    request<GoalResp>({ method: 'PUT', path: `/goals/${id}`, body }),
  deleteGoal: (id: string) => request<OkResp>({ method: 'DELETE', path: `/goals/${id}` }),

  addMember: (goalId: string, email: string) =>
    request<{ user: User }>({ method: 'POST', path: `/goals/${goalId}/members`, body: { email } }),
  removeMember: (goalId: string, userId: string, transferTo?: string) => {
    const query = transferTo ? `?transferTo=${encodeURIComponent(transferTo)}` : ''
    return request<OkResp>({
      method: 'DELETE',
      path: `/goals/${goalId}/members/${userId}${query}`,
    })
  },

  createStage: (
    goalId: string,
    body: { title: string; description: string; startDate: string; dueDate: string },
  ) => request<StageResp>({ method: 'POST', path: `/goals/${goalId}/stages`, body }),
  updateStage: (
    id: string,
    body: { title: string; description: string; startDate: string; dueDate: string },
  ) => request<StageResp>({ method: 'PUT', path: `/stages/${id}`, body }),
  deleteStage: (id: string) => request<OkResp>({ method: 'DELETE', path: `/stages/${id}` }),

  createTask: (body: TaskPayload) => request<TaskResp>({ method: 'POST', path: '/tasks', body }),
  updateTask: (id: string, body: TaskPayload) =>
    request<TaskResp>({ method: 'PUT', path: `/tasks/${id}`, body }),
  startTask: (id: string) => request<TaskResp>({ method: 'POST', path: `/tasks/${id}/start` }),
  completeTask: (id: string) => request<TaskResp>({ method: 'POST', path: `/tasks/${id}/complete` }),
  endLoop: (id: string) => request<TaskResp>({ method: 'POST', path: `/tasks/${id}/end-loop` }),
  deleteTask: (id: string) => request<OkResp>({ method: 'DELETE', path: `/tasks/${id}` }),

  today: (scope: 'mine' | 'all') =>
    request<TodayResp>({ method: 'GET', path: `/today?scope=${scope}` }),
  calendar: (start: string, end: string) =>
    request<CalendarResp>({
      method: 'GET',
      path: `/calendar?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
    }),
  team: () => request<TeamResp>({ method: 'GET', path: '/team' }),
}

export type { TaskItem }
