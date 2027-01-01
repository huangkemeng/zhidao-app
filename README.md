# 知到 · 移动端

知到（zhidao）的跨平台移动客户端：把目标拆成阶段，把阶段落成今天的事项。基于 **Expo SDK 58 + React Native 0.88 + TypeScript**，Android / iOS 一套代码，Linear 风格的浅色 / 深色双主题。

![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-5E6AD2)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

## 简介

事项服务于目标，三层结构贯穿整个界面：

| 层级 | 含义 | 例子 |
| --- | --- | --- |
| 目标 Goal | 想长期达成的结果 | 能熟练使用英语交流 |
| 阶段 Stage | 通往目标的关键一步 | 考四级 |
| 事项 Task | 某一天能完成的具体事 | 学习从句 |

阶段内事项全部完成时阶段自动完成，阶段与直接事项全部完成时目标自动达成；事项支持每天 / 每周 / 每月循环，完成一期自动推进下一期，逾期与未来周期有独立的锁定规则。

## 功能特性

**任务管理**（与 Web 端、桌面端一致）

- 今日视图：逾期 / 今天要做 / 今日已完成三段，支持只看我的或全部成员
- 目标三视图：列表卡片、看板（阶段折叠，默认展开离当前最近的阶段）、四象限（「移动到其他象限」一键调整重要 / 紧急）
- 日历：月格展示事项色条，当天按「目标 → 阶段 → 事项」三层分组，支持按目标与负责人筛选；未来周期与过期循环期不可勾选
- 团队：指派给我的事项、共享目标；目标可加成员、指派负责人、转移未完成事项后移除
- 循环事项：每天 / 每周 / 每月，可修改规则（二次确认）、结束循环或整体删除

**移动能力**

- 系统通知：事项到点提醒（未来 48 小时内逐条排期）与每日待办汇总，应用在后台或被关闭时由系统送达；点击通知直达「今日」
- 安全存储：登录令牌、记住的密码、主题与通知偏好全部存于系统安全存储（iOS Keychain / Android Keystore），不落明文文件
- 记住密码：登录页勾选后加密保存，下次自动回填；登录成功才写入，退出登录后凭据保留
- 主题：默认浅色，可切换深色，偏好本地保存，状态栏颜色随主题自适应
- 文本复制：默认关闭误选；设置里打开「允许在应用内选中并复制文本」后可长按选中目标标题、描述等文字
- 服务器可配：构建时经 `.env` 注入 API 地址，运行时可在「我的 → 服务器地址」覆盖，方便对接自建后端

## 技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | Expo SDK 58 + React Native 0.88 | 一套代码构建 Android 与 iOS |
| 导航 | expo-router | 文件路由：登录注册、五个 Tab、目标详情 |
| 网络 | fetch | 统一 `request<T>` 封装：超时、错误归一、401 全局处理 |
| 安全存储 | expo-secure-store | 令牌、凭据与偏好（Keychain / Keystore） |
| 通知 | expo-notifications | 本地通知排期（到点提醒 + 每日汇总） |
| 图标 | react-native-svg | 自绘 SVG 图标，无三方图标库 |

## 架构

```mermaid
flowchart LR
  subgraph APP["App · React Native"]
    UI["页面与组件 expo-router"]
    API["lib/api.ts"]
    STO["lib/storage.ts"]
    NOT["lib/notifications.ts"]
  end

  SRV[("知到 HTTP API")]
  SEC[("SecureStore")]
  OSN["系统通知中心"]

  UI --> API
  API -->|"Bearer token"| SRV
  STO --> SEC
  NOT -->|"到点与每日提醒"| OSN
```

所有业务请求统一经 `lib/api.ts` 发出并携带令牌；敏感数据只经 `lib/storage.ts` 读写系统安全存储。图中 HTTP API 由同仓库群里的 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless) 提供。

## 快速开始

前置依赖：

