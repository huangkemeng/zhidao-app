#!/usr/bin/env node
/**
 * 从 CHANGELOG.md 提取当前版本的发布说明，写成 release-body.md 供 `gh release edit --notes-file` 使用。
 *
 * 用法：node scripts/release-notes.mjs [tag]
 * tag 默认取 GITHUB_REF_NAME（CI），也可显式传 v1.0.0；去掉前缀 v 后按版本号匹配 CHANGELOG 里的 ## 标题。
 * 找不到对应段落时以退出码 1 结束：发版必须写发布说明（见 AGENTS.md「版本与发布」），没有说明就不允许发布。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const outFile = join(projectRoot, 'release-body.md')

const tag = (process.argv[2] || process.env.GITHUB_REF_NAME || '').trim()
const version = tag.replace(/^v/i, '')

/** 安装包与校验和的固定说明，附在版本说明后面 */
const FOOTER = [
  '---',
  '',
  '**下载安装包**',
  '',
  '- Android：`zhidao-<版本号>.apk`，下载后直接安装；系统提示「未知来源应用」时允许一次即可',
  '- `checksums-android.txt` 是安装包的 SHA256 校验和，可用来核对文件完整性',
  '- iOS 安装包暂未提供；桌面端与网页端见 [zhidao-desktop](https://github.com/huangkemeng/zhidao-desktop) 与 [zhidao-web](https://github.com/huangkemeng/zhidao-web)',
].join('\n')

/**
 * 取出 `## <version>` 到下一个 `## ` 之间的内容。
 * 标题允许写成 `## [1.0.0] - 2027-01-01` 或 `## 1.0.0`。
 */
function sectionOf(text, target) {
  if (!target) return ''
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const heading = new RegExp(`^##\\s*\\[?v?${escaped}\\]?`)
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => heading.test(line))
  if (start === -1) return ''
  let end = lines.length
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith('## ')) {
      end = i
      break
    }
  }
  return lines
    .slice(start + 1, end)
    .join('\n')
    .trim()
}

if (!version) {
  console.error('没有拿到版本号：请传入 tag 或设置 GITHUB_REF_NAME')
  process.exit(1)
}

const changelog = readFileSync(join(projectRoot, 'CHANGELOG.md'), 'utf8')
const section = sectionOf(changelog, version)

if (!section) {
  console.error(`CHANGELOG.md 里没有 ${version} 的段落，拒绝发布不带说明的版本。`)
  console.error(`请在 CHANGELOG.md 顶部补上「## [${version}] - YYYY-MM-DD」段落并提交推送，`)
  console.error('然后在 Actions 里重跑该 tag 的 publish job（不要移动已推送的 tag）。')
  process.exit(1)
}

const body = `知到 App ${version}\n\n${section}\n\n${FOOTER}\n`

writeFileSync(outFile, body)
console.log(`已生成 release-body.md（版本 ${version}）`)
