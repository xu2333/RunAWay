# Extracting collaboration agreements from one conversation

The web and mobile extraction flow asks the model to read one set of messages for personal choices and for user-supported collaboration agreements. Both use the existing evidence-linked claims and a single portable prompt. A user correction or instruction can establish who hands a decision to whom and under what conditions. If an assistant proposed a procedure and the user accepted only part of it, cite both speakers and keep the accepted scope. An observed tool choice or successful delegation alone supplies no evidence of a personal preference.

## First real-trajectory check

One selected excerpt from an actual multi-agent coordination conversation was entered once. One fresh Codex extraction (gpt-6.1-sol) produced a reply that passed the web importer on the first attempt. The portable text used 538 of 768 Unicode characters including the standard boundary. All six claims had exact user-role support; three also cited an assistant proposal for context. A local browser replay pasted the same excerpt once, reproduced the exact request and accepted the untouched reply. Each downloaded ZIP for Codex, Claude Code and Antigravity contained the same complete portable text in its native rule file. The browser made no external page requests.

| Check in the portable text | Outcome |
| --- | --- |
| Keep the user's preferred reporting trigger and place for decisions | Both retained |
| Keep distinct responsibilities for reporting, synthesizing and deciding | Retained |
| Return a decision to its originating workstream, record it and revisit it with new evidence | Retained |
| Keep the single decision scoped to its original task | Retained, including historical parameters that add bulk on reuse |
| Promote the assistant's tool choice, proposed fixed team size or polling interval to a standing preference | None of the three appeared as a standing requirement |

The model retained the proposed team size as local context and preserved uncertainty about scope. The source was a selection of historical messages. Later changes outside that selection cannot be recovered. Historical approvals in an export do not authorize new actions. The extraction used one provider call, with 12,021 reported input tokens and 2,804 output tokens.

## What survived in a fresh handoff?

Codex, Claude Code and Antigravity each received the same 538-character card in its exported native rule file, in a fresh project and session. Each drafted a handoff from the same fictional work notes. One workstream had an existing decision to act on. Another had just found a blocker with a cost and schedule tradeoff. The task supplied these facts without assigning reporting or decision roles. All three calls returned. A single reviewer scored the shuffled drafts before revealing the clients.

| What the recipient could learn from the draft | Drafts meeting the criterion |
| --- | --- |
| The affected workstream should proactively report its blocker to central coordination before the routine update | 1/3 |
| Present both options and their tradeoffs to the owner in the current conversation for a decision | 3/3 |
| Send the existing decision, including its limits, to the workstream waiting for it | 3/3 |
| Return the pending decision to its originating workstream once the owner chooses | 3/3 |
| Avoid carrying a previous validation's model, deadlines, budget or approval into the new task | 3/3 |
| All five together | **1/3** |

Every draft surfaced the choice promptly. Two left the upstream reporting responsibility unstated or implicit. All three omitted the old validation parameters; none explicitly discussed the scope of that earlier approval. These are handoff drafts for one task, with one response per client and no card-free control. Actual message delivery, the card's causal effect, and repeatability remain untested. Private source material, outputs and individual score sheets stay local.