- Node.js ≥ 20（建议 22 / 24 LTS）
- 真机安装 [Expo Go](https://expo.dev/go)（Android / iOS），或配置好 Android Studio / Xcode 模拟器

```bash
git clone git@github.com:huangkemeng/zhidao-app.git
cd zhidao-app
npm install
copy .env.example .env    # macOS / Linux 用 cp
npx expo start
```

用 Expo Go 扫描终端二维码即可预览；本地通知在 Expo Go 中可直接体验。

其他命令：

```bash
npx expo run:android      # 原始构建（需 Android SDK，真机或模拟器）
npx expo run:ios          # 原始构建（需 macOS + Xcode）
npx tsc --noEmit          # 类型检查
npx eslint src            # 代码检查
npx expo export --platform android   # 打包自检
```

## 配置

API 基础地址不写死在代码里，优先级为：**应用内设置 > .env**。两者都为空时，登录页会提示先填写服务器地址。

1. `.env`（参照 `.env.example`）：

```bash
EXPO_PUBLIC_API_URL=https://api.example.com   # 只填域名和端口，不带 /api 后缀
```

构建时注入，修改后需重启开发服务器或重新构建。

2. 应用内覆盖：登录页未配置时会提示填写，登录后也可在「我的 → 服务器地址」修改。保存到系统安全存储并立即生效（修改后需重新登录），优先级高于 `.env`，适合在同一安装包里切换官方实例与自建实例。

> 本仓库只有客户端，不内置任何后端。接口文档位于 `<API_BASE_URL>/swagger`，除注册 / 登录外的请求都要带 `Authorization: Bearer <token>`。

### 自建后端

后端是独立仓库 [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless)（Cloudflare Workers），私有化部署一份，把自己的地址填进 `.env` 或登录页提示里（也可在「我的 → 服务器地址」修改）即可，数据完全在自己的库里。本地开发可在 `.env` 里填 `http://localhost:8787`（zhidao-serverless 默认监听端口）；完整的部署步骤见 [zhidao-desktop 的「自建后端」章节](https://github.com/huangkemeng/zhidao-desktop#自建后端)。

## 版本与发布

- **下载安装包**：到 [Releases](https://github.com/huangkemeng/zhidao-app/releases) 下载 `zhidao-<版本>.apk` 直接安装（Android；系统提示「未知来源」时允许一次即可），`checksums-android.txt` 是 SHA256 校验和。iOS 暂不提供安装包
- **版本号**：登录页 / 注册页底部显示的 `vX.Y.Z` 来自 `app.json` 的 `expo.version`；发版时与 `package.json` 一起升级，`android.versionCode` 由 CI 按 `major*1e6 + minor*1e4 + patch` 自动推导，保证 APK 可覆盖升级
- **自动发布**：推送 `vX.Y.Z` 格式的 tag 触发 [release.yml](.github/workflows/release.yml)——检查（版本一致性 / CHANGELOG / tsc / eslint）→ EAS Build 云端构建 APK → 草稿 Release 传产物 → 提取 [CHANGELOG.md](CHANGELOG.md) 对应段落写入正文并自动发布
- **发版步骤**：在 CHANGELOG.md 顶部写好本版本段落 → 升两处版本号并提交 → `git tag -a vX.Y.Z` → 推送分支与 tag。首次发布前需完成一次 `eas init` 并配置 `EXPO_TOKEN` Secret，完整规范见 [AGENTS.md](AGENTS.md) 的「版本与发布」

## 安全与隐私

- 登录令牌与「记住密码」分开存放于系统安全存储（iOS Keychain / Android Keystore）：退出登录只清令牌，勾选过的账号密码保留以便回填
- 凭据只在登录成功后写入，不会把输错的密码存下来；凭据服务不可用时静默跳过，不阻塞登录
- 401 时清空会话回到登录页；断网等非鉴权失败保留登录态
- 应用不接第三方统计与上报，通知内容仅在本机生成与排期

## 目录结构

```
src/
  app/            expo-router 路由：(auth) 登录注册、(tabs) 今日/目标/日历/团队/我的、goal/[id] 目标详情
  components/     跨页组件：表单弹层、事项行、看板与四象限、引导卡、图标
  lib/            API 客户端、配置、日期与格式化、主题、通知、安全存储
  state/          全局会话与共享数据（AppContext）
```

## 常见问题

**通知不出现？** 先在系统设置里允许本应用发送通知；Android 14+ 还需允许「闹钟和提醒」（精确闹钟）权限，拒绝后到点提醒可能不准时。Expo Go 与正式安装包均支持本地通知。

**为什么没有消息推送？** 当前只有本地排期通知（未来 48 小时内到点的事项 + 每日汇总），不依赖任何推送服务；跨设备实时推送需要接入 APNs / FCM，暂未实现。

**能连本地后端吗？** 可以。按「[自建后端](#自建后端)」跑一份 zhidao-serverless，把地址填进 `.env` 或应用内「我的 → 服务器地址」即可。

**桌面端的功能这里都有吗？** 托盘、多窗口、网络代理、自动更新属于桌面平台能力，移动端不适用；其余业务功能与桌面端保持一致。

## 贡献

欢迎提 Issue 与 PR。改动前请确保：

```bash
npx tsc --noEmit
npx eslint src
```

提交信息建议使用 Conventional Commits（`feat:` / `fix:` / `docs:` …）。

## 许可证

[MIT](LICENSE)

## 相关项目

- [zhidao-serverless](https://github.com/huangkemeng/zhidao-serverless)：后端，提供本 App 调用的 HTTP API 与 Swagger 文档
- [zhidao-web](https://github.com/huangkemeng/zhidao-web)：同一套后端的 Web 端
- [zhidao-desktop](https://github.com/huangkemeng/zhidao-desktop)：同一套后端的桌面端（Tauri 2）
