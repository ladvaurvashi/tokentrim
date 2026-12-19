"use client";

import { useState } from "react";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);

const LINKEDIN = "M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6.1V21h-4v-5.4c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21H9z";
const X = "M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.9L17.7 3zm-1.1 16.2h1.7L7.5 4.7H5.7l10.9 14.5z";
const WHATSAPP = "M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.3c0-.1-.2-.2-.4-.3z";

/** Copy link plus share intents. Intent URLs only carry the public link and our own text. */
export function ShareButtons({ url, text, dark = false }: { url: string; text: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const links = [
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, d: LINKEDIN },
    { name: "X", href: `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`, d: X },
    { name: "WhatsApp", href: `https://wa.me/?text=${enc(`${text} ${url}`)}`, d: WHATSAPP },
  ];
  const btn = dark
    ? "border-white/15 bg-white/5 text-white hover:bg-white/10"
    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is shown on screen to copy by hand */
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition ${btn}`}
      >
        {icon("M8 3h9a2 2 0 012 2v11h-2V5H8zM5 7h9a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2zm0 2v10h9V9z")}
        <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
      </button>
      {links.map((l) => (
        <a
          key={l.name}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share on ${l.name} (opens in a new tab)`}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${btn}`}
        >
          {icon(l.d)}
        </a>
      ))}
    </div>
  );
}
