#!/usr/bin/env node
/**
 * Writes `index.json`, the DSH plugin market index (format 1) for this bundle.
 *
 *   node scripts/build-index.mjs [--commit <sha>] [--timestamp <unix-seconds>]
 *
 * The index pins one exact Git commit: DSH installs `git+<url>#<commit>`, so
 * the commit must already contain the plugin code and must not move afterwards.
 * Run this after committing the release (tag first, then build), then commit
 * the generated `index.json` on top — the pinned commit stays valid because it
 * is an ancestor of the commit that carries the index.
 *
 * Serve the file over https (raw.githubusercontent.com works) and add its URL
 * in Plugins → Discover, or with the `plugin_market` tool.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))

const REPO_URL = 'https://github.com/slyr-eng/dsh-grill-me'
const REPO_SLUG = 'slyr-eng/dsh-grill-me'
const CATEGORY = 'skill'
const ICON_PATH = 'assets/icon-180.png'

function arg (flag) {
  const at = process.argv.indexOf(flag)
  return at === -1 ? undefined : process.argv[at + 1]
}

const commit = (arg('--commit') ?? execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: fileURLToPath(root),
  encoding: 'utf8',
})).trim()
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`not a full commit SHA: ${commit}`)

const timestamp = Number(arg('--timestamp') ?? Math.floor(Date.now() / 1000))
if (!Number.isInteger(timestamp) || timestamp < 0) throw new Error(`invalid timestamp: ${timestamp}`)

const index = {
  format: 1,
  title: { en: 'grill-me', zh: 'grill-me' },
  metadata: {
    categories: { [CATEGORY]: { title: { en: 'Skill', zh: '技能' } } },
  },
  plugins: [
    {
      name: pkg.name,
      title: { en: 'Grill me', zh: 'Grill me' },
      description: {
        en: 'Interview your plan or design until every branch of the decision tree is settled. Shows the tree, asks the next 3-4 independent decisions as one batch, looks up what the codebase can answer instead of asking, stops on an explicit condition, and hands back a decision record you can save.',
        zh: '围绕你的方案或设计逐层追问，直到决策树每个分支都定下来。先亮决策树，一次问 3–4 个彼此独立的待定事项，能自己查的不问，满足明确的停止条件就收尾，并输出一份可落盘的决策记录。',
      },
      icon: `https://raw.githubusercontent.com/${REPO_SLUG}/${commit}/${ICON_PATH}`,
      author: '糖醋里脊',
      homepage: `${REPO_URL}#readme`,
      repository: { url: REPO_URL },
      metadata: { category: CATEGORY, keywords: ['grill-me', 'skill', 'design-review', 'decision-tree'] },
      versions: [
        {
          version: pkg.version,
          publishTimestamp: timestamp,
          source: { type: 'git', url: REPO_URL, commit },
          engines: { dsh: pkg.engines.dsh },
        },
      ],
    },
  ],
}

writeFileSync(new URL('index.json', root), `${JSON.stringify(index, null, 2)}\n`)
console.log(`index.json: ${pkg.name}@${pkg.version} -> ${commit.slice(0, 7)}`)
