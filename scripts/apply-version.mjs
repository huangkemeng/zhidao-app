#!/usr/bin/env node
/**
 * 发版版本号校验与 versionCode 写入。
 *
 * 用法：node scripts/apply-version.mjs <tag> [--check]
 * - 校验 tag 形如 vX.Y.Z，且与 package.json 的 version、app.json 的 expo.version 一致，
 *   三者不一致立即失败（发布规范见 AGENTS.md「版本与发布」）
 * - --check 只校验不改动（CI check job 用）
 * - 不带 --check 时，把 versionCode = major*1_000_000 + minor*10_000 + patch
 *   写入 app.json 的 expo.android.versionCode，供本次 EAS 构建使用。
 *   versionCode 不手填：由本脚本按版本号推导，保证只升不降（见 AGENTS.md）。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const tag = (process.argv[2] || process.env.GITHUB_REF_NAME || '').trim()
const checkOnly = process.argv.includes('--check')

if (!/^v\d+\.\d+\.\d+$/.test(tag)) {
  console.error(`tag「${tag || '(空)'}」不符合规范：必须形如 v1.2.3（v + 三段数字）。`)
  console.error('发版 tag 统一用 v 前缀 + 语义化版本号，见 AGENTS.md「版本与发布」。')
  process.exit(1)
}

const version = tag.replace(/^v/, '')
const [major, minor, patch] = version.split('.').map(Number)

function versionOf(file, field) {
  const json = JSON.parse(readFileSync(join(projectRoot, file), 'utf8'))
  return field ? json.expo.version : json.version
}

const pkgVersion = versionOf('package.json')
const appVersion = versionOf('app.json', 'expo')

if (pkgVersion !== version || appVersion !== version) {
  console.error(`tag ${tag} 与版本号不一致，拒绝发布：`)
  console.error(`  tag                 = ${version}`)
  console.error(`  package.json version = ${pkgVersion}`)
  console.error(`  app.json expo.version = ${appVersion}`)
  console.error('请把两处版本号改为本次发布版本并一起提交；')
  console.error('tag 已推送时不要移动它：删除本地与远端 tag 后在同一 commit 上重建。')
  process.exit(1)
}

if (checkOnly) {
  console.log(`版本校验通过：${tag}（package.json / app.json 一致）`)
  process.exit(0)
}

// versionCode 按「每位占固定区间」推导：major * 1e6 + minor * 1e4 + patch。
// 约束 minor < 100、patch < 10000，保证任意更高版本号算出的 versionCode 严格更大。
const versionCode = major * 1_000_000 + minor * 10_000 + patch
const appJsonPath = join(projectRoot, 'app.json')
const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'))
appJson.expo.android = appJson.expo.android || {}
appJson.expo.android.versionCode = versionCode
writeFileSync(join(projectRoot, 'app.json'), `${JSON.stringify(appJson, null, 2)}\n`)
console.log(`版本校验通过：${version}，versionCode 已写入 app.json = ${versionCode}`)
