import { Link } from "react-router-dom";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ArrowUpRight, Plus } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { Eyebrow } from "@/components/site/SiteBlocks";
import type { FAQItem } from "@/data/registrationData";

/**
 * Clean two-column FAQ: a pinned intro on the left, a divided accordion on the right.
 * One answer opens at a time; height animates via Radix's measured content height.
 */
export function RegistrationFaq({ items }: { items: FAQItem[] }) {
  if (items.length === 0) return null;
  return (
    <section id="faq" className="scroll-mt-20 border-t py-20 lg:py-28" aria-labelledby="faq-title">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <div className="lg:col-span-4">
          <Reveal className="lg:sticky lg:top-28">
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className="mt-4 text-balance font-display text-3xl font-bold leading-[1.15] text-foreground md:text-4xl lg:text-[2.75rem]">
              Pertanyaan yang sering diajukan
            </h2>
            <p className="mt-4 text-pretty leading-relaxed text-foreground/70">
              Ringkasan jawaban untuk hal yang paling sering ditanyakan wali calon santri.
            </p>
            <p className="mt-6 text-sm text-foreground/70">
              Belum terjawab?{" "}
              <Link
                to="/#contact"
                className="inline-flex items-center gap-0.5 rounded font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Hubungi panitia PSB <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </p>
          </Reveal>
        </div>

        <div className="lg:col-span-8">
          <AccordionPrimitive.Root type="single" collapsible defaultValue={items[0]?.id}>
            <RevealGroup className="border-t">
              {items.map((faq, i) => (
                <RevealItem key={faq.id}>
                  <AccordionPrimitive.Item value={faq.id} className="group border-b">
                    <AccordionPrimitive.Header>
                      <AccordionPrimitive.Trigger className="flex w-full items-start gap-4 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:gap-6 sm:py-6">
                        <span className="w-7 shrink-0 pt-0.5 font-display text-sm font-bold tabular-nums text-accent sm:w-8 sm:text-base" aria-hidden="true">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="flex-1 font-display text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary group-data-[state=open]:text-primary sm:text-xl">
                          {faq.question}
                        </span>
                        <span
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-foreground/60 transition-[transform,background-color,color,border-color] duration-300 group-hover:border-primary/40 group-data-[state=open]:rotate-45 group-data-[state=open]:border-primary group-data-[state=open]:bg-primary group-data-[state=open]:text-primary-foreground"
                          aria-hidden="true"
                        >
                          <Plus className="h-4 w-4" />
                        </span>
                      </AccordionPrimitive.Trigger>
                    </AccordionPrimitive.Header>
                    <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                      <p className="max-w-2xl pb-6 pl-11 pr-12 text-[15px] leading-relaxed text-foreground/70 sm:pl-14">{faq.answer}</p>
                    </AccordionPrimitive.Content>
                  </AccordionPrimitive.Item>
                </RevealItem>
              ))}
            </RevealGroup>
          </AccordionPrimitive.Root>
        </div>
      </div>
    </section>
  );
}
