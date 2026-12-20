# Metrics

## North Star: actionable reports per week

**Definition:** the number of completed reports in a week that find a real opportunity (verdict *medium* or *high*, so at least $50 a month and at least 5% of current spend) **and** that the visitor then acts on, by emailing it to themselves or creating a share link.

**Why this metric.** It counts only when the product found money, the finding was believable enough to keep, and Meterline gained a chance to start a conversation.

**Why not other metrics.** Daily active users would be the wrong North Star. A team checks its LLM bill a few times a year, so low repeat use is normal. Total dollars of savings found would be dominated by one large workload, and would reward the engine for being optimistic.

**How it's measured.** A row is only written to `reports` when someone shares or emails a report, so every row is a kept report. The North Star is the number of `reports` rows created that week whose `results->>'verdict'` is not `low`. This is one SQL query today.

## Input metrics

1. **Completion rate:** reports generated ÷ visitors who started the form or the AI intake. Is entering a workload too hard?
2. **Actionable rate:** reports with a medium or high verdict ÷ all reports. Are the right people arriving?
3. **Keep rate:** reports emailed or shared ÷ actionable reports. Do people trust the numbers?

## What I'd instrument first

Funnel events, sent as custom events (for example with Vercel Analytics):

| Event | Fired when |
|---|---|
| `landing_view` | The landing page loads |
| `form_started` | The first field is edited |
| `intake_submitted` / `intake_succeeded` / `intake_fell_back` | The AI intake is used |
| `report_generated` | The engine produces a result, with its verdict |
| `report_shared` | A share link is created |
| `report_emailed` | A lead is saved |
| `talk_to_meterline` | The sales option is chosen |
| `shared_report_viewed` | Someone opens a `/report/<id>` link |

`shared_report_viewed` measures the growth loop: shared reports bringing visitors who run their own.

## What would make me change direction

These thresholds would apply after about 200 completed reports:
- **Actionable rate below 30%.** Wrong audience. I'd re-target teams spending over $2,000 a month.
- **Completion rate below 40%.** I'd simplify input, or accept a provider usage export.
- **Keep rate below 10% on actionable reports.** A trust problem. I'd show more evidence next to each recommendation before asking for emails.
- **Fewer than 1 in 20 kept reports leading to a Meterline conversation.** I'd revisit the offer, not the calculator.
