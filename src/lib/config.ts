// 全局配置：API 基础地址。
// 优先级：应用内设置（SecureStore 持久化，见 lib/storage.ts）> .env 的 EXPO_PUBLIC_API_URL。
// 默认留空：两者都为空时，登录页会提示先填写服务器地址，请求层也会拦截空地址。
// 真实接口地址不写入仓库：复制 .env.example 为 .env 填入你的后端地址，
// 对接私有化部署的 zhidao-serverless 时同理。
export const DEFAULT_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || ''
).replace(/\/+$/, '')

// 运行时覆盖值（由 storage.ts 在启动时注入）
let baseUrlOverride = ''

export function setBaseUrlOverride(url: string) {
  baseUrlOverride = (url || '').replace(/\/+$/, '')
}

export function getApiBaseUrl(): string {
  return baseUrlOverride || DEFAULT_API_BASE_URL
}
