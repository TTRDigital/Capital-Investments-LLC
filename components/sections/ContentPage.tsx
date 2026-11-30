import Link from "next/link";
import type { CtaSection, Page, SiteSettings } from "@/lib/types";
import { contentPageParts, type Block } from "@/lib/content-page";
import { Rich } from "@/components/ui/Rich";
import { ArrowUpRight, CheckCircle, MinusSquare, PlusSquare } from "@/components/ui/Icons";
import { Title } from "@/components/sections/parts";
import { Cta, Hero } from "@/components/sections/Basic";

/*
 * Template for pages TTR OS writes as plain text (TTR-3312). Content first and calm (Kia, Nov 30): the site's own
 * photo hero, the home page's trust points as a strip, then one readable centred column: the opening answer in a
 * subtle card, sections split by quiet dividers, the FAQ as an accordion, the home page's services as simple
 * text cards, and one contact band near the end. No photos in the body unless the page's own text has them.
 * Every word and component is the site's own. Nothing fades in on scroll (data-no-reveal, app/globals.css), so
 * all of it is visible to visitors and search engines at once.
 */

const COLUMN = "mx-auto w-full max-w-[700px] px-[16px]";
const bodyClass = "space-y-[18px] font-sans text-[16px] leading-[1.75] text-black/80 md:text-[17px]";
const subheadClass = "!mt-[32px] font-serif text-[20px] font-bold leading-[1.35] text-black md:text-[22px]";
const listClass = "list-disc space-y-[8px] pl-[22px] marker:text-copper";

function Heading({ text }: { text: string }) {
  return <Title text={text} size="intro" align="left" className="!text-left md:!text-[30px]" />;
}

/** A text block. The opening block shows its first plain paragraph as a subtle card. */
function TextBlock({ b, opening }: { b: Block; opening: boolean }) {
  const lead = opening ? b.body.findIndex((p) => p.trim() && !/^(## |- |\d+\.\s)/.test(p.trim())) : -1;
  const before = lead > 0 ? b.body.slice(0, lead) : [];
  const after = lead >= 0 ? b.body.slice(lead + 1) : b.body;
  return (
    <div>
      {b.heading ? <Heading text={b.heading} /> : null}
      <Rich paras={before} className={`${b.heading ? "mt-[20px]" : ""} ${bodyClass}`} headingClass={subheadClass} listClass={listClass} />
      {lead >= 0 ? (
        <Rich
          paras={[b.body[lead]]}
          className={`${b.heading || before.length ? "mt-[20px]" : ""} rounded-[14px] border border-[#f3e6dc] bg-cream-2 px-[20px] py-[18px] font-sans text-[17px] leading-[1.7] text-black md:px-[28px] md:py-[24px] md:text-[18px]`}
        />
      ) : null}
      <Rich paras={after} className={`${b.heading || lead >= 0 ? "mt-[20px]" : ""} ${bodyClass}`} headingClass={subheadClass} listClass={listClass} />
    </div>
  );
}

const Divider = () => <hr className="my-[40px] border-0 border-t border-black/10 md:my-[48px]" />;

export function ContentPage({ page, pages, settings, crumbs }: { page: Page; pages: Page[]; settings: SiteSettings; crumbs: { label: string; href?: string }[] }) {
  const p = contentPageParts(page, pages);
  // One contact band: the page's own call to action when it has one, otherwise the footer's consultation heading and text.
  const cta: CtaSection | null =
    p.ctas[0] ??
    (settings.consultationHeading ? { _type: "cta", heading: settings.consultationHeading, text: settings.consultationText ? [settings.consultationText] : [], button: { label: "Let's Chat", href: "#chat" } } : null);
  const faqs = p.faqs.flatMap((f) => f.items);
  const faqHeading = p.faqs[0]?.heading;
  // The opening answer: the first block with a plain paragraph.
  const opening = p.blocks.findIndex((b) => b.body.some((x) => x.trim() && !/^(## |- |\d+\.\s)/.test(x.trim())));

  return (
    <div data-no-reveal>
      <Hero s={p.hero} crumbs={crumbs} />

      {p.trust.length ? (
        <section className="border-b border-black/10 py-[18px]">
          <ul className="container-box flex flex-col gap-y-[8px] font-sans md:flex-row md:flex-wrap md:justify-center md:gap-x-[28px] md:gap-y-[10px] text-[14px] leading-[1.45] text-black/80">
            {p.trust.map((t, i) => (
              <li key={i} className="flex items-start gap-[8px]">
                <CheckCircle className="mt-[2px] h-[16px] w-[16px] shrink-0 text-copper" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <article className={`${COLUMN} py-[40px] md:py-[64px]`}>
        {p.blocks.map((b, i) => (
          <div key={i}>
            {/* No divider under a block that is only a heading: it introduces the next one. */}
            {i > 0 && p.blocks[i - 1].body.length ? <Divider /> : i > 0 ? <div className="h-[24px]" /> : null}
            <TextBlock b={b} opening={i === opening} />
          </div>
        ))}

        {faqs.length ? (
          <>
            <Divider />
            {faqHeading ? <Heading text={faqHeading} /> : null}
            <div className="mt-[20px] divide-y divide-black/10 border-y border-black/10">
              {faqs.map((f, i) => (
                <details key={i} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-[16px] py-[18px] font-sans text-[16px] font-semibold leading-[1.45] text-black md:text-[17px]">
                    <span>{f.question}</span>
                    <PlusSquare className="acc-plus h-[16px] w-[16px] shrink-0 text-[#d5b49e]" />
                    <MinusSquare className="acc-minus h-[16px] w-[16px] shrink-0 text-copper" />
                  </summary>
                  <Rich paras={f.answer} className={`pb-[20px] ${bodyClass}`} listClass={listClass} />
                </details>
              ))}
            </div>
          </>
        ) : null}

        {p.services.length ? (
          <>
            <Divider />
            {p.servicesHeading ? <Heading text={p.servicesHeading} /> : null}
            <ul className="mt-[20px] grid gap-[12px] sm:grid-cols-2">
              {p.services.map((s, i) => (
                <li key={i}>
                  {s.href ? (
                    <Link href={s.href} className="flex h-full items-start justify-between gap-[12px] rounded-[12px] border border-black/10 px-[18px] py-[16px] font-sans text-[15px] font-semibold leading-[1.4] text-black transition-colors hover:border-copper hover:text-copper">
                      <span>{s.title}</span>
                      <ArrowUpRight className="mt-[3px] h-[14px] w-[14px] shrink-0 text-copper" />
                    </Link>
                  ) : (
                    <span className="block h-full rounded-[12px] border border-black/10 px-[18px] py-[16px] font-sans text-[15px] font-semibold leading-[1.4] text-black">{s.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </article>

      {cta ? <Cta s={cta} /> : null}
    </div>
  );
}
