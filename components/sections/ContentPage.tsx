import Link from "next/link";
import type { Page, SiteSettings } from "@/lib/types";
import { DESIGN_ATTR, anchor, contentPageParts, openingIndex, pick, splitFaq, type Block } from "@/lib/content-page";
import { AUTHOR, CREDENTIALS, SECTION_PHOTOS, TEAM_PHOTO } from "@/lib/data/content-page";
import { Picture } from "@/components/ui/Picture";
import { CheckCircle, Phone } from "@/components/ui/Icons";
import { AnswerCard, AuthorBox, Body, Byline, ContentSchema, CtaButtons, FaqList, GuideMenu, ReviewCards, SectionHeading, ServiceCards } from "@/components/sections/ContentParts";

/*
 * Template for pages TTR OS writes as plain text (TTR-3659, direction A: "Reza's guide").
 * A split banner with the title, Reza's byline and the team in their conference room; the firm's credentials;
 * the text in a calm reading column beside a sticky card with Reza and the guide menu, with the firm's own photos
 * between sections; its Google reviews; the FAQ; related services with photos; the author box; and a closing band
 * with every office phone. The page's words are never changed.
 */

/** A photo before every third section (the 2nd, 5th, 8th...), never before the last. */
const PHOTO_EVERY = 3;

