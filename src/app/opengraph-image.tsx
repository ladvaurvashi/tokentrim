import { renderReportImage } from "@/lib/reports/ogImage";

export const alt = "TokenTrim: find out what your LLM bill should be";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The landing page's share card. */
export default function Image() {
  return renderReportImage(null);
}
