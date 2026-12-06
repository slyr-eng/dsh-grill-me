# grill-me for DeepSeek Harness

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle that packages the
`grill-me` interview skill. Say **“grill me”** and it interrogates your plan or design until you
share one understanding of it.

**What makes this one different from a one-question-at-a-time interview:** it lays the decision
tree out first and asks the next **3–6 independent decisions as a single batch**, then narrows to
single follow-ups only when an answer opens a new branch. Fewer round trips, same coverage.

- No executable code, no npm dependencies — one patch row that points the DSH-shipped
  `@deepseek-ai/dsh-skill-filesystem` provider at the skill folder in this package.
- Declares the DSH versions it was built for (`engines.dsh`), and documents what a mismatch looks
  like instead of failing silently.
- Localized display metadata (English, 中文) and a plugin detail page.

## Install

```sh
# straight from GitHub, into a named profile
dsh plugin --profile <profile> add github:slyr-eng/dsh-grill-me
```

Or in the Harness UI: **Plugins → Add plugin** and pick the local directory. Or let the agent do it
with `plugin_manager` → `install_bundle`. There is no npm release yet — everything installs from
this repository.

Installing a bundle can activate through hot reload; open a new session afterwards so the session
skill catalog is rebuilt. Then check **Plugins** for the `Grill me` row and its
`grill-me-skill-filesystem` entry.

## Use

Trigger it with **“grill me”**, or ask to stress-test a plan / poke holes in a design.

One round looks like this:

1. It reads the request, lays out the decision tree, and asks the next 3–6 independent questions in
   one question popup — 2–4 concrete options each, the recommended one first.
2. You answer the batch; it acknowledges in 1–2 sentences and posts the next batch. A single
   follow-up appears only when an answer opened a new branch, a question was skipped, or two
   answers conflict.
3. Anything the codebase or files can answer, it looks up instead of asking you.
4. When every branch is settled it prints a concise summary of the decisions. It does **not** start
   implementing — the next step is yours to ask for.

If the question popup is unavailable, it falls back to the same questions as plain-text numbered
options. A skipped question is never recorded as a decision.

**Turn it off** without uninstalling: toggle the `grill-me-skill-filesystem` row in **Plugins**, or
set `disabled: true` on that row in the profile's `cordis.patch.yml`.

## Compatibility

| | |
| --- | --- |
| DSH | `>=0.2.2-rc.0` (declared in `engines.dsh`) |
| Node | `>=22` |
| npm dependencies | none |

The bundle inserts one row of `@deepseek-ai/dsh-skill-filesystem`, a package DSH ships, and relies on
its `providerName` / `includeDefaultRoots` / `bundledSkillDir` config fields. If a future DSH renames
or drops them, the skill disappears from the catalog **without an error** — the row mounts, finds no
skill directory, and publishes nothing.

Check it in this order after a DSH upgrade:

1. `cordis_inspect_query` → `Config.listConfigs` with `name: "@deepseek-ai/dsh-skill-filesystem"`:
   an `include:grill-me-skill-filesystem` entry must exist with status `schema`.
2. A new session's skill catalog must list `grill-me`.
3. `skill` with `name: "grill-me"` must return the body, with its resource base pointing at this
   package's `skills/grill-me`.
4. If the row is missing or the fields changed: edit `cordis.patch.yml` and reinstall. `SKILL.md`
   never needs to change for that.
5. If `@deepseek-ai/dsh-skill-filesystem` is gone entirely: this bundle needs a small Host plugin
   that registers a provider with `ctx.skills.registerProvider()` instead.

## What is in here

```
package.json              bundle manifest — dsh.bundle.patch, exports, files, engines
cordis.patch.yml          inserts the skill-filesystem row for this package
skills/grill-me/SKILL.md  the behavior: batching rules, question format, flow, fallbacks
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
batched questions, and a plain-text fallback plus skip semantics were added. The original repository
ships no license file, and no text is copied from it — see [NOTICE.md](NOTICE.md).

An earlier, unrelated DSH port exists on npm as `dsh-grill-me@0.1.0` (author `satan9394`, MIT); its
repository no longer resolves. This package is not derived from it and differs in the batched
questioning, the zero-code delivery and the declared version compatibility.

## License

MIT — see [LICENSE](LICENSE). The license covers this package only.