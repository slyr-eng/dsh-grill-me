/**
 * grill-me — bundled skill provider.
 *
 * Registers the `grill-me` skill on `ctx.skills` and serves its body from
 * `skills/grill-me/SKILL.md`. The provider contract lives on the injected
 * `skills` service, so this module imports Node built-ins only: no runtime
 * dependencies, no network, no writes.
 *
 * `DESCRIPTION` must stay equal to the SKILL.md frontmatter description;
 * `npm run verify` fails when the two drift. It is kept here rather than parsed
 * at discovery time so listing the catalog never depends on reading the file.
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const PROVIDER_NAME = 'grill-me'
const SKILL_NAME = 'grill-me'
const SKILL_URL = new URL('../skills/grill-me/SKILL.md', import.meta.url)

/** Lowest packaged-skill precedence (`BUNDLED_SKILL_RANK` in `@deepseek-ai/dsh-skill`). */
const BUNDLED_SKILL_RANK = 600

const DESCRIPTION = 'Interview the user about a plan or design until every branch of the decision tree is settled, then hand back a decision record. Asks the next 3-4 independent decisions as one batch through the question popup, looks up what the codebase can answer instead of asking, stops on an explicit condition, and never starts implementing. Use when the user says "grill me", or wants a plan stress-tested or holes poked in a design before building.'

const INVOCATION = Object.freeze({ modelInvocable: true, userInvocable: true })

const RESOURCE_BASE = Object.freeze({
  kind: 'directory',
  path: fileURLToPath(new URL('../skills/grill-me/', import.meta.url)),
})

const CANDIDATE = Object.freeze({
  name: SKILL_NAME,
  description: DESCRIPTION,
  invocation: INVOCATION,
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: RESOURCE_BASE,
  rank: BUNDLED_SKILL_RANK,
  locator: SKILL_URL,
})

/** Cordis plugin name. */
export const name = 'grill-me'

/** Service required by the bundled provider. */
export const inject = ['skills']

/** Register the bundled `grill-me` provider on `ctx.skills`. */
export function apply (ctx) {
  ctx.skills.registerProvider(() => ({
    name: PROVIDER_NAME,
    list: () => Promise.resolve([CANDIDATE]),
    async get () {
      const body = await readFile(SKILL_URL, 'utf8')
      return {
        name: CANDIDATE.name,
        description: CANDIDATE.description,
        invocation: CANDIDATE.invocation,
        provider: CANDIDATE.provider,
        source: CANDIDATE.source,
        resourceBase: CANDIDATE.resourceBase,
        content: stripFrontmatter(body),
      }
    },
  }))
}

/** Remove a leading YAML frontmatter block, keeping the Markdown body verbatim. */
function stripFrontmatter (text) {
  const match = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/.exec(text)
  return (match === null ? text : text.slice(match[0].length)).trim()
}
