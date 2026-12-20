# Unit economics

TokenTrim is free. Meterline earns money when a team moves its optimised LLM spend onto Meterline's committed-use capacity. Every number below is an assumption, stated so it can be challenged.

## 1. What a customer is worth

| Assumption | Value | Reasoning |
|---|---|---|
| Customer's monthly spend after optimising | $2,000 | The middle of the target range ($1k–$20k list price) after TokenTrim's do-it-yourself savings |
| Annual contract value (ACV) | **$24,000** | $2,000 × 12, billed through Meterline. This is the ARR figure, as in the brief's example. |
| Meterline price | 20% below list | The discount the report already shows |
| Meterline cost | about 32% below list | Assumes volume commitments with providers |
| Gross margin | **15%** | (0.80 − 0.68) ÷ 0.80. Reselling capacity is a thin-margin business. |
| Annual retention | 85% | Switching back means re-contracting with providers, so churn is low |
| Lifetime used | 3 years | Capped for caution, although 85% retention implies about 6.7 years |

**Lifetime value (gross profit) = $24,000 × 15% × 3 = $10,800**

## 2. Customer acquisition cost

Founder and sales time is valued at **$50 an hour**. A booked call costs about 3 hours including preparation and follow-up, so **$150 per call**. The figures below are per 1,000 reports, at the funnel rates in section 3.

| Channel | Hours | Time cost | Reports | Call rate | Calls | Customers (20%) | CAC |
|---|---|---|---|---|---|---|---|
| Personal outreach | 40 | $2,000 | 150 | 8% | 12 | 2.4 | ($2,000 + $1,800) ÷ 2.4 = **$1,583** |
| HN / Reddit / Discord | 20 | $1,000 | 400 | 2% | 8 | 1.6 | ($1,000 + $1,200) ÷ 1.6 = **$1,375** |
| Content (price comparisons) | 30 | $1,500 | 300 | 3% | 9 | 1.8 | ($1,500 + $1,350) ÷ 1.8 = **$1,583** |
| Meterline's own network | 10 | $500 | 150 | 14% | 21 | 4.2 | ($500 + $3,150) ÷ 4.2 = **$869** |
| **Blended** | 100 | $5,000 | 1,000 | 5% | 50 | 10 | ($5,000 + $7,500) ÷ 10 = **$1,250** |

Running the tool adds very little. Hosting and the database are on free tiers, and the LLM is capped at $5 a day (at most about $150 a month), which is under $15 per customer.

- **LTV ÷ CAC = $10,800 ÷ $1,250 ≈ 8.6.**
- **Payback = $1,250 ÷ ($24,000 × 15% ÷ 12 = $300 a month) ≈ 4.2 months.**

## 3. Conversion funnel

**1,000 reports → 50 calls (5%) → 10 paying customers (20% of calls)**

- **5% report → call.** Only about 40% of reports are expected to be actionable (see METRICS.md), so this means about 1 in 8 actionable reports books a call. It's plausible because the report ends with a specific, priced offer.
- **20% call → customer.** The prospect arrives with their own numbers already checked. It's lower than typical inbound close rates because a capacity contract is a procurement decision.

## 4. Reaching $1M ARR in 18 months

**$1,000,000 ÷ $24,000 ≈ 42 active customers.** Allowing for churn (85% a year, about 10% over the period), Meterline needs about **47 closed customers**.

Working backwards at the rates above:
- 47 customers ÷ 20% = **235 calls**
- 235 calls ÷ 5% = **4,700 reports**
- about 4,700 reports ÷ 20% visitor-to-report = **23,500 visitors** in 18 months, roughly 1,300 a month

A ramp that gets there:

| Months | Reports a month | Reports | Customers (×5% ×20%) |
|---|---|---|---|
| 1–3 | 100 | 300 | 3 |
| 4–9 | 250 | 1,500 | 15 |
| 10–18 | 350 | 3,150 | 31.5 |
| **Total** | | **4,950** | **≈ 49** |

About 49 closed customers, minus about 10% churn, leaves about 44 active customers × $24,000 ≈ **$1.06M ARR**.

## 5. What breaks the maths

- **ARR is not profit.** At a 15% margin, $1M ARR is about $150,000 of gross profit a year, so CAC must stay low.
- **If the report → call rate is 2.5% instead of 5%,** Meterline needs about 9,400 reports, double the volume.
- **If the average contract is $12,000,** it needs about 84 active customers.
- **The most sensitive input is report → call conversion,** which is why METRICS.md tracks the keep rate first.
