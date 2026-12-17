import type { Provenance } from "@/lib/workload/draft";

const STYLES: Record<Provenance, { label: string; title: string; className: string }> = {
  inferred: {
    label: "AI guess",
    title: "The AI inferred this from your description. Check it.",
    className: "bg-amber-100 text-amber-900 ring-amber-300",
  },
  default: {
    label: "Typical value",
    title: "Not in your description, so we used a typical value for this task. Check it.",
    className: "bg-sky-100 text-sky-900 ring-sky-300",
  },
  missing: {
    label: "Needed",
    title: "We couldn't work this out. Please fill it in.",
    className: "bg-rose-100 text-rose-900 ring-rose-300",
  },
};

export function ProvenanceBadge({ provenance }: { provenance?: Provenance }) {
  if (!provenance) return null;
  const s = STYLES[provenance];
  return (
    <span
      title={s.title}
      className={`ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${s.className}`}
    >
      {s.label}
    </span>
  );
}