export function Crumbs({ crumbs }: { crumbs: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="font-sans text-[13px] text-white/70">
      {crumbs.map((c, i) => (
        <span key={i}>
          {i ? <span className="px-[6px]">/</span> : null}
          {c.href ? (
            <Link href={c.href} className="hover:text-white">
              {c.label}
            </Link>
          ) : (
            <span className="text-white/90">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function Photo({ path, n }: { path: string; n: number }) {
  const img = pick(SECTION_PHOTOS, path, n + 1)[n];
  return (
    <figure className="rounded-[22px] bg-sand p-[8px] md:p-[10px]">
      <span className="relative block aspect-[16/10] overflow-hidden rounded-[16px]">
        <Picture img={img} fill sizes="(min-width: 1024px) 740px, 100vw" className="object-cover" />
      </span>
    </figure>
  );
}

/** The opening block without the paragraph the answer card already shows. */
function withoutLead(b: Block): string[] {
  const at = b.body.findIndex((p) => !!p.trim());
  return b.body.filter((_, j) => j !== at);
}

function Sections({ blocks, opening, path }: { blocks: Block[]; opening: number; path: string }) {
  return (
    <div className="space-y-[44px] md:space-y-[56px]">
      {blocks.map((b, i) => {
        const body = i === opening ? withoutLead(b) : b.body;
        const photo = b.body.length > 0 && i % PHOTO_EVERY === 1 && i < blocks.length - 1;
        // An opening block whose only text moved into the answer card keeps no empty heading.
        if (!body.length && i === opening) return null;
        return (
          <div key={i} className="space-y-[44px] md:space-y-[56px]">
            {photo ? <Photo path={path} n={Math.floor(i / PHOTO_EVERY)} /> : null}
            <section>
              {b.heading ? <SectionHeading text={b.heading} id={anchor(b.heading)} /> : null}
              <Body paras={body} className={b.heading ? "mt-[18px]" : ""} />
            </section>
          </div>
        );
      })}
    </div>
  );
}

export function ContentPage({ page, pages, settings, crumbs }: { page: Page; pages: Page[]; settings: SiteSettings; crumbs: { label: string; href?: string }[] }) {
  const p = contentPageParts(page, pages);
  const { blocks, faqs, faqHeading } = splitFaq(p.blocks);
  const opening = openingIndex(blocks);
  const lead = opening >= 0 ? blocks[opening].body.find((x) => !!x.trim()) : undefined;
  const tel = `tel:${settings.phone.replace(/[^\d+]/g, "")}`;

  return (
    <div data-no-reveal data-ttr-direction="a" {...DESIGN_ATTR}>
      <ContentSchema page={page} faqs={faqs} image={TEAM_PHOTO.src} />

      {/* Banner: title, Reza's byline and the call to action beside the team photo. */}
      <section className="overflow-hidden rounded-b-[24px] bg-night pb-[44px] pt-[110px] md:pb-[70px] md:pt-[150px]">
        <div className="container-box grid items-center gap-[32px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-[56px]">
          <div>
            <Crumbs crumbs={crumbs} />
            <h1 className="mt-[16px] font-serif text-[30px] font-bold leading-[1.25] text-white md:text-[46px] md:leading-[1.2]">{p.hero.heading}</h1>
            <div className="mt-[22px]">
              <Byline dark />
            </div>
            <div className="mt-[26px]">
              <CtaButtons settings={settings} dark />
            </div>
          </div>
          <figure className="rounded-[24px] bg-white/10 p-[8px] md:p-[10px]">
            <span className="relative block aspect-[606/403] overflow-hidden rounded-[18px]">
              <Picture img={TEAM_PHOTO} fill priority sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
            </span>
          </figure>
        </div>
      </section>

      {/* The firm's credentials, as the site states them. */}
      <section className="py-[20px] md:py-[24px]">
        <ul className="container-box grid gap-[10px] font-sans text-[14px] leading-[1.45] text-black/80 sm:grid-cols-2 lg:grid-cols-4">
          {CREDENTIALS.map((t) => (
            <li key={t} className="flex items-center gap-[10px] rounded-[12px] bg-cream-2 px-[14px] py-[12px]">
              <CheckCircle className="h-[17px] w-[17px] shrink-0 text-copper" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="container-box grid gap-[48px] pb-[60px] pt-[24px] md:pt-[40px] lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-[64px]">
        <article className="min-w-0 max-w-[760px]">
          {lead ? <AnswerCard text={lead} className="mb-[44px]" /> : null}
          <Sections blocks={blocks} opening={opening} path={page.path} />
        </article>

        {/* Desktop: Reza and the guide menu stay beside the text. */}
        <aside className="hidden lg:block">
          <div className="sticky top-[110px] space-y-[20px]">
            <div className="rounded-[20px] bg-cream-2 p-[22px]">
              <div className="flex items-center gap-[12px]">
                <span className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-full ring-2 ring-white">
                  <Picture img={AUTHOR.photo} sizes="64px" className="h-full w-full object-cover object-top" />
                </span>
                <div>
                  <p className="font-serif text-[18px] font-bold text-black">{AUTHOR.name}</p>
                  <p className="font-sans text-[13px] leading-[1.4] text-black/60">{AUTHOR.role}</p>
                </div>
              </div>
              <a href="#chat" data-open-chat className="mt-[18px] flex min-h-[46px] items-center justify-center rounded-full bg-copper font-montserrat text-[14px] font-semibold text-white hover:bg-[#a35d30]">
                {settings.consultationHeading || "Request a consultation"}
              </a>
              <a href={tel} className="mt-[10px] flex min-h-[46px] items-center justify-center gap-[8px] rounded-full border border-copper font-montserrat text-[14px] font-semibold text-copper">
                <Phone className="h-[13px] w-[13px]" /> {settings.phone}
              </a>
            </div>
            <GuideMenu blocks={blocks} className="rounded-[20px] border border-black/[0.08] p-[22px]" />
          </div>
        </aside>
      </div>

      {/* Real Google reviews, word for word. */}
      <section className="bg-cream py-[56px] md:py-[80px]">
        <div className="container-box">
          <SectionHeading text="What our clients say" />
          <p className="mt-[8px] font-sans text-[15px] text-black/60">5-star reviews on Google</p>
          <ReviewCards className="mt-[28px]" />
        </div>
      </section>

      <div className="container-box space-y-[64px] py-[60px] md:py-[80px]">
        {faqs.length ? (
          <section className="max-w-[860px]">
            <SectionHeading text={faqHeading || "Frequently asked questions"} />
            <div className="mt-[24px]">
              <FaqList faqs={faqs} />
            </div>
          </section>
        ) : null}

        {p.services.length ? (
          <section>
            <SectionHeading text={p.servicesHeading || "Our Services"} />
            <div className="mt-[24px]">
              <ServiceCards items={p.services} />
            </div>
          </section>
        ) : null}

        <AuthorBox className="max-w-[860px]" />
      </div>

      {/* Closing band: the consultation and every office phone. */}
      <section className="px-[10px] pb-[50px] md:px-[50px]">
        <div className="mx-auto grid max-w-[1340px] gap-[32px] overflow-hidden rounded-[24px] bg-night px-[22px] py-[40px] md:px-[56px] md:py-[56px] lg:grid-cols-2">
          <div>
            <h2 className="font-serif text-[28px] font-bold leading-[1.25] text-white md:text-[38px]">{settings.consultationHeading || "Request a consultation"}</h2>
            {settings.consultationText ? <p className="mt-[14px] max-w-[520px] font-sans text-[16px] leading-[1.7] text-white/75">{settings.consultationText}</p> : null}
            <div className="mt-[24px]">
              <CtaButtons settings={settings} dark />
            </div>
          </div>
          <ul className="grid gap-[12px] sm:grid-cols-2">
            {settings.offices.filter((o) => o.phone).map((o) => (
              <li key={o.key} className="rounded-[16px] border border-white/15 px-[18px] py-[16px]">
                <p className="font-serif text-[18px] font-bold text-white">{o.label}</p>
                <a href={`tel:${(o.phone ?? "").replace(/[^\d+]/g, "")}`} className="mt-[6px] inline-flex items-center gap-[8px] font-sans text-[15px] text-[#e7b28f] hover:text-white">
                  <Phone className="h-[13px] w-[13px]" /> {o.phone}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
