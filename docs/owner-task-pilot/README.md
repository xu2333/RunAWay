# Does the card reduce corrections in ordinary work?

One owner's next 20 distinct, newly requested tasks will be enrolled in arrival order. Study administration, reruns, synthetic prompts, retrospective examples and continuations of an enrolled task are ineligible. Tasks with no opportunity for a preference still count. A task that cannot run or whose owner never reviews it remains in its original slot. There is no replacement or early stopping for favorable results.

Before task 1, ten adjacent pairs were independently randomized, one card and one no-card assignment per pair. Both arms use the same normal harness setup in a clean session. The treatment adds the exact fixed, manually compiled card. Existing project rules and the current request apply in both arms. Keep the same harness and model within a pair where possible, and record any deviation. Normal task execution and data permissions still apply. A card's presence must be verified at launch; an assignment alone does not establish exposure.

The private freeze contains all 20 assignments, three source-backed preference descriptions, the exact card, a timestamp and a random salt. Its SHA-256 commitment over canonical UTF-8 JSON is `029e1410c774f418beb4e94ad7d9046544ac9bfbb5fefb48c09c0b8aaa169274`. Tasks and raw material are not in the freeze. Enroll each original request and classify **each rule** before revealing the assignment or seeing the answer: an opportunity from context, explicitly prompted, no opportunity, or unclear. Record the reason locally. The task-only brief given to the control never includes these labels or descriptions.

After delivery, record whether the observable action matches each applicable preference (yes, no, or unclear), alongside concrete evidence. Mark inapplicable rules separately. A match in the no-card arm measures baseline behavior. A match in the card arm also does not by itself establish what caused it.

Count distinct owner messages that correct an existing deliverable within seven days of first delivery or until explicit owner acceptance, whichever comes first. Clarification of a new requirement and messages that only approve a next step do not count. One message correcting several rules counts once; different corrective messages on the same rule count separately. Keep feedback messages and their IDs locally. A reviewed complete window with no corrections earns a zero. Unknown or incomplete follow-up stays missing. Only explicit owner review or a documented complete local observation of the window can close a score.

Publish allocation, counts started/delivered/scored, missing exposure/outcomes, total corrections and corrections per scored task by arm. Report opportunity and observed matching separately, with their own denominators. Report paired differences only for fully observed pairs. The run is exploratory: one owner, different tasks, possibly visible treatment, and 10 tasks per arm. No causal credit for an individual avoided correction.

## Running it locally

Keep the plan, ledger, task files, worker brief and receipts outside the public checkout. The ledger CLI uses exclusive writes and refuses conflicting event IDs. The existing ledger page can merge the study with an old timeline ledger, display per-task evidence and download a private copy or a text-free public summary.

```sh
node scripts/owner_task_ledger.mjs init /private/dir/book.json /private/dir/plan.json
node scripts/owner_task_ledger.mjs append /private/dir/book.json /private/dir/enroll.json
node scripts/owner_task_ledger.mjs brief /private/dir/book.json 1
node scripts/owner_task_ledger.mjs summary /private/dir/book.json
```

Each event has an immutable local id, a timezone-qualified timestamp `at`, a slot (1–20) and a type. Append from a private JSON file. Use stable task/session/message identifiers from the actual work; fixture events belong in a different ledger. The person or process preparing the worker must not append raw source history, opportunity labels or old evaluations to the worker brief. A fresh worker should not have access to the ledger. Record normal project context and any pre-existing memory in the launch evidence.

| Event | Required additional fields |
| --- | --- |
| enroll | `task_id`, original `request`, and `opportunities` (one row per frozen rule, in order) |
| launch | `harness`, `model`, distinct `session`, actual `exposure` (card/no_card/unknown) and local `evidence` |
| deliver | `evidence` identifying the first deliverable |
| observe | `use` for every rule, bound to that first deliverable, before crediting subsequent fixes |
| correction | Distinct owner `message_id`, `message_at`, local `evidence`, and `rule_ids` (possibly empty) |
| close | `basis` (owner_acceptance/complete_window) and local `evidence` |
| missing | `reason` for an irretrievable observation or an aborted task |

