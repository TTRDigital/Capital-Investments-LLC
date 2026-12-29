import Link from "next/link";
import type { Item, Page, SiteSettings } from "@/lib/types";
import { anchor, toRuns, type Block, type Faq } from "@/lib/content-page";
import { AUTHOR, REVIEWS, SERVICE_PHOTOS } from "@/lib/data/content-page";
import { Inline, Rich } from "@/components/ui/Rich";
import { Picture } from "@/components/ui/Picture";
import { ArrowUpRight, CheckCircle, MinusSquare, Phone, PlusSquare } from "@/components/ui/Icons";
import { JsonLd } from "@/components/ui/JsonLd";
import { pressTitle } from "@/lib/plain";
import { siteUrl } from "@/lib/site";

/*
 * Pieces shared by the TTR OS content page template (ContentPage.tsx, TTR-3659). Every word on the page is the
 * page's own text or the site's own (credentials, author bio, service names, office phones), plus the firm's real
 * Google reviews word for word. Photos are the firm's own (team, events, offices).
 */

export const bodyText = "font-sans text-[16px] leading-[1.75] text-black/80 md:text-[17px]";
const subhead = "!mt-[28px] font-serif text-[20px] font-bold leading-[1.35] text-black md:text-[22px]";

/** One block's paragraphs: plain text, numbered steps, and short lists as copper-ticked rows. */
export function Body({ paras, className = "" }: { paras: string[]; className?: string }) {
  const runs = toRuns(paras);
  if (!runs.length) return null;
  return (
    <div className={`space-y-[16px] ${bodyText} ${className}`}>
      {runs.map((r, i) =>
        r.list ? (
          <ul key={i} className="divide-y divide-black/[0.07] rounded-[16px] border border-black/[0.07] bg-white">
            {r.paras.map((p, j) => (
              <li key={j} className="flex items-start gap-[12px] px-[16px] py-[12px] text-black md:px-[20px]">
                <CheckCircle className="mt-[5px] h-[17px] w-[17px] shrink-0 text-copper" />
                <span>
                  <Inline text={p.trim()} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Rich key={i} paras={r.paras} className="space-y-[16px]" headingClass={subhead} listClass="list-decimal space-y-[10px] pl-[22px] marker:font-semibold marker:text-copper" />
        ),
      )}
    </div>
  );
}

/** Section heading in the site's style: Lora, the last word in copper ("Our *Services*"). */
export function SectionHeading({ text, id, className = "" }: { text: string; id?: string; className?: string }) {
  const m = text.trim().match(/^(.*\s)?(\S+)$/);
  return (
    <h2 id={id} className={`scroll-mt-[120px] font-serif text-[24px] font-bold leading-[1.3] text-black md:text-[32px] ${className}`}>
      {m ? (
        <>
          <Inline text={m[1] ?? ""} />
          <span className="text-copper">
            <Inline text={m[2]} accentClass="" />
          </span>
        </>
      ) : (
        <Inline text={text} />
      )}
    </h2>
  );
}

/** The opening answer, as the card the reader sees first. */
export function AnswerCard({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`rounded-[18px] border-l-[5px] border-copper bg-white px-[20px] py-[20px] shadow-[0_10px_40px_0_rgb(0_0_0/0.08)] md:px-[30px] md:py-[26px] ${className}`}>
      <p className="font-montserrat text-[12px] font-semibold uppercase tracking-[0.14em] text-copper">In short</p>
      <Rich paras={[text]} className="mt-[10px] font-sans text-[17px] leading-[1.7] text-black md:text-[19px]" />
    </div>
  );
}

/** "By Reza Sabaii, Esq." with his photo, linked to his page. */
export function Byline({ dark = false, updated }: { dark?: boolean; updated?: string }) {
  return (
    <Link href={AUTHOR.href} className="group inline-flex items-center gap-[12px]">
      <span className={`relative h-[48px] w-[48px] shrink-0 overflow-hidden rounded-full ring-2 ${dark ? "ring-white/70" : "ring-copper/60"}`}>
        <Picture img={AUTHOR.photo} sizes="48px" className="h-full w-full object-cover object-top" />
      </span>
      <span className={`font-sans text-[14px] leading-[1.4] ${dark ? "text-white/85" : "text-black/70"}`}>
        By <span className={`font-semibold underline-offset-2 group-hover:underline ${dark ? "text-white" : "text-black"}`}>{AUTHOR.name}</span>
        <br />
        {AUTHOR.role}
        {updated ? ` · Updated ${updated}` : ""}
      </span>
    </Link>
  );
}

/** FAQ accordion, first answer open. */
export function FaqList({ faqs, tone = "cream" }: { faqs: Faq[]; tone?: "cream" | "white" }) {
  return (
    <div className="space-y-[12px]">
      {faqs.map((f, i) => (
        <details key={i} open={i === 0 ? true : undefined} className={`group rounded-[14px] ${tone === "cream" ? "bg-cream-2" : "bg-white shadow-[0_4px_24px_0_rgb(0_0_0/0.05)]"}`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-[16px] px-[18px] py-[16px] font-sans text-[16px] font-semibold leading-[1.45] text-[#1f2124] md:px-[26px] md:py-[20px] md:text-[17px]">
            <span><Inline text={pressTitle(f.question).label} accentClass="italic" /></span>
            <PlusSquare className="acc-plus h-[16px] w-[16px] shrink-0 text-[#d5b49e]" />
            <MinusSquare className="acc-minus h-[16px] w-[16px] shrink-0 text-copper" />
          </summary>
          <Body paras={f.answer} className="px-[18px] pb-[20px] md:px-[26px]" />
        </details>
      ))}
    </div>
  );
}

const Stars = () => (
  <span className="flex gap-[2px] text-[#f5a623]" aria-label="5 out of 5 stars">
    {Array.from({ length: 5 }, (_, i) => (
      <svg key={i} viewBox="0 0 20 20" className="h-[16px] w-[16px] fill-current" aria-hidden="true">
        <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.9z" />
      </svg>
    ))}
  </span>
);

/** The firm's Google reviews, word for word. */
export function ReviewCards({ count = 2, className = "" }: { count?: number; className?: string }) {
  return (
    <ul className={`grid gap-[16px] md:grid-cols-2 ${className}`}>
      {REVIEWS.slice(0, count).map((r) => (
        <li key={r.name} className="flex h-full flex-col rounded-[18px] bg-white p-[22px] shadow-[0_6px_30px_0_rgb(0_0_0/0.06)] md:p-[28px]">
          <Stars />
          <p className="mt-[14px] flex-1 font-serif text-[17px] leading-[1.6] text-black md:text-[18px]">“{r.text}”</p>
          <p className="mt-[16px] font-sans text-[14px] text-black/60">
            <span className="font-semibold text-black">{r.name}</span> · Google review
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Related services as photo cards, the matching service first. */
export function ServiceCards({ items, count = 3 }: { items: Item[]; count?: number }) {
  return (
    <ul className="grid gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
      {items.slice(0, count).map((s) => (
        <li key={s.title}>
          <Link href={s.href || "/services/"} className="group flex h-full flex-col overflow-hidden rounded-[18px] bg-white shadow-[0_6px_30px_0_rgb(0_0_0/0.07)]">
            <span className="relative block aspect-[16/10] overflow-hidden bg-sand">
              <Picture img={SERVICE_PHOTOS[s.href ?? ""]} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
            </span>
            <span className="flex flex-1 items-start justify-between gap-[12px] p-[18px] font-sans text-[17px] font-semibold leading-[1.4] text-black group-hover:text-copper">
              {s.title}
              <ArrowUpRight className="mt-[4px] h-[16px] w-[16px] shrink-0 text-copper" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** About the author, at the end of the page. */
export function AuthorBox({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-[20px] rounded-[20px] bg-cream-2 p-[22px] sm:flex-row sm:items-center md:p-[32px] ${className}`}>
      <span className="relative h-[110px] w-[110px] shrink-0 overflow-hidden rounded-full ring-4 ring-white">
        <Picture img={AUTHOR.photo} sizes="110px" className="h-full w-full object-cover object-top" />
      </span>
      <div>
        <p className="font-montserrat text-[12px] font-semibold uppercase tracking-[0.14em] text-copper">About the author</p>
        <p className="mt-[6px] font-serif text-[22px] font-bold text-black">{AUTHOR.name}</p>
        <p className="font-sans text-[14px] text-black/60">{AUTHOR.role}, Capital Investment LLC</p>
        <p className={`mt-[10px] ${bodyText} md:text-[16px]`}>{AUTHOR.bio}</p>
        <Link href={AUTHOR.href} className="mt-[12px] inline-flex items-center gap-[6px] font-montserrat text-[14px] font-semibold text-copper hover:underline">
          More about Reza <ArrowUpRight className="h-[14px] w-[14px]" />
        </Link>
      </div>
    </div>
  );
}

/** "Request a consultation" (opens the site's own contact popup) and the main phone. */
export function CtaButtons({ settings, dark = false }: { settings: SiteSettings; dark?: boolean }) {
  const tel = `tel:${settings.phone.replace(/[^\d+]/g, "")}`;
  return (
    <div className="flex flex-wrap items-center gap-[12px]">
      <a href="#chat" data-open-chat className="inline-flex min-h-[48px] items-center rounded-full bg-copper px-[26px] font-montserrat text-[15px] font-semibold text-white transition-colors hover:bg-[#a35d30]">
        {settings.consultationHeading || "Request a consultation"}
      </a>
      <a href={tel} className={`inline-flex min-h-[48px] items-center gap-[8px] rounded-full border px-[22px] font-montserrat text-[15px] font-semibold transition-colors ${dark ? "border-white/60 text-white hover:bg-white/10" : "border-copper text-copper hover:bg-copper/5"}`}>
        <Phone className="h-[14px] w-[14px]" /> {settings.phone}
      </a>
    </div>
  );
}

/** "In this guide": the section headings as links. */
export function GuideMenu({ blocks, className = "" }: { blocks: Block[]; className?: string }) {
  const items = blocks.filter((b) => b.heading && b.body.length);
  if (items.length < 3) return null;
  return (
    <nav aria-label="In this guide" className={className}>
      <p className="font-montserrat text-[12px] font-semibold uppercase tracking-[0.14em] text-copper">In this guide</p>
      <ol className="mt-[12px] space-y-[8px] font-sans text-[14px] leading-[1.45]">
        {items.map((b) => (
          <li key={b.heading}>
            <a href={`#${anchor(b.heading)}`} className="text-black/70 hover:text-copper">
              {b.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Article data with Reza as the author, and the FAQ the page shows (TTR-3659). */
export function ContentSchema({ page, faqs, image }: { page: Page; faqs: Faq[]; image?: string }) {
  const url = `${siteUrl}${page.path}`;
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: page.title,
    description: page.seo.description,
    mainEntityOfPage: url,
    ...(image ? { image: `${siteUrl}${image}` } : {}),
    author: { "@type": "Person", name: "Reza Sabaii", jobTitle: "Principal Broker", url: `${siteUrl}${AUTHOR.href}` },
    publisher: { "@type": "Organization", name: "Capital Investment LLC", url: siteUrl },
  };
  const faq = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer.join(" ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") } })),
      }
    : null;
  return (
    <>
      <JsonLd data={article} />
      {faq ? <JsonLd data={faq} /> : null}
    </>
  );
}
