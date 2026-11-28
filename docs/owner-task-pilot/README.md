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
