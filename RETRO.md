# Retro

## What went well

- I am happy with how much of the core product came together. The most important decision was building the cost engine early and writing 20 tests for it. Since the entire product depends on the accuracy of its recommendations, I wanted to make sure the calculations were reliable before focusing too much on the UI.
- I managed to connect the complete user journey: workload input, plain-English intake, cost optimization, results, lead capture, and shareable reports. I didn't want TokenTrim to feel like a collection of separate features. I wanted it to feel like one usable product.
- I also think the shareable report was an important addition. Keeping contact information private while making the optimization results publicly accessible made the product more useful as a sharing and lead-generation tool.
- Having customer conversations helped me think beyond implementation. It reminded me that saving money is not the only thing users care about. Trust, output quality, and the effort required to switch models matter too.

## What went badly

- Day 1 was probably too ambitious. I tried to build almost everything at once, from the model catalog and cost engine to AI intake, results, and lead capture. Although a lot was completed, it left less time for testing individual features and thinking through edge cases.
- The AI provider experience was frustrating. Claude's API was not a practical free option for my development budget, so I switched to Gemini. However, Gemini 3.8 Flash sometimes took 60–140 seconds to respond, which made the intake experience unnecessarily slow. I switched to Flash-Lite, but later encountered 503 high-demand errors. This taught me that depending on one external AI service without a reliable fallback is risky.
- Windows Smart App Control created unexpected development problems. It blocked some testing tools and the Next.js compiler, which forced me to move to webpack. That change introduced additional issues with Tailwind and the Gemini SDK.
- Deployment also exposed problems that I had not noticed locally. I initially used the wrong Supabase key, and GitHub CI failed even when the project worked on my machine. These issues took time away from product improvements.

## What I would do differently

- I would deploy a basic version on Day 1 instead of waiting until Day 3. Having a live environment earlier would have helped me identify configuration, build, and integration problems sooner.
- I would speak to potential users before implementing the complete optimization flow. Building first and validating later can lead to assumptions about what users actually need.
- I would also separate the work into smaller milestones and avoid attempting too many integrations on the first day. A working, tested core product is more valuable than several partially working features.

## Biggest thing I learned

The biggest lesson was that building a product is very different from making a project work on my laptop. Real engineering includes unreliable external services, environment differences, deployment issues, security, and decisions about what not to build.

I also learned that an optimization recommendation is only valuable if users trust it. A model that is cheaper but produces unreliable results may cost a business more in the long run.

## If I had one more week

I would focus on improving the recommendation quality and making the product more useful for real teams.

First, I would build a stronger quality-versus-cost explanation for every recommended model, supported by benchmark references and provider documentation. Second, I would add a team-level workload view so founders can understand spending across different employees and tasks. Third, I would improve the AI intake fallback and response time so users can still complete their analysis when the external provider is unavailable.

I would also conduct more customer conversations and use the findings to validate whether the recommendations match actual purchasing and model-selection decisions.

## How I used AI tools

I used AI coding tools to help explore implementation approaches, understand unfamiliar errors, generate initial code suggestions, and speed up repetitive development tasks. They were particularly useful when debugging environment and integration issues.

However, I did not treat generated code as automatically correct. I reviewed the implementation, tested the cost calculations, checked edge cases, and made changes when the suggested approach did not fit the product requirements. The Gemini provider issues and the CI failures were good reminders that code that looks correct in an AI-generated suggestion still needs to be verified in the actual environment.
