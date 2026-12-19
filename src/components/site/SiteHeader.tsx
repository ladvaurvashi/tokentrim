import { Logo } from "./Logo";
import Link from "next/link";

const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#levers", label: "Savings levers" },
  { href: "/#coverage", label: "Coverage" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-8 px-4 sm:px-6">
        <Link href="/" aria-label="TokenTrim home" className="rounded-md">
          <Logo dark />
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href="/#calculator"
          className="ml-auto rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-ink shadow-sm transition hover:bg-emerald-400"
        >
          Estimate savings
        </Link>
      </div>
    </header>
  );
}
