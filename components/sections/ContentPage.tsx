import Link from "next/link";
import type { Page, SiteSettings } from "@/lib/types";
import { DESIGN_ATTR, anchor, contentPageParts, openingIndex, pick, splitFaq, type Block } from "@/lib/content-page";
import { CREDENTIALS, DESK_PHOTO, REVIEWS, SECTION_PHOTOS, TEAM_PHOTO } from "@/lib/data/content-page";
import type { Img } from "@/lib/types";
import { Picture } from "@/components/ui/Picture";
import { CheckCircle, Phone, Pin } from "@/components/ui/Icons";
import { Cta } from "@/components/sections/Basic";
import { AnswerCard, AuthorBox, Body, Byline, ContentSchema, CtaButtons, FaqList, SectionHeading, ServiceCards } from "@/components/sections/ContentParts";

/*
 * Template for pages TTR OS writes as plain text (TTR-3659, direction B: "Markets and offices").
 * Built like the site's own service pages: a dark banner (the site header is white on every page) with the title, Reza's byline and a collage of the
 * firm's own photos; the short answer beside the firm's credentials; the text in rows beside framed photos, as the
 * service pages set text beside event photos; the home page's Track Record numbers; a featured Google review;
 * the four offices with their phones; the FAQ; related services; the author; and the site's own consultation box.
 * The page's words are never changed.
 */

/** Up to this many sections get a photo beside them (every other section with enough text). */
const MAX_PHOTOS = 4;
const MIN_CHARS_FOR_PHOTO = 450;