Each opportunity/use row is an object with `id`, `value`, and private `evidence`. Opportunity values are `context`, `explicit`, `none`, and `unclear`. Use values are `yes`, `no`, `unclear`, and `not_applicable`. A closed task without corrective messages counts as zero. Partial counts are visible in the local ledger. The public [current totals](summary.json) count corrections only for scored tasks. Refresh them from the validated private book after a task milestone. No public raw prompts, user messages, card text, session identifiers, paths or per-task narratives.

### Enrolling from the project where the work happens

The local adapter connects Codex and Claude Code to the same study book. Start a fresh session in the project, prefix the first ordinary task with `入组：`, and send it once. Use the same session for corrections and acceptance. Both arms see the same marker. Alternatively configure exact project roots to enroll their fresh first requests without a prefix. Use that mode only for projects whose new sessions are eligible work. Existing sessions, study administration, and retrospective deliveries do not enter the pilot. The public count includes only enrolled real tasks.

For a local installation on macOS or Linux, keep the book, adapter config and receipts in an owner-only directory outside the worker project. The config takes an absolute `book` path, a `projects` array of exact working directories, a `marker` string (required if the array is empty), and a private `rubric`. Each frozen rule ID maps to an ordered array of `{pattern,value}` entries. The first matching regular expression supplies context, explicit or none, with the matching text recorded locally. Unmatched rules are unclear. Fix the rubric before task 1. A text match is an intake judgment and can miss relevant project context.

```sh
node scripts/owner_task_install.mjs enable /private/dir/intake.json codex
node scripts/owner_task_install.mjs enable /private/dir/intake.json claude
node scripts/owner_task_review.mjs /private/dir/book.json
```

Review the new hooks in the client and start a fresh session. Codex requires trust in the exact hook definition through `/hooks`. Change `enable` to `disable` to remove this adapter while retaining other hooks. Keep the adapter at a stable path. See the [Codex hook reference](https://developers.openai.com/codex/hooks) and [Claude Code hook reference](https://code.claude.com/docs/en/hooks).

A fresh startup creates an opaque local eligibility token. An unmarked first prompt in marker mode discards it. On enrollment the adapter registers the request and the pre-work opportunity judgments under the ledger lock. Only the assigned card arm emits additional context. The hook returning a card does not establish that the model received or used it, so the launch records exposure as unknown. The adapter captures turn-end replies and subsequent user turns only for enrolled sessions; it does not scan old transcripts. This is local study bookkeeping. The selected client still handles the ordinary task through its normal provider.

In the private reviewer, select the first actual delivery, assess each observable preference and classify subsequent owner messages. A clarifying reply can precede delivery. A correction is counted by message ID; one message may touch several preferences. Explicit acceptance or review of the full seven-day window closes the score. Pending work and unreviewed silence remain open. The window runs from the original delivery receipt even when review happens later. No external model is used to label the data.

The offline integration test drives both native event formats through separate fresh sessions and a single disposable book, including clarification, delivery, correction and acceptance; it also checks concurrent registration and installation/removal. These fixture tasks do not enter the 20-task sample. Run `node --test tests/owner-task-hook.test.mjs` to reproduce it.

A second check ran the installed Claude Code 2.1.322 binary against a local HTTP endpoint returning fixed synthetic replies. In two fresh sessions the endpoint saw the private fixture rule in 1/1 card requests and 0/1 controls. Resuming the first session preserved the delivery, correction and acceptance in order. Reviewing those receipts recorded one correction for the closed fixture and an unknown count for the open control. Reproduce with `python3 scripts/check_owner_task_claude.py`. The public implementation uses no provider credentials for this check. The installed Codex 0.171.0-alpha.13 app server separately discovered all three hooks and reported them untrusted. Codex treatment delivery through the installed hooks remains unverified until native trust and a subsequent receipt.
