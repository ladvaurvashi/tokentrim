import { Calculator } from "@/components/Calculator";
import { Hero } from "@/components/site/Hero";
import { ClosingCta, Coverage, Faq, HowItWorks, Levers, SiteFooter } from "@/components/site/Sections";
import { SiteHeader } from "@/components/site/SiteHeader";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <section id="calculator" aria-labelledby="calculator-heading" className="bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-emerald-700">Savings calculator</p>
              <h2 id="calculator-heading" className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                See your numbers.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Start with a sentence or go straight to the form. Nothing leaves your browser until you
                ask the AI for help.
              </p>
            </div>
            <div className="mt-10">
              <Calculator />
            </div>
          </div>
        </section>
        <HowItWorks />
        <Levers />
        <Coverage />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
