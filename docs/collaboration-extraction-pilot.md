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

The model retained the proposed team size as local context and preserved uncertainty about scope. The source was a selection of historical messages. Later changes outside that selection cannot be recovered. Historical approvals in an export do not authorize new actions. This single reviewed case measures extraction and local export. Downstream agent behavior, repeated extraction and generalization have yet to be measured. One provider call, 12,021 reported input tokens and 2,804 output tokens. Source, quotes and generated personal artifacts stayed out of the public repository.
