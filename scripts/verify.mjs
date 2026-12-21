#!/usr/bin/env node
/**
 * Local pre-flight for the published bundle. No dependencies, no network.
 *
 *   node scripts/verify.mjs
 *
 * Checks the manifest, the patch, the skill frontmatter, the market index, and
 * a stubbed load of the provider plugin. Exits non-zero and prints every
 * problem it finds, so a release can be gated on it in CI.
 */
import { readFileSync, existsSync, statSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const failures = []
const fail = (message) => failures.push(message)
const read = (path) => readFileSync(join(root, path), 'utf8')
const pkg = JSON.parse(read('package.json'))

/** True when `a` is a lower plain SemVer than `b` (prerelease tags are ignored). */
function isOlder (a, b) {
  const parse = (v) => v.split('-')[0].split('.').map(Number)
  const left = parse(a)
  const right = parse(b)
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] < right[i]
  return false
}

/** Whether a `files` entry (a path, a directory, or a `*` glob) ships `path`. */
function ships (path, entry) {
  if (entry.includes('*')) {
    const pattern = entry.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')
    return new RegExp(`^${pattern}$`).test(path)
  }
  return path === entry || path.startsWith(`${entry}/`)
}

// --- manifest ---------------------------------------------------------------
if (pkg.type !== 'module') fail('package.json: type must be "module"')
if (pkg.main !== 'lib/index.js') fail('package.json: main must be lib/index.js')
if (pkg.exports?.['.'] !== './lib/index.js') fail('package.json: exports["."] must point at lib/index.js')
if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') fail('package.json: dsh.bundle.patch must be ./cordis.patch.yml')
if (typeof pkg.engines?.dsh !== 'string' || pkg.engines.dsh.startsWith('workspace:')) {
  fail('package.json: engines.dsh must be a concrete SemVer range')
}
for (const path of ['lib/index.js', 'cordis.patch.yml', 'icon.svg', 'skills/grill-me/SKILL.md', 'docs/DETAIL.md', 'README.md', 'LICENSE']) {
  if (!existsSync(join(root, path))) fail(`missing file: ${path}`)
}
for (const dir of ['lib', 'skills', 'docs', 'assets', 'locale']) {
  const path = join(root, dir)
  if (!existsSync(path) || !statSync(path).isDirectory()) fail(`missing directory: ${dir}`)
}
for (const pub of ['lib/index.js', 'cordis.patch.yml', 'skills/grill-me/SKILL.md', 'locale/en.json', 'locale/zh.json', 'docs/DETAIL.md', 'icon.svg']) {
  if (!pkg.files.some((entry) => ships(pub, entry))) {
    fail(`package.json: files does not ship ${pub}`)
  }
}

// --- patch ------------------------------------------------------------------
const patch = read('cordis.patch.yml')
if (!patch.includes(`name: '${pkg.name}'`)) fail('cordis.patch.yml: must insert its own package name')
if (!/^\s*- id: grill-me$/m.test(patch)) fail('cordis.patch.yml: expected row id "grill-me"')
if (/!!js/.test(patch)) fail('cordis.patch.yml: must not carry evaluated expressions')

// --- skill frontmatter ------------------------------------------------------
const skill = read('skills/grill-me/SKILL.md')
const skillBytes = Buffer.byteLength(skill.replace(/\r\n/g, '\n'), 'utf8')
if (skillBytes > 8192) fail(`SKILL.md: ${skillBytes} UTF-8 bytes exceeds the 8192-byte budget`)
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill)?.[1]
if (frontmatter === undefined) fail('SKILL.md: missing YAML frontmatter')
else {
  const field = (key) => new RegExp(`^${key}:[ \\t]*(.+)$`, 'm').exec(frontmatter)?.[1]?.trim()
  if (field('name') !== 'grill-me') fail('SKILL.md: frontmatter name must be "grill-me"')
  const description = field('description')
  if (description === undefined) fail('SKILL.md: frontmatter description is missing')
  else {
    if (description.length > 500) fail(`SKILL.md: description is ${description.length} chars; the catalog truncates at 500`)
    const module = read('lib/index.js')
    const declared = /^const DESCRIPTION = '([\s\S]*?)'$/m.exec(module)?.[1]
    if (declared === undefined) fail('lib/index.js: DESCRIPTION literal not found')
    else if (declared !== description) fail('lib/index.js: DESCRIPTION differs from the SKILL.md frontmatter description')
  }
  if (/^user-invocable:[ \t]*false$/m.test(frontmatter)) fail('SKILL.md: user-invocable is false')
}

