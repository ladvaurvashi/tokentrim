import { ImageResponse } from "next/og";
import { usd } from "@/lib/format";
import { shareCopy, type PublicReport } from "./public";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = "TokenTrim LLM cost report: monthly savings found";

const INK = "#0b1220";
const EMERALD = "#34d399";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: `radial-gradient(circle at 50% -20%, #065f46 0%, ${INK} 55%)`,
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      {children}
    </div>
  );
}

function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 12, background: "white" }}>
        <div style={{ width: 36, height: 7, borderRadius: 4, background: INK }} />
        <div style={{ width: 25, height: 7, borderRadius: 4, background: INK }} />
        <div style={{ width: 14, height: 7, borderRadius: 4, background: "#10b981" }} />
      </div>
      <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>TokenTrim</div>
      <div style={{ display: "flex", fontSize: 24, color: "#94a3b8", marginLeft: 8 }}>· LLM cost optimiser</div>
    </div>
  );
}

/** One report's share image. Falls back to a generic card for missing reports. */
export function renderReportImage(data: PublicReport | null): ImageResponse {
  if (!data) {
    return new ImageResponse(
      (
        <Frame>
          <Brand />
          <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.1, maxWidth: 950 }}>
            Find out what your LLM bill should be.
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#cbd5e1" }}>Free · No sign-up · 25 models from 6 providers</div>
        </Frame>
      ),
      OG_SIZE,
    );
  }

  const { report } = data;
  const copy = shareCopy(report);
  return new ImageResponse(
    (
      <Frame>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, color: EMERALD, fontWeight: 700 }}>
            {copy.efficient ? "LLM COST REPORT · ALREADY EFFICIENT" : "LLM COST REPORT · SAVINGS FOUND"}
          </div>
          <div style={{ display: "flex", fontSize: copy.efficient ? 88 : 120, fontWeight: 800, marginTop: 12, lineHeight: 1 }}>
            {copy.efficient ? "Spending well" : `${usd(report.monthlySavings)}/month`}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#cbd5e1", marginTop: 20 }}>
            {copy.efficient
              ? `${usd(report.currentMonthly)}/month, with no cheaper setup at the same quality bar.`
              : `${usd(report.currentMonthly)} → ${usd(report.optimisedMonthly)} a month with smarter model choice.`}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 22, color: "#94a3b8" }}>{copy.efficient ? "Monthly spend" : "Annual savings"}</div>
            <div style={{ display: "flex", fontSize: 52, fontWeight: 700 }}>
              {copy.efficient ? usd(report.currentMonthly) : usd(report.annualSavings)}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "#94a3b8" }}>
            {`${data.workload.length} ${data.workload.length === 1 ? "workload" : "workloads"} · prices checked ${data.pricesChecked}`}
          </div>
        </div>
      </Frame>
    ),
    OG_SIZE,
  );
}
