# grill-me playbook (examples only)

This file is optional. The rules live in `../SKILL.md`; these examples make edge cases concrete.
Read it once when a plan is complex or a judgement is unclear, then go back to the rules.

## Branch scan: a personal knowledge base

Plan: "I want to build a personal knowledge base this month."

- Goal and success: is success writing more notes, or retrieving the right note later? That choice
  changes what to build.
- Scope and first slice: one user, one device, or a first slice that only captures reading notes?
- Resources and constraints: how many hours a week, which tools already exist, any sensitive data?
- Failure and reversibility: what would make the user abandon it, and which export/migration would
  be hard to undo?
- External commitments: will anyone else read or contribute, and must the data outlive the tool?

After pruning, a material branch might be: "capture-only vs capture-and-review" (changes scope and
success), or "local-only vs sync" (hard to reverse once notes accumulate). "Which icon to use" is
not material; leave it as a reversible assumption. Show only the compact tree to the user; keep this
worksheet to yourself.

## Independence check: storage and sync

Candidate batch:

- `storage`: local files vs cloud account
- `sync`: one-way backup vs two-way merge

The storage answer changes which sync options are valid and which one should be recommended, so
this pair fails both independence tests. Ask `storage` first, then ask `sync` in the next batch. A
genuinely independent pair would be "Who is the primary user?" and "What is the hard deadline?";
neither answer changes the other's options or recommendation.

## Boundary scripts

**Skip twice in a row (high impact).** "You have skipped `where-to-store` twice in a row. I will not
ask again and will leave it open with no adopted default. Options: local-first vs cloud; impact:
moving later needs export/import; least-regret fallback: local-first, but it is not adopted.
High impact, so do not implement storage until resolved." Parked is not settled.

**Skip twice in a row (low impact, reversible).** "You have skipped `note-format` twice. I will leave
it open and assume Markdown for now; impact if wrong: reformat later; review when sharing starts."
Still open, not a user decision.

**Contradiction.** "Earlier you chose local-only; this answer assumes a shared cloud library. I am
marking the earlier decision superseded and checking which other decisions or assumptions depended
on it, not just the goal anchor. Which constraint changed?" Re-ask the affected branch; never
silently overwrite it.

**Goal drift.** "Your goal changed from 'write more' to 'retrieve faster'. B2 and B4 depended on the
old goal, so they are marked needs recheck and stay unresolved until you confirm. For B2, keep,
revise, or supersede?" Only re-ask affected material branches.

**Weak recommendation in popup fields.** Recommended option: `label: "Plain Markdown files
(Recommended)"`; `description: "Portable and offline; basis: your 'own the data' constraint.
Model tendency; limited evidence. If built-in backlinks matter more, choose hosted."` Do not emit a
plain-text "Recommended:" line outside the popup.

**Cap or user stop.** "We have hit the six-batch cap. Still open: B5 (public sharing) — impact:
privacy and who can edit; options: private link vs no sharing; least-regret default: no sharing;
not adopted because high impact, so do not implement until resolved." Then give the decision record.

**Record provenance.** "B3: local-first storage — reason: user-stated ('I want offline access');
rejected: cloud-only (requires account)." If the user only clicked an option: "reason: not stated."
If you inferred it: "reason: inferred from the option (unconfirmed)."
