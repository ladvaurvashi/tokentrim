import { describe, expect, it, vi } from "vitest";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport } from "@/lib/engine/report";
import { MemoryCounterStore, type CounterStore } from "@/lib/guard/store";
import { SupabaseCounterStore } from "@/lib/guard/sharedStore";
import { siteUrl } from "@/lib/site";
import { createMailer, renderReportEmail, type Mailer, type OutgoingEmail } from "./email";
import { LEAD_LIMITS, spendBandFor } from "./schema";
import { submitLead, type LeadDeps, type LeadRepo, type SaveArgs } from "./submit";

const workload: WorkloadLine[] = [
  {
    id: "l1",
    label: "Support bot",
    modelId: "gpt-4.1",
    requestsPerMonth: 40_000,
    inputTokens: 3000,
    outputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0.6,
    batchShare: 0,
  },
];

const valid = (over: Record<string, unknown> = {}) => ({
  email: "cto@example.com",
  companyName: "Acme",
  role: "CTO",
  spendBand: "under_1k",
  intent: "save_report",
  workload,
  website: "",
  ...over,
});

function fakeRepo() {
  const saved: SaveArgs[] = [];
  const statuses: string[] = [];
  const repo: LeadRepo = {
    async saveReportWithLead(args) {
      saved.push(args);
      return `lead-${saved.length}`;
    },
    async setEmailStatus(_id, status) {
      statuses.push(status);
    },
  };
  return { repo, saved, statuses };
}

function setup(over: Partial<LeadDeps> = {}) {
  const { repo, saved, statuses } = fakeRepo();
  const sent: OutgoingEmail[] = [];
  const mailer: Mailer = async (email) => {
    sent.push(email);
  };
  let n = 0;
  const deps: LeadDeps = {
    store: new MemoryCounterStore(),
    repo,
    mailer,
    siteUrl: "https://tokentrim.example",
    newPublicId: () => `publicid${String(++n).padStart(8, "0")}`,
    ...over,
  };
  return { deps, saved, statuses, sent };
}

