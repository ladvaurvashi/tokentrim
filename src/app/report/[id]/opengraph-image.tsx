import { OG_ALT, renderReportImage } from "@/lib/reports/ogImage";
import { fetchPublicReport } from "@/lib/reports/repo";

export const alt = OG_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Generated per report from its savings figure. A missing report gets the generic card. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await fetchPublicReport(id).catch(() => null);
  return renderReportImage(data);
}
