/** 统一出口，避免各处直接读 process.env 与 Platform */
export const processEnv = {
  os: process.env.EXPO_OS as 'ios' | 'android' | 'web' | undefined,
}
