# Model quality tiers

The cost engine only recommends a model if its tier **for that task type** meets the user's quality requirement:

| User's requirement | Tiers accepted |
| --- | --- |
| Must stay frontier | frontier |
| Good enough is fine | frontier, strong |
| Cheapest that works | frontier, strong, basic |

`unsuitable` means we never recommend the model for that task, even under "cheapest that works". Legacy models (GPT-5.6 Sol, GPT-4.1, GPT-4o, GPT-4o mini, Claude Sonnet 4.6, Claude Haiku 4.5) can be entered as a *current* model but are never recommended, so their tiers only label the user's current setup.

The tiers are data in `src/lib/domain/catalog.ts`. This file is the evidence for them.

## Sources (all checked 2026-12-17)

| Key | Source | What we use it for |
| --- | --- | --- |
| **AA** | Artificial Analysis Intelligence Index — https://artificialanalysis.ai/leaderboards/models | General capability. Its coding and agentic columns were empty, so we use only the overall index. |
| **AR-T** | Arena Text leaderboard (Dec 15, 2026, 9.48M votes) — https://arena.ai/leaderboard/chat/text | Chat, RAG, summarisation (human preference) |
| **AR-C** | Arena Text Coding (Dec 15, 2026) — https://arena.ai/leaderboard/chat/text/coding | Code generation |
| **AR-W** | Arena WebDev (Dec 15, 2026) — https://arena.ai/leaderboard/code/webdev | Code generation |
| **AR-A** | Arena Agent index — https://arena.ai/leaderboard | Agentic / multi-step |

SWE-bench (https://www.swebench.com/), Terminal-Bench (https://www.tbench.ai/leaderboard) and BFCL (https://gorilla.cs.berkeley.edu/leaderboard.html) were checked but showed no results table we could read (BFCL was last updated 2026-04-12), so they are not used.

## The rule

The tiers come from the AA Intelligence Index, then each task is adjusted using the matching Arena board:

- **frontier**: AA ≥ 55, or top 10 on the Arena board for that task
- **strong**: AA 35–54, or Arena score within about 50 points of the frontier group
- **basic**: AA 10–34
- **unsuitable**: AA below 10 or no public score, for tasks that need reasoning (code generation, agentic, and, for the smallest models, open-ended chat)

## Evidence per model

| Model | AA | Arena evidence | Tiers (chat / classif. / summ. / code / RAG / agentic) |
| --- | --- | --- | --- |
| Claude Fable 5.2 | 65 | AR-T #6 (1,507); AR-W #3 (1,817); AR-A #1 (1,433) | frontier across the board |
| GPT-6.3 Astra | 64 | AR-T #1 (1,549); AR-C #1 (1,581); AR-W #1 (1,949); AR-A 1,340 | frontier across the board |
| Gemini 4 Carbon | 60 | AR-T #2 (1,528); AR-C #3 (1,557); AR-W #7 (1,758); AR-A 1,310 | frontier across the board |
| Claude Opus 5.5 | 59 | AR-T #7 (1,504); AR-C #13 (1,543); AR-W #2 (1,818); AR-A #2 (1,361) | frontier across the board |
| Claude Sonnet 5.5 | 55 | AR-W #5 (1,771); AR-A 1,277 | frontier across the board |
| GPT-6.1 Terra | 51 | AR-A 1,236 | strong across the board |
| DeepSeek V4.1 Flash | 41 | AR-T 1,436; AR-C 1,484; AR-W 1,710 | strong / strong / strong / strong / strong / basic |
| Claude Haiku 5.5 | 37 | on Arena charts, no score shown | strong / strong / strong / basic / strong / basic |
| Gemini 3.8 Flash | — | AR-T #14 (1,496) | strong / strong / strong / strong / strong / basic |
| Gemini 3.1 Pro (preview) | — | on Arena charts, no score shown | strong / strong / strong / strong / strong / basic |
| GPT-6 Luna | 28 | on Arena charts, no score shown | basic / basic / basic / basic / basic / unsuitable |
| Mistral Large 4 | 26 | on Arena charts, no score shown | basic / basic / basic / basic / basic / unsuitable |
| DeepSeek V4 Pro | 23 | AR-T 1,458 | strong / basic / basic / basic / basic / unsuitable |
| Gemini 3.5 Flash-Lite | 12 | on Arena charts, no score shown | basic / basic / basic / unsuitable / basic / unsuitable |
| Mistral Small 4 | 4 | not on Arena | basic / basic / basic / unsuitable / basic / unsuitable |
| gpt-oss-120b (Groq) | 4 | not scored | basic / basic / basic / unsuitable / basic / unsuitable |
| Qwen3.8 27B (Groq) | — | not scored | unsuitable / basic / basic / unsuitable / unsuitable / unsuitable |
| gpt-oss-20b (Groq) | — | not scored | unsuitable / basic / basic / unsuitable / unsuitable / unsuitable |
| Ministral 3 (3B) | — | not scored | unsuitable / basic / unsuitable / unsuitable / unsuitable / unsuitable |

## Where we used judgment

1. **Classification/extraction is never "unsuitable" for small models.** Extracting fields and picking labels from a fixed set is a narrow task. Mistral, Google and OpenAI all position their smallest models for it. We still rate them only "basic", so a user on "good enough is fine" never gets them.
2. **Models with no public score.** Gemini 3.8 Flash and Gemini 3.1 Pro have no AA score. We placed 3.8 Flash as "strong" on its Arena Text rank (#14, 1,496, only 8 points below Opus 5.5's 1,504). We placed 3.1 Pro as "strong" because it is Google's previous-generation Pro model and still sold at Pro prices; this is the weakest placement in the table. Neither is "strong" for agentic work, because we found no agent benchmark for them.
3. **DeepSeek V4 Pro vs V4.1 Flash.** The two sources disagree: Arena Text ranks V4 Pro above Flash (1,458 vs 1,436), but AA ranks Flash far higher (41 vs 23). V4.1 Flash is the newer model (December 2026). We trust AA for everything except chat, where Arena's human-preference vote is the more direct measure.
4. **Claude Haiku 5.5 on code and agentic work.** AA 37 says "strong" overall, but we found no code or agent score, so we kept it at "basic" for those two tasks.
5. **Agentic tasks are the strictest.** A failed agent step costs retries and tool calls, which can erase any per-token saving. So we only rate a model "strong" for agentic work if there is agent-specific evidence (AR-A) or AA ≥ 50.
6. **Benchmarks are not your workload.** Every recommendation on the results page says to test on your own hard cases first, and "basic" models carry that warning in their trade-off text.
