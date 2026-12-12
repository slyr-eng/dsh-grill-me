# Provenance / 来源说明

This package re-implements, for DeepSeek Harness, the interview workflow published as
[`RobMitt/grill-me-skill`](https://github.com/RobMitt/grill-me-skill) (a Claude Code / Cowork skill).

What that means in practice:

- **Only the mechanism is carried over** — interview relentlessly about a plan or design, walk the
  decision tree branch by branch, one decision per question, 2–4 concrete options, look up what the
  codebase can answer instead of asking, acknowledge briefly, end with a summary.
- **Every line of text here was written for this package.** The skill body was rewritten for DSH:
  the question channel is `ask_user_question`, the asking rhythm is batched (3–4 provably
  independent questions per batch, with the decision tree shown first), and a plain-text fallback,
  skip semantics, explicit stop conditions and a decision record were added.
- **The original repository carries no license file.** No code or text is copied from it, and this
  package does not claim or relicense anything that repository may own. `LICENSE` (MIT) covers the
  contents of this package only.
- An earlier DSH port of the same idea exists on npm as `dsh-grill-me@0.1.0` (satan9394, MIT). Its
  repository no longer resolves. This package is an independent implementation and is not derived
  from it; it differs in the batched asking rhythm, the single small Host plugin that delivers the
  skill and the declared version
  compatibility.

If you are the author of the original skill and want the attribution changed or this package taken
down, open an issue on the repository that hosts it.