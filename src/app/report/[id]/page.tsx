import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicReportView, ReportSkeleton } from "@/components/report/PublicReportView";
import { SiteFooter } from "@/components/site/Sections";
import { SiteHeader } from "@/components/site/SiteHeader";
import { shareCopy } from "@/lib/reports/public";
import { fetchPublicReport } from "@/lib/reports/repo";
import { siteUrl } from "@/lib/site";

/**
 * Server-rendered, so social platforms get real OG tags without running JS.
 * Shared reports are public by link but kept out of search results.
 */
export async function generateMetadata({ params }: PageProps<"/report/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = await fetchPublicReport(id);
  if (!data) return { title: "Report not found · TokenTrim", robots: { index: false, follow: false } };

  const copy = shareCopy(data.report);
  return {
    title: copy.title,
    description: copy.description,
    alternates: { canonical: `/report/${id}` },
    robots: { index: false, follow: true },
    openGraph: {
      type: "article",
      siteName: "TokenTrim",
      title: copy.title,
      description: copy.description,
      url: `/report/${id}`,
    },
    twitter: { card: "summary_large_image", title: copy.title, description: copy.description },
  };
}

async function ReportContent({ params }: { params: PageProps<"/report/[id]">["params"] }) {
  const { id } = await params;
  const data = await fetchPublicReport(id);
  if (!data) notFound();
  return <PublicReportView data={data} url={`${siteUrl()}/report/${data.publicId}`} />;
}

export default function ReportPage({ params }: PageProps<"/report/[id]">) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 bg-slate-50">
        <Suspense fallback={<ReportSkeleton />}>
          <ReportContent params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
