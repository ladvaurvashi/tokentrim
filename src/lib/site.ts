/**
 * The public base URL used in emails and share links.
 *
 * In production it comes only from configuration (SITE_URL, else the Vercel
 * production domain), never from the request's Host header: otherwise anyone
 * could make our emails link to their own site by forging that header.
 */
export function siteUrl(request?: Request, env: Record<string, string | undefined> = process.env): string {
  const configured = env.SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (env.NODE_ENV !== "production" && request) return new URL(request.url).origin;
  return "http://localhost:3000";
}

/** First address in X-Forwarded-For (set by Vercel's edge), else "unknown". */
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
