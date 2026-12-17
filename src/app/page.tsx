import { Calculator } from "@/components/Calculator";
import { PRICES_CHECKED_ON } from "@/lib/domain/catalog";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
      <header className="mb-10 max-w-2xl">
        <p className="font-mono text-sm font-semibold text-emerald-700">TokenTrim</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Find out what your LLM bill should be.
        </h1>
        <p className="mt-4 text-base text-slate-600 sm:text-lg">
          Describe your workload and see which cheaper models, caching, batch and routing would
          cut your bill. No sign-up. Prices from official pages, checked {PRICES_CHECKED_ON}.
        </p>
      </header>
      <Calculator />
    </main>
  );
}