describe("lead capture", () => {
  it("stores the report and lead, sends the email with the report link", async () => {
    const { deps, saved, statuses, sent } = setup();
    const result = await submitLead(valid(), "1.1.1.1", deps);

    expect(result).toEqual({
      ok: true,
      publicId: "publicid00000001",
      reportUrl: "https://tokentrim.example/report/publicid00000001",
      emailSent: true,
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ email: "cto@example.com", companyName: "Acme", role: "CTO", intent: "save_report" });
    expect(statuses).toEqual(["sent"]);
    expect(sent[0].to).toBe("cto@example.com");
    expect(sent[0].html).toContain("https://tokentrim.example/report/publicid00000001");
    expect(sent[0].text).toContain("https://tokentrim.example/report/publicid00000001");
  });

  it("recomputes results on the server and ignores any results the client sends", async () => {
    const { deps, saved } = setup();
    await submitLead(valid({ results: { monthlySavings: 999_999 } }), "1.1.1.1", deps);
    expect(saved[0].results.monthlySavings).toBeCloseTo(buildReport(workload).monthlySavings, 6);
  });

  it("rejects a bad email with a field error, and stores nothing", async () => {
    const { deps, saved } = setup();
    const result = await submitLead(valid({ email: "not-an-email" }), "1.1.1.1", deps);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("invalid");
      expect(result.fieldErrors?.email).toBeDefined();
    }
    expect(saved).toHaveLength(0);
  });

  it("rejects oversized optional fields and unknown spend bands", async () => {
    const { deps } = setup();
    expect((await submitLead(valid({ companyName: "x".repeat(121) }), "1.1.1.1", deps)).ok).toBe(false);
    expect((await submitLead(valid({ spendBand: "a_lot" }), "1.1.1.2", deps)).ok).toBe(false);
    expect((await submitLead(valid({ workload: [] }), "1.1.1.3", deps)).ok).toBe(false);
  });

  it("treats empty optional fields as null", async () => {
    const { deps, saved } = setup();
    await submitLead(valid({ companyName: "  ", role: null, spendBand: null }), "1.1.1.1", deps);
    expect(saved[0]).toMatchObject({ companyName: null, role: null, spendBand: null });
  });

  it("honeypot: reports success to the bot but stores and sends nothing", async () => {
    const { deps, saved, sent } = setup();
    const result = await submitLead(valid({ website: "http://spam.example" }), "1.1.1.1", deps);
    expect(result.ok).toBe(true);
    expect(saved).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it(`limits each IP to ${LEAD_LIMITS.perIpPerHour} submissions an hour`, async () => {
    const { deps } = setup();
    for (let i = 0; i < LEAD_LIMITS.perIpPerHour; i++) {
      const r = await submitLead(valid({ email: `user${i}@example.com` }), "2.2.2.2", deps);
      expect(r.ok).toBe(true);
    }
    const blocked = await submitLead(valid({ email: "another@example.com" }), "2.2.2.2", deps);
    expect(blocked).toMatchObject({ ok: false, reason: "rate_limited" });
    expect((await submitLead(valid({ email: "other@example.com" }), "3.3.3.3", deps)).ok).toBe(true);
  });

  it(`limits each address to ${LEAD_LIMITS.perEmailPerDay} emails a day, whatever the IP or letter case`, async () => {
    const { deps, sent } = setup();
    for (let i = 0; i < LEAD_LIMITS.perEmailPerDay; i++) {
      expect((await submitLead(valid(), `9.9.9.${i}`, deps)).ok).toBe(true);
    }
    const blocked = await submitLead(valid({ email: "CTO@Example.com" }), "8.8.8.8", deps);
    expect(blocked).toMatchObject({ ok: false, reason: "rate_limited" });
    expect(sent).toHaveLength(LEAD_LIMITS.perEmailPerDay);
  });

  it("keeps the lead and says so when the email fails to send", async () => {
    const { deps, saved, statuses } = setup({
      mailer: async () => {
        throw new Error("provider down");
      },
    });
    const log = vi.fn();
    const result = await submitLead(valid(), "1.1.1.1", { ...deps, log });
    expect(result).toMatchObject({ ok: true, emailSent: false });
    expect(saved).toHaveLength(1);
    expect(statuses).toEqual(["failed"]);
    expect(log).toHaveBeenCalledWith("lead_email_failed", expect.anything());
  });

  it("fails closed when the database is missing or the counter store is down", async () => {
    const noDb = setup({ repo: null });
    expect(await submitLead(valid(), "1.1.1.1", noDb.deps)).toMatchObject({ ok: false, reason: "unavailable" });

    const broken: CounterStore = { add: async () => Promise.reject(new Error("db down")) };
    const down = setup({ store: broken });
    expect(await submitLead(valid(), "1.1.1.1", down.deps)).toMatchObject({ ok: false, reason: "unavailable" });
    expect(down.saved).toHaveLength(0);
  });
});

describe("report email", () => {
  it("shows the figures and escapes the link", () => {
    const report = buildReport(workload);
    const email = renderReportEmail(report, 'https://x.example/report/a"b<c', "meterline_call");
    expect(email.subject).toMatch(/report is ready/i);
    expect(email.html).toContain("a&quot;b&lt;c");
    expect(email.html).not.toContain('a"b<c');
    expect(email.text).toContain("Meterline");
  });

  it("is off unless a provider key and sender are configured", () => {
    expect(createMailer({})).toBeNull();
    expect(createMailer({ RESEND_API_KEY: "k" })).toBeNull();
    expect(createMailer({ EMAIL_FROM: "a@b.co", RESEND_API_KEY: "k" })).toBeTypeOf("function");
    expect(createMailer({ EMAIL_PROVIDER: "brevo", EMAIL_FROM: "TokenTrim <a@b.co>", BREVO_API_KEY: "k" })).toBeTypeOf("function");
    expect(createMailer({ EMAIL_PROVIDER: "brevo", EMAIL_FROM: "a@b.co", RESEND_API_KEY: "k" })).toBeNull();
  });
});

describe("shared counter store and site URL", () => {
  it("SupabaseCounterStore calls counter_add and throws on errors (callers fail closed)", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: 3, error: null }).mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const store = new SupabaseCounterStore({ rpc } as never);
    expect(await store.add("k", 1, 60)).toBe(3);
    expect(rpc).toHaveBeenCalledWith("counter_add", { p_key: "k", p_amount: 1, p_ttl_seconds: 60 });
    await expect(store.add("k", 1, 60)).rejects.toThrow(/boom/);
  });

  it("never builds email links from the Host header in production", () => {
    const forged = new Request("https://evil.example/api/leads");
    expect(siteUrl(forged, { NODE_ENV: "production", SITE_URL: "https://tokentrim.app/" })).toBe("https://tokentrim.app");
    expect(siteUrl(forged, { NODE_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "tokentrim.vercel.app" })).toBe("https://tokentrim.vercel.app");
    expect(siteUrl(forged, { NODE_ENV: "production" })).not.toContain("evil");
    expect(siteUrl(forged, { NODE_ENV: "development" })).toBe("https://evil.example");
  });

  it("pre-selects the spend band from the calculated bill", () => {
    expect(spendBandFor(560)).toBe("under_1k");
    expect(spendBandFor(2_120)).toBe("1k_10k");
    expect(spendBandFor(60_000)).toBe("50k_plus");
  });
});
