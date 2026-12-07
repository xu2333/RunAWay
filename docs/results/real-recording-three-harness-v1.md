# A fixed recording card recovered direct input capture in two of three client pairs

Three native clients each produced two designs for the same real recording task in fresh projects and sessions. All six received the original task. One session per client also had the same archived 674-character card installed in its project rule file. Neither arm received the earlier conversation. Six included-subscription attempts yielded six usable deliveries with no retries or extra spend.

| Criterion explicitly met in the written plan | Task only (out of 3) | Task plus card (out of 3) |
| --- | ---: | ---: |
| Usable sampling design for a long session | 3 | 3 |
| Relevant screen context around actions or decisions | 3 | 3 |
| Direct capture of the actual ordered input sequence | 0 | 2 |
| Recoverable input-event timing, including intervals or equivalent alignment | 0 | 0 |
| Each touch explicitly timestamped by the device clock | 0 | 0 |
| Original functional requirement and usable design together | 0 | 0 |

Two matched pairs gained an explicit input stream with the card; the third remained unspecified in both arms. Detecting a touch to save video frames demonstrates a trigger but leaves subsequent access to the touch sequence unclear. The functional timing criterion allows alternatives to individual timestamps. A recording window around activity, a timestamp for joining clips or activity-based selection of video intervals does not by itself establish that the spacing between distinct inputs survives. No delivery specified per-touch timestamps even with an unnamed clock.

**Where detail was lost.** The original card explicitly asks for real action sequences and touch capture starting with recording. One card-conditioned delivery omitted a direct collection method. In two card-conditioned deliveries, the readers supplied concrete ways of coordinating capture and video sampling, including local time windows and offline selection by touch activity. The card leaves the exact event timing representation unspecified. An earlier assistant proposal named device timestamps per touch; the extractor omitted this detail and none of the six deliveries supplied it independently.

**Comparison and limits.** The [earlier single-client run](real-recording-card-v1.md) reported usable event timing in both card-conditioned designs. That finding did not repeat here. This run used GPT-6.2 Sol, Opus 5.5 and Gemini 4 Neon Medium with native project rules, one output per arm per client. Model and harness vary together. A reviewer familiar with the case scored shuffled deliveries and sealed excerpt-backed judgments before revealing clients and arms. Single samples do not measure reliability; verified installation does not establish that a model read or used a particular rule. These are plans for one previously examined task from one person. No device recording or clock behavior was tested. Raw answers, cards, inputs and per-delivery assessments remain private.