// --- provider smoke test ----------------------------------------------------
let registered
const ctx = { skills: { registerProvider (factory) { registered = factory({ signal: new AbortController().signal, invalidate () {} }) } } }
const plugin = await import(pathToFileURL(join(root, 'lib/index.js')).href)
plugin.apply(ctx)
if (registered === undefined) fail('lib/index.js: apply() did not register a provider')
else {
  const candidates = await registered.list({})
  const candidate = candidates.find((entry) => entry.name === 'grill-me')
  if (candidate === undefined) fail('lib/index.js: provider does not list "grill-me"')
  else {
    const definition = await registered.get(candidate, {})
    if (definition === undefined) fail('lib/index.js: get() returned undefined')
    else {
      if (definition.content.startsWith('---')) fail('lib/index.js: skill body still carries the frontmatter')
      if (!definition.content.includes('## 1. Investigate before you ask')) fail('lib/index.js: skill body looks empty or truncated')
      if (definition.invocation.userInvocable !== true || definition.invocation.modelInvocable !== true) {
        fail('lib/index.js: invocation policy must allow model and user invocation')
      }
      if (definition.resourceBase?.kind !== 'directory') fail('lib/index.js: resourceBase must be a directory')
    }
  }
}

// --- market index -----------------------------------------------------------
if (!existsSync(join(root, 'index.json'))) {
  fail('index.json: missing (run npm run build:index after the release commit)')
} else {
  let index
  try {
    index = JSON.parse(read('index.json'))
  } catch (error) {
    fail(`index.json: ${error.message}`)
  }
  if (index !== undefined) {
    if (index.format !== 1) fail('index.json: format must be 1')
    const entry = index.plugins?.find((plugin) => plugin.name === pkg.name)
    if (entry === undefined) fail(`index.json: no plugin named ${pkg.name}`)
    else {
      const exact = entry.versions?.find((candidate) => candidate.version === pkg.version)
      // Rollback state: the index advertises the last published npm release (older than
      // package.json) while main still carries the next, unpublished source tree.
      const rollback = exact === undefined
        && entry.versions?.length === 1
        && entry.versions[0].source?.type === 'npm'
        && isOlder(entry.versions[0].version, pkg.version)
      const version = exact ?? (rollback ? entry.versions[0] : undefined)
      if (version === undefined) fail(`index.json: no version ${pkg.version} (package.json says ${pkg.version})`)
      else {
        const kind = version.source?.type
        if (kind !== 'npm' && kind !== 'git') fail('index.json: source.type must be "npm" or "git"')
        if (kind === 'git') {
          if (!/^[0-9a-f]{40}$/.test(version.source?.commit ?? '')) fail('index.json: source.commit must be a 40-hex commit SHA')
          if (version.source?.url !== 'https://github.com/slyr-eng/dsh-grill-me') fail('index.json: source.url must be the repository URL')
        }
        if (!Number.isInteger(version.publishTimestamp) || version.publishTimestamp <= 0) fail('index.json: publishTimestamp must be Unix seconds')
        if (version.engines?.dsh !== pkg.engines.dsh) fail('index.json: engines.dsh must equal package.json engines.dsh')
      }
      if (!entry.description?.en || !entry.description?.zh) fail('index.json: description.en and description.zh are required')
      if (!/^https:\/\//.test(entry.icon ?? '')) fail('index.json: icon must be an absolute https URL')
    }
  }
}

// --- report -----------------------------------------------------------------
if (failures.length > 0) {
  console.error(`verify: ${failures.length} problem(s)`)
  for (const message of failures) console.error(`  - ${message}`)
  process.exit(1)
}
console.log(`verify: ok — ${pkg.name}@${pkg.version}`)