function Crumbs({ crumbs }: { crumbs: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="font-sans text-[13px] text-white/65">
      {crumbs.map((c, i) => (
        <span key={i}>
          {i ? <span className="px-[6px]">/</span> : null}
          {c.href ? (
            <Link href={c.href} className="hover:text-white">
              {c.label}
            </Link>
          ) : (
            <span className="text-white/85">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function Framed({ img, className = "", sizes, priority = false, aspect = "aspect-[4/3]" }: { img?: Img; className?: string; sizes: string; priority?: boolean; aspect?: string }) {
  return (
    <figure className={`rounded-[22px] bg-sand p-[8px] md:p-[10px] ${className}`}>
      <span className={`relative block ${aspect} h-full overflow-hidden rounded-[16px]`}>
        <Picture img={img} fill priority={priority} sizes={sizes} className="object-cover" />
      </span>
    </figure>
  );
}

/** Which sections get a photo: every other one with enough text, never the last, at most MAX_PHOTOS. */
function photoSlots(blocks: Block[]): Set<number> {
  const out = new Set<number>();
  let last = -2;
  blocks.forEach((b, i) => {
    const chars = b.body.join(" ").length;
    if (out.size < MAX_PHOTOS && i - last >= 2 && i < blocks.length - 1 && chars >= MIN_CHARS_FOR_PHOTO) {
      out.add(i);
      last = i;
    }
  });
  return out;
}

function withoutLead(b: Block): string[] {
  const at = b.body.findIndex((p) => !!p.trim());
  return b.body.filter((_, j) => j !== at);
}

function Sections({ blocks, opening, path }: { blocks: Block[]; opening: number; path: string }) {
  const slots = photoSlots(blocks);
  // The banner already shows the Washington office photo (SECTION_PHOTOS[2]); the rows use the others.
  const photos = pick(SECTION_PHOTOS.filter((_, k) => k !== 2), path, MAX_PHOTOS);
  let n = 0;
  return (
    <div className="space-y-[56px] md:space-y-[80px]">
      {blocks.map((b, i) => {
        const body = i === opening ? withoutLead(b) : b.body;
        if (!body.length && i === opening) return null;
        const text = (
          <>
            {b.heading ? <SectionHeading text={b.heading} id={anchor(b.heading)} /> : null}
            <Body paras={body} className={b.heading ? "mt-[18px]" : ""} />
          </>
        );
        if (!slots.has(i)) {
          return (
            <section key={i} className="max-w-[820px]">
              {text}
            </section>
          );
        }
        const right = n % 2 === 0;
        const img = photos[n++ % photos.length];
        return (
          <section key={i} className="grid items-start gap-[28px] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-[56px]">
            <div className={right ? "" : "lg:order-2"}>{text}</div>
            <Framed img={img} sizes="(min-width: 1024px) 520px, 100vw" className={`lg:sticky lg:top-[120px] ${right ? "" : "lg:order-1"}`} />
          </section>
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
  const featured = REVIEWS[0];
  const offices = settings.offices.filter((o) => o.phone);

  return (
    <div data-no-reveal data-ttr-direction="b" {...DESIGN_ATTR}>
      <ContentSchema page={page} faqs={faqs} image={TEAM_PHOTO.src} />

      {/* Banner: title, byline and buttons beside a collage of the firm's own photos. */}
      <section className="rounded-b-[24px] bg-night pb-[40px] pt-[110px] md:pb-[70px] md:pt-[150px]">
        <div className="container-box grid items-center gap-[36px] lg:grid-cols-2 lg:gap-[60px]">
          <div>
            <Crumbs crumbs={crumbs} />
            <h1 className="mt-[16px] font-serif text-[30px] font-bold leading-[1.25] text-white md:text-[48px] md:leading-[1.18]">{p.hero.heading}</h1>
            <div className="mt-[22px]">
              <Byline dark />
            </div>
            <div className="mt-[26px]">
              <CtaButtons settings={settings} dark />
            </div>
          </div>
          <div className="grid grid-cols-[1.35fr_1fr] grid-rows-2 gap-[10px] md:gap-[14px]">
            <Framed img={TEAM_PHOTO} priority sizes="(min-width: 1024px) 360px, 58vw" aspect="" className="row-span-2 !bg-white/10 !p-[6px] md:!p-[8px]" />
            <Framed img={DESK_PHOTO} sizes="(min-width: 1024px) 260px, 40vw" aspect="aspect-[4/3]" className="!bg-white/10 !p-[6px] md:!p-[8px]" />
            <Framed img={SECTION_PHOTOS[2]} sizes="(min-width: 1024px) 260px, 40vw" aspect="aspect-[4/3]" className="!bg-white/10 !p-[6px] md:!p-[8px]" />
          </div>
        </div>
      </section>

      {/* The short answer beside the firm's credentials. */}
      <div className="container-box grid gap-[20px] pt-[40px] md:pt-[60px] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-[28px]">
        {lead ? <AnswerCard text={lead} /> : <div />}
        <ul className="space-y-[12px] rounded-[18px] bg-night p-[22px] font-sans text-[15px] leading-[1.45] text-white/90 md:p-[26px]">
          {CREDENTIALS.map((t) => (
            <li key={t} className="flex items-start gap-[10px]">
              <CheckCircle className="mt-[2px] h-[17px] w-[17px] shrink-0 text-[#e7b28f]" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="container-box py-[56px] md:py-[80px]">
        <Sections blocks={blocks} opening={opening} path={page.path} />
      </div>

      {/* The home page's Track Record numbers, on a light band. */}
      {p.stats ? (
        <section className="bg-cream py-[48px] md:py-[64px]">
          <div className="container-box">
            <SectionHeading text={p.stats.heading} className="text-center" />
            <ul className="mt-[28px] grid gap-[16px] md:grid-cols-3">
              {p.stats.items.map((it) => (
                <li key={it.label} className="rounded-[18px] bg-white px-[20px] py-[26px] text-center shadow-[0_6px_30px_0_rgb(0_0_0/0.05)]">
                  <p className="font-sans text-[14px] uppercase tracking-[0.1em] text-black/55">{it.label}</p>
                  <p className="mt-[6px] font-serif text-[44px] font-bold leading-[1.1] text-copper md:text-[52px]">
                    {it.value}
                    {it.suffix ? <span className="ml-[8px] text-[0.6em]">{it.suffix}</span> : null}
                  </p>
                  {it.caption ? <p className="mt-[4px] font-sans text-[15px] text-black/60">{it.caption}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* A featured Google review, word for word, with the others beside it. */}
      <section className="container-box py-[56px] md:py-[80px]">
        <div className="grid gap-[16px] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <figure className="rounded-[24px] bg-night p-[26px] text-white md:p-[44px]">
            <span className="block font-serif text-[80px] leading-[0.6] text-copper" aria-hidden="true">
              “
            </span>
            <blockquote className="mt-[10px] font-serif text-[21px] leading-[1.55] md:text-[26px]">{featured.text}</blockquote>
            <figcaption className="mt-[22px] font-sans text-[15px] text-white/70">
              <span className="font-semibold text-white">{featured.name}</span> · 5-star Google review
            </figcaption>
          </figure>
          <ul className="grid gap-[16px]">
            {REVIEWS.slice(1).map((r) => (
              <li key={r.name} className="rounded-[20px] bg-cream-2 p-[22px] md:p-[26px]">
                <p className="text-[#f5a623]" aria-label="5 out of 5 stars">
                  ★★★★★
                </p>
                <p className="mt-[8px] font-serif text-[17px] leading-[1.55] text-black">“{r.text}”</p>
                <p className="mt-[12px] font-sans text-[14px] text-black/60">
                  <span className="font-semibold text-black">{r.name}</span> · Google review
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* The offices, with their real phone numbers. */}
      {offices.length ? (
        <section className="container-box pb-[56px] md:pb-[80px]">
          <SectionHeading text="Our offices" />
          <ul className="mt-[24px] grid gap-[16px] sm:grid-cols-2 lg:grid-cols-4">
            {offices.map((o) => (
              <li key={o.key} className="overflow-hidden rounded-[18px] bg-white shadow-[0_6px_30px_0_rgb(0_0_0/0.07)]">
                <span className="relative block aspect-[4/3] bg-sand">
                  <Picture img={o.image} fill sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                </span>
                <div className="p-[18px]">
                  <p className="font-serif text-[19px] font-bold text-black">{o.name}</p>
                  <p className="mt-[6px] flex items-start gap-[8px] font-sans text-[14px] leading-[1.5] text-black/65">
                    <Pin className="mt-[3px] h-[13px] w-[13px] shrink-0 text-copper" /> {o.address}
                  </p>
                  <a href={`tel:${(o.phone ?? "").replace(/[^\d+]/g, "")}`} className="mt-[8px] inline-flex items-center gap-[8px] font-sans text-[15px] font-semibold text-copper hover:underline">
                    <Phone className="h-[13px] w-[13px]" /> {o.phone}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="container-box space-y-[64px] pb-[40px]">
        {faqs.length ? (
          <section className="grid gap-[24px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-[56px]">
            <div>
              <SectionHeading text={faqHeading || "Frequently asked questions"} />
              <div className="mt-[22px] hidden lg:block">
                <Byline />
              </div>
            </div>
            <FaqList faqs={faqs} tone="white" />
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

        <AuthorBox />
      </div>

      {settings.consultationHeading ? (
        <Cta s={{ _type: "cta", heading: settings.consultationHeading, text: settings.consultationText ? [settings.consultationText] : [], button: { label: "Let's Chat", href: "#chat" } }} />
      ) : null}
    </div>
  );
}
