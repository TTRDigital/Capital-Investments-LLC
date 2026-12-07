import type { Img } from "@/lib/types";

/*
 * What the TTR OS content page template (components/sections/ContentPage.tsx, TTR-3659) shows besides the page's
 * own text. Only the firm's own photos (no stock pictures), its own credentials as the site already states them,
 * and its real Google reviews, word for word.
 */

const img = (src: string, alt: string, width: number, height: number): Img => ({ src, alt, width, height });

/** The site's own photos (never the ones with the old site's arrow button printed on them) of the team, its events and its offices, used between sections. */
export const SECTION_PHOTOS: Img[] = [
  img("/images/events/desk-review.webp", "Capital Investment LLC advisors reviewing a transaction at a desk", 661, 636),
  img("/images/events/lounge-meeting.webp", "Advisors meeting with clients in a lounge", 603, 433),
  img("/images/offices/washington-dc-wide.webp", "Capital Investment LLC logo wall and seating area at the Washington, D.C. office", 590, 508),
  img("/images/events/two-advisors.webp", "Two Capital Investment LLC advisors talking at an event", 661, 731),
  img("/images/offices/miami-fl.webp", "Reception area with the illuminated Capital Investment LLC sign at the Miami office", 731, 635),
  img("/images/events/conversation-2.webp", "Professionals in conversation at an industry event", 603, 369),
  img("/images/events/networking-group-2.webp", "Guests talking at a Capital Investment LLC networking event", 661, 731),
];

export const TEAM_PHOTO = img("/images/team/conference-room-wide.webp", "Capital Investment LLC team in a conference room", 606, 403);
export const DESK_PHOTO = img("/images/events/desk-review-2.webp", "Capital Investment LLC advisors reviewing a transaction at a desk", 545, 427);
export const EVENT_PHOTO = img("/images/events/team-posing.webp", "Capital Investment LLC team members posing at an event", 661, 636);

/** The author of every TTR OS page (brain rule: Reza is the main author). His page and photo are the site's own. */
export const AUTHOR = {
  slug: "reza-sabaii-esq",
  name: "Reza Sabaii, Esq.",
  role: "CEO, Principal Broker and Attorney",
  href: "/team/reza-sabaii-esq/",
  photo: img("/images/team/reza-sabaii.webp", "Reza Sabaii, Principal Broker at Capital Investment LLC", 702, 702),
  /** From his team page (lib/data/team.ts), shortened. */
  bio: "Reza Sabaii founded Capital Investment LLC in 2014 and serves as its Principal Broker. He holds a Juris Doctor from the George Washington University Law School, and his work covers acquisitions, dispositions, leasing and financing of commercial property.",
};

/** Credentials as the site and Reza's team page state them. */
export const CREDENTIALS = [
  "Attorney-owned, founded in 2014",
  "Local expertise in DC, Maryland, Virginia and Florida",
  "Offices in Washington DC, Tysons, Bethesda and Miami",
  "In-house legal review",
];

/** Real Google reviews of Capital Investment LLC, word for word (synced by TTR OS, Dec 2026). All three are 5 stars. */
export const REVIEWS = [
  {
    name: "Jeffrey Batista",
    text: "Reza evaluation my options for a commercial lease, I was super impressed with the expertise of the market he exhibited. Highly recommended for any business looking for space in south Florida.",
  },
  {
    name: "Shahin Rafael Vahdat",
    text: "I was looking for a commercial space in Coral Gables, and Reza helped me find the office space for a great price. Great team.",
  },
  { name: "Linus", text: "Great service!" },
];

/** A real photo for each service card, from the photos the site already shows on or near that service. */
export const SERVICE_PHOTOS: Record<string, Img> = {
  "/services/landlord-and-tenant-representation/": img("/images/events/advisors-talking.webp", "Capital Investment LLC advisors talking at an event", 603, 429),
  "/services/valuation-consultation/": img("/images/events/desk-review-2.webp", "Capital Investment LLC advisors reviewing a transaction at a desk", 545, 427),
  "/services/investment-sales-and-acquisition-services/": img("/images/events/partners-talking.webp", "Capital Investment LLC partners in conversation", 693, 450),
  "/services/property-management/": img("/images/offices/bethesda-md.webp", "Capital Investment LLC office building in Bethesda, MD", 1462, 1271),
  "/services/development-services-and-project-management/": img("/images/offices/tysons-va.webp", "Courthouse Center sign listing Capital Investment LLC at the Tysons, VA office", 1462, 1241),
};
