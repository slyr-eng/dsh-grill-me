# grill-me for DeepSeek Harness

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle that packages the
`grill-me` interview skill. Say **“grill me”** and it interrogates your plan or design until you
share one understanding of it.

**What makes this one different from a one-question-at-a-time interview:** it shows the decision
tree first, asks the next **3–4 provably independent decisions as a single batch**, narrows to single
follow-ups only when an answer opens a new branch, **stops on an explicit condition**, and hands back
a **decision record** you can save to a file. Fewer round trips, a bounded interview, and a result
that survives the session.

- No runtime plugin code and no npm dependencies — one patch row that points the DSH-shipped
  `@deepseek-ai/dsh-skill-filesystem` provider at the skill folder in this package. The patch
  evaluates a single path expression; it opens no network connection and writes no file.
- Declares the DSH versions it was built for (`engines.dsh`), and documents both failure modes —
  silent and loud — instead of leaving you to guess.
- Localized display metadata (English, 中文) and a plugin detail page.

## Install

```sh
# straight from GitHub, into a named profile
dsh plugin --profile <profile> add github:slyr-eng/dsh-grill-me
```

Or in the Harness UI: **Plugins → Add plugin** and pick the local directory. Or let the agent do it
with `plugin_manager` → `install_bundle`. There is no npm release — everything installs from this
repository.

Installing a bundle can activate through hot reload; open a new session afterwards so the session
skill catalog is rebuilt. Then check **Plugins** for the `Grill me` row and its
`grill-me-skill-filesystem` entry.

**If the GitHub install fails on Windows** with `ERR_PNPM_GIT_RESOLVE_FAILED` /
`SEC_E_NO_CREDENTIALS`, git cannot authenticate to github.com over HTTPS on that machine. Either
configure a credential helper, or install from a local copy: clone the repository (or download a
release archive) and add it as a local directory / `file:` dependency.

## Use

Trigger it by asking to stress-test a plan or poke holes in a design, by saying **“grill me”**, or
explicitly with **`/grill-me`** — the skill is user-invocable as well as model-invocable.

One round looks like this:

1. It reads what the codebase and files can answer, tells you what it verified, and shows the
   decision tree: settled, this batch, still open.
2. It asks the next 3–4 independent questions in one question popup — 2–4 concrete options each, the
   recommended one first. A batch only ever holds questions whose options stay valid no matter how
   the others are answered; a high-stakes decision gets a batch of its own.
3. You answer the batch; it acknowledges in 1–2 sentences and posts the next batch. A single
   follow-up appears when an answer opened a new branch, a question was skipped, two answers
   conflict, or a batched question turned out to depend on another answer.
4. It stops when every branch is settled, when a whole batch produced no new branch, when you say
   stop, or after six batches — and it names the condition that ended the interview.
5. It ends with a decision record: each decision with its reason, the options rejected, and anything
   still open. It offers to write that to a file; it writes only if you agree. It does **not** start
   implementing — the next step is yours to ask for.

If the question popup is unavailable, it falls back to the same questions as plain-text numbered
options. A skipped question is never recorded as a decision.

**Turn it off** without uninstalling: toggle the `grill-me-skill-filesystem` row in **Plugins**, or
set `disabled: true` on that row in the profile's `cordis.patch.yml`.

## Compatibility

| | |
| --- | --- |
| DSH | `>=0.2.2-rc.0` (declared in `engines.dsh`) |
| Node | `>=22.3` — the patch expression uses `process.getBuiltinModule`, added in Node 22.3. DSH ships its own Node (v24 on `0.2.2-rc.5`), so this only matters if you run the loader yourself |
| npm dependencies | none |

The bundle inserts one row of `@deepseek-ai/dsh-skill-filesystem`, a package DSH ships, and relies on
its `providerName` / `includeDefaultRoots` / `bundledSkillDir` config fields.

### Failure modes

There are two, and they look nothing alike.

**Silent — the row mounts and publishes nothing.** If a future DSH renames or drops
`bundledSkillDir` / `includeDefaultRoots` / `providerName`, or stops scanning
`skills/<name>/SKILL.md`, the skill simply disappears from the catalog with no error.

**Loud — the profile fails to load.** The patch resolves its own package with
`createRequire(baseUrl).resolve('@slyr/dsh-grill-me/package.json')`. If `baseUrl` is not defined in
the loader context, or the package cannot be resolved under that exact name — a fork that renamed
the `name` field, an alias install, a directory renamed away from the package identity — the patch
throws while the profile is being composed, which can take the whole profile down rather than just
this skill. Keep the directory name, the `name` field in `package.json`, and the specifier in
`cordis.patch.yml` in sync; `./package.json` is exported from `package.json` so the resolution
works.

Check it in this order after a DSH upgrade or a failed install:

1. `cordis_inspect_query` → `Config.listConfigs` with `name: "@deepseek-ai/dsh-skill-filesystem"`:
   an `include:grill-me-skill-filesystem` entry must exist with status `schema`. If the profile does
   not load at all, dump the composed config instead (`--dump-config`) and look for the same row.
2. A new session's skill catalog must list `grill-me`.
3. `skill` with `name: "grill-me"` must return the body, with its resource base pointing at this
   package's `skills/grill-me`.
4. If the row is missing or the fields changed: edit `cordis.patch.yml` and reinstall. `SKILL.md`
   never needs to change for that.
5. If `@deepseek-ai/dsh-skill-filesystem` is gone entirely: this bundle needs a small Host plugin
   that registers a provider with `ctx.skills.registerProvider()` instead.

### Name collisions

This bundle registers its own provider row with `bundledSkillDir`, which the filesystem provider
scans at **rank 600 — the lowest rank in its table**. The skill registry resolves duplicate names
first-wins and hides the losers without a diagnostic. So if a `grill-me` skill already exists in a
project root (`.dsh/skills`, `.agents/skills`), a custom skill dir, or your user skill dir, **that
one wins and this bundle silently does nothing**. The same happens if another plugin ships a skill
named `grill-me`.

To check: load `grill-me` with the `skill` tool and look at the resource base in the result — it must
point inside this package's `skills/grill-me`. If it points elsewhere, rename or remove the local
skill.

## What is in here

```
package.json              bundle manifest — dsh.bundle.patch, exports, files, engines
cordis.patch.yml          inserts the skill-filesystem row for this package
skills/grill-me/SKILL.md  the behavior: investigate first, tree, batching, stop conditions, record
locale/{en,zh}.json       Plugins row and detail-page text
docs/DETAIL.md(.zh.md)    detail document (one image)
docs/preview.svg          640x300 illustration
icon.svg / assets/*.png   36x36 vector icon; 180/512 raster icons for storefront cards
LICENSE                   MIT, for this package
NOTICE.md                 provenance: what came from the original skill and what did not
```

## Relationship to the original skill

The interview workflow comes from [`RobMitt/grill-me-skill`](https://github.com/RobMitt/grill-me-skill),
a Claude Code / Cowork skill. This package is a DSH re-implementation: the body was rewritten for
this host (`ask_user_question` instead of `AskUserQuestion`), the asking rhythm was changed to
batched questions, and a plain-text fallback, skip semantics, explicit stop conditions and a
decision record were added. The original repository ships no license file, and no text is copied
from it — see [NOTICE.md](NOTICE.md).

An earlier, unrelated DSH port exists on npm as `dsh-grill-me@0.1.0` (author `satan9394`, MIT); its
repository no longer resolves. This package is not derived from it and differs in the batched
questioning, the zero-code delivery and the declared version compatibility.

## License

MIT — see [LICENSE](LICENSE). The license covers this package only.
