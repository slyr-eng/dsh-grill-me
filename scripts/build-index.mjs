#!/usr/bin/env node
/**
 * Writes `index.json`, the DSH plugin market index (format 1) for this bundle.
 *
 *   node scripts/build-index.mjs --npm --timestamp <unix-seconds>
 *   node scripts/build-index.mjs [--commit <sha>] [--timestamp <unix-seconds>]
 *
 * `--npm` lists the exact published version and installs it from the registry;
 * that is what the published bundle uses, since it needs no git on the client.
 * Without `--npm` the entry pins a Git commit instead, for a repository-only
 * release.
 *
 * The file is served over https (raw.githubusercontent.com works). Add its URL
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

const useNpm = process.argv.includes('--npm')
const timestamp = Number(arg('--timestamp') ?? Math.floor(Date.now() / 1000))
if (!Number.isInteger(timestamp) || timestamp <= 0) throw new Error(`invalid timestamp: ${timestamp}`)

let source
let icon
if (useNpm) {
  source = { type: 'npm' }
  icon = `https://raw.githubusercontent.com/${REPO_SLUG}/main/${ICON_PATH}`
} else {
  const commit = (arg('--commit') ?? execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: fileURLToPath(root),
    encoding: 'utf8',
  })).trim()
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`not a full commit SHA: ${commit}`)
  source = { type: 'git', url: REPO_URL, commit }
  icon = `https://raw.githubusercontent.com/${REPO_SLUG}/${commit}/${ICON_PATH}`
}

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
      icon,
      author: '糖醋里脊',
      homepage: `${REPO_URL}#readme`,
      repository: { url: REPO_URL },
      metadata: { category: CATEGORY, keywords: ['grill-me', 'skill', 'design-review', 'decision-tree'] },
      versions: [
        {
          version: pkg.version,
          publishTimestamp: timestamp,
          source,
          engines: { dsh: pkg.engines.dsh },
        },
      ],
    },
  ],
}

writeFileSync(new URL('index.json', root), `${JSON.stringify(index, null, 2)}\n`)
console.log(`index.json: ${pkg.name}@${pkg.version} <- ${useNpm ? 'npm' : source.commit.slice(0, 7)}`)
