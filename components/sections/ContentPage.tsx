import type { CardGridSection, CtaSection, Page, SiteSettings } from "@/lib/types";
import { contentPageParts, type Block } from "@/lib/content-page";
import { Picture } from "@/components/ui/Picture";
import { Rich } from "@/components/ui/Rich";
import { CheckCircle } from "@/components/ui/Icons";
import { Title } from "@/components/sections/parts";
import { CardGrid, Cta, Hero } from "@/components/sections/Basic";
import { Faq } from "@/components/sections/Interactive";

/*
 * Designed template for pages TTR OS writes as plain text (TTR-3312), laid out like the service pages:
 * photo hero with breadcrumbs, the home page's trust points, the text as section blocks (the first beside the
 * matching service page's photo), a consultation band, FAQ, and the home page's service cards.
 * Every word, photo and component is the site's own. The page's text is never faded in on scroll, so it is
 * visible to visitors and search engines without waiting for JavaScript or scrolling; the reused sections'
 * fade-in is switched off here too (data-no-reveal, app/globals.css).
 */

const bodyClass = "font-sans text-[15px] leading-[1.8] text-black/80 md:text-[16px]";
const subheadClass = "!mt-[25px] font-serif text-[20px] font-bold leading-[1.3] text-black md:text-[24px]";

function Text({ b, className = "" }: { b: Block; className?: string }) {
  return (
    <div className={className}>
      {b.heading ? <Title text={b.heading} size="intro" align="left" className="!text-left" /> : null}
      <Rich paras={b.body} className={`${b.heading ? "mt-[20px]" : ""} ${bodyClass}`} headingClass={subheadClass} listClass="list-disc pl-[22px]" />
    </div>
  );
}

export function ContentPage({ page, pages, settings, crumbs }: { page: Page; pages: Page[]; settings: SiteSettings; crumbs: { label: string; href?: string }[] }) {
  const p = contentPageParts(page, pages);
  const [first, ...rest] = p.blocks;
  // The page's own call to action when it has one, otherwise the footer's consultation heading and text.
  const ctas: CtaSection[] = p.ctas.length
    ? p.ctas
    : settings.consultationHeading
      ? [{ _type: "cta", heading: settings.consultationHeading, text: settings.consultationText ? [settings.consultationText] : [], button: { label: "Let's Chat", href: "#chat" } }]
      : [];
  const midAt = rest.length >= 2 ? Math.ceil(rest.length / 2) : rest.length;
  const services: CardGridSection | null = p.services.length
    ? { _type: "cardGrid", heading: p.servicesHeading, text: [], items: p.services, columns: 3 }
    : null;

  return (
    <div data-no-reveal>
      <Hero s={p.hero} crumbs={crumbs} />

      {p.trust.length ? (
        <section className="py-[20px] md:py-[30px]">
          <ul className="container-box grid gap-[8px] font-sans text-[14px] leading-[1.5] text-black sm:grid-cols-2 lg:grid-cols-5 lg:gap-[20px] md:text-[15px]">
            {p.trust.map((t, i) => (
              <li key={i} className="flex items-start gap-[10px] rounded-[10px] bg-cream-2 px-[15px] py-[9px] md:py-[12px]">
                <CheckCircle className="mt-[2px] h-[18px] w-[18px] shrink-0 text-copper" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {first ? (
        <section className="py-[30px] md:py-[50px]">
          <div className={`container-box grid grid-cols-1 items-center gap-[25px] ${p.sidePhoto ? "md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-[60px]" : ""}`}>
            <Text b={first} className={p.sidePhoto ? "" : "mx-auto w-full max-w-[920px]"} />
            {p.sidePhoto ? <Picture img={p.sidePhoto} sizes="(min-width: 768px) 40vw, 100vw" className="h-auto w-full rounded-[20px]" /> : null}
          </div>
        </section>
      ) : null}

      {rest.map((b, i) => (
        <div key={i}>
          <section className={`py-[40px] md:py-[60px] ${i % 2 === 0 ? "bg-cream-2" : ""}`}>
            <div className="container-box">
              <Text b={b} className="mx-auto max-w-[920px]" />
            </div>
          </section>
          {i + 1 === midAt && ctas[0] ? <Cta s={ctas[0]} /> : null}
        </div>
      ))}
      {rest.length === 0 && ctas[0] ? <Cta s={ctas[0]} /> : null}
      {ctas.slice(1).map((c, i) => (
        <Cta key={i} s={c} />
      ))}

      {p.faqs.map((f, i) => (
        <Faq key={i} s={f} />
      ))}

      {services ? <CardGrid s={services} /> : null}
    </div>
  );
}
