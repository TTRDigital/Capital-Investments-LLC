# Capital Investment LLC website

Next.js 16 (App Router, static export) + Sanity rebuild of
https://www.capitalinvestmentllc.com/. The build in `out/` is plain HTML/CSS/JS
plus one PHP form handler, hosted on SiteGround.

- Every page keeps its old URL, title and meta description (see **URLs** below).
- All copy and images are the client's own. Images were downloaded from the old
  WordPress media library, metadata stripped, renamed and given alt text.
- The site works with no CMS at all: every page's content lives in `lib/data/`
  and Sanity content is merged over it when present.

## Stack

| Piece | Where |
| --- | --- |
| Pages | `app/(site)/[[...slug]]/page.tsx` (one route renders every CMS page), `app/(site)/team/[slug]/page.tsx` (team profiles) |
| Sections | `components/sections/*`, picked by `_type` in `SectionRenderer.tsx` (33 section types) |
| Built-in content | `lib/data/pages.ts`, `team.ts`, `site.ts` (menu, footer, offices), `images.ts` |
| Content layer | `lib/content.ts` (GROQ fetch, merge over built-in content), `lib/merge.ts`, `lib/sanity/fetch.ts` |
| CMS | Sanity Studio at `/cms` (`sanity.config.ts`, `sanity/schemaTypes/*`), project `850gl5j0`, dataset `production` |
| Styling | Tailwind v4. Design system in `app/globals.css`: Lora headings + Inter text, ink `#101b2d`, copper `#a65a2a`, sand `#f7f4ef`; `.sec` section rhythm, `.btn`, `.card`, type scale. Shared section parts in `components/sections/parts.tsx` |
| Images | `scripts/optimize-images.mjs` writes WebP sizes to `public/_img/` at build time; `lib/image-loader.ts` picks them |
| Hosting rules | `public/.htaccess` (canonical host, trailing slashes, old-URL 301s, security headers + CSP, caching, compression) |
| Forms | `components/forms/*` → `app/api/lead/route.ts` → TTR OS CRM (`lib/lead-deliver.ts`) |
| Deploy | `.github/workflows/deploy-siteground.yml` (build, write `api/lead-config.php`, FTPS upload) |
| CMS loader | `scripts/seed.ts` + `.github/workflows/seed-sanity.yml` ("Load content into Sanity") |

## Development

```bash
npm ci
npm run dev          # http://localhost:3000, Studio at http://localhost:3000/cms
npm run lint
npm run typecheck
npm run build        # static export to out/
```

Copy `.env.example` to `.env.local` if you need to override anything. If your
shell already sets `NEXT_PUBLIC_SANITY_PROJECT_ID` for another project, clear it
for this repo (`env -u NEXT_PUBLIC_SANITY_PROJECT_ID -u NEXT_PUBLIC_SANITY_DATASET npm run dev`),
or the site will read the wrong Sanity project.

To test the export the way SiteGround serves it, point an Apache + PHP vhost at
`out/` with `AllowOverride All`.

## Content conventions

Text fields are arrays of paragraphs. Inside a paragraph:

- `## Heading` starts a sub-heading, `- ` a bullet, `1. ` a numbered item
- `**bold**`, `_italic_`, `*accent*` (copper text in headings), `[label](/path/)` links
- `\n` is a line break

## Editing in /cms

Open `/cms` on the live site (or localhost) and sign in with your Sanity account.

- **Pages** are grouped by Company, Services, Locations, Forms and Legal. Each page
  is a list of sections; reorder, edit or hide sections there. The **SEO** tab
  holds the title, description and noindex flag.
- **Team members** hold the profile pages at `/team/<slug>/`.
- **Site settings** holds the menu, footer, offices, phone numbers and social links.

Any field left empty in Sanity falls back to the built-in content, so a page is
never blank. Publishing in Sanity triggers a rebuild once the publish webhook is
set up (below).

## Loading the pages into Sanity through TTR OS (TTR-3851)

`npm run load:pages` builds one document per page (33 `page`) and team profile (19 `teamMember`) from the
content the site renders today (`lib/load-docs.ts`) and writes `content-export/pages-load.json`. With
`-- --send=dry` or `-- --send=apply` it posts them to TTR OS (`/api/v1/seo/sanity-docs`), which holds Capital's
Sanity connection and only creates ids that don't exist yet, so nothing edited in /cms or by the page fixer is
replaced. Needs `TTR_PORTAL_KEY` in the environment, sent only to the portal.

- Each page keeps its own sections. Images stay the site's own files (`altImage` with `src`, no upload); an
  image uploaded in /cms wins (`lib/cms.ts`).
- `seo.schema` holds the page's own JSON-LD as built today; pages use it when it is valid JSON, else build their
  own (`lib/page-schema.ts`). The TTR OS page fixer writes `seo.title`, `seo.description` and `seo.schema`.
- Checks: `npm test` (the documents read back by the site's code give exactly today's pages),
  `npm run check:load-schema` (every field and list item is in the Studio schema),
  `npm run check:live-text` (every text in the documents is on its live page, word for word; `-- --base=` for
  a preview).

Once a page is in Sanity, Sanity wins: a copy change for a loaded page is made in /cms (or by TTR OS), not in
`lib/data`.

## Loading content into Sanity (older script)

`npm run seed` (locally, with `SANITY_WRITE_TOKEN` set) or the **Load content into
Sanity** workflow (GitHub > Actions, run by hand) uploads every built-in page, team
member, site setting and image.

| Mode | What it does |
| --- | --- |
| `add-missing` | Creates documents that don't exist yet. Never touches edits made in /cms. |
| `overwrite` | Replaces every document with the built-in content. **Discards edits made in /cms.** |
| `dry-run` | Converts everything and reports, writes nothing. |

The workflow uses the repository secret `SANITY_WRITE_TOKEN` (a Sanity Editor token).

## Hosting and secrets

The deploy workflow runs on every push to `main` (and this build branch), on
`repository_dispatch` type `sanity-publish`, and by hand.

| Name | Type | Purpose |
| --- | --- | --- |
| `SG_FTP_SERVER`, `SG_FTP_USERNAME`, `SG_FTP_PASSWORD` | secrets | SiteGround FTPS (Site Tools > Site > FTP Accounts; use an account whose folder is the site's `public_html`). Without them the workflow builds but skips the upload. |
| `CAREERS_EMAIL` | variable (optional) | Where résumés are emailed, default `reza@capitalinvestmentllc.com` |
| `GA_ID`, `GTM_ID`, `AHREFS_KEY` | variables (optional) | Default to the old site's IDs |
| `SANITY_WRITE_TOKEN` | secret | Only for the "Load content into Sanity" workflow |

**Sanity publish webhook:** in sanity.io/manage > project > API > Webhooks, add a
webhook on create/update/delete for the `production` dataset that POSTs to
`https://api.github.com/repos/TTRDigital/Capital-Investments-LLC/dispatches` with
body `{"event_type":"sanity-publish"}` and headers `Accept: application/vnd.github+json`
and `Authorization: Bearer <fine-grained GitHub token with Contents: read & write>`.

## Forms

Contact (Contact Us page, "Let's Chat" popup), consultation and careers forms post to
`/api/lead/`, which checks the same rules as the form, runs the spam guard (`lib/spam-guard.ts`)
and sends the lead to TTR OS's CRM (`lib/lead-deliver.ts`: `POST /api/site/form` with the
site key, page, referrer, landing URL with UTM/gclid, every field as `f_<name>`, the
visitor's user agent, Origin = the site's domain). TTR OS alerts the team. There is no
GoHighLevel and no webhook; `lib/lead-deliver.test.ts` fails if a webhook address appears
anywhere in the repository. A lead named "TTR TEST ..." is sent with `f_test=1`, so TTR OS
tags it test and sends no alert. A careers resume cannot be attached: the lead says to ask
for it by email. If TTR OS can't be reached the form says to call, and the lead's contact
details are logged so they can be entered by hand. A send that the spam guard stops (too fast,
or the hidden field filled in) isn't delivered and shows the same message, never a thank-you.
When reCAPTCHA is on but an ad blocker or an office network stops it in the visitor's browser, the lead is
delivered as "Possible spam" without the visitor's yes to calls and texts, at most 3 per 10 minutes per address
(counted by each server instance for itself).
A press on Send before the page's scripts are ready is kept and sent once they are, and nothing typed
before that is lost (`lib/early-send.ts`).

## URLs

All 35 pages and 23 team profiles keep their old paths. Old URLs that changed:

| Old | New |
| --- | --- |
| `/home/` | `/` (301) |
| `/team/`, `/team/page/N/` | `/our-team/` (301) |
| `/?page_id=N`, `/?p=N` | the matching page or profile (301) |
| `/wp-content/uploads/...` (every size, `-scaled`) | the same image under `/images/` (301), unused uploads 410 |
| `/wp-sitemap*.xml`, `/sitemap_index.xml` etc. | `/sitemap.xml` (301) |
| `/wp-admin/`, `/wp-login.php`, `/xmlrpc.php`, `/feed/`, `/wp-json/` … | 410 |
| `capitalinvestmentllc.com` | `https://www.capitalinvestmentllc.com` (301) |
| missing trailing slash | added (301) |

The old site's own legacy redirects (`/investments-in-*`, `/about`, `/contact`,
`/properties`, `/author/ttrdigital/`) are kept.

## Changes from the old site

Fixed:

- Typos in body copy; "Our Our Key" → "Our Key"; Maryland page "Miami's" → "Maryland's"
- Home moved from `/home/` to `/` (301 kept); team listing at `/our-team/` (`/team/` 301s)
- Pages with no meta description got one written from their own copy; the
  Development page's description (copied from another page) was replaced
- Team profiles: the person's name is the H1 (was the job title)
- Wrong alt text corrected (e.g. photos labelled "Reza Farazmand" that weren't him)
- Broken contact links: Ramzah's email pointed to another person's address; Justin's
  phone numbers weren't `tel:` links; Reza's profile URLs weren't links
- `#` placeholder city links now go to the real location page, or are plain text
- Footer links point straight at pages instead of redirecting
- Copyright year updates automatically
- Assets loaded from the staging host or other companies' sites are self-hosted. The
  home banner video was streamed from an unrelated site as a 10.6 MB HEVC file that
  Chrome on Windows/Linux and Firefox can't play; it now plays from the client's own
  copy, re-encoded to WebM + MP4 (2.7 MB desktop, 1.3 MB phone) and started after the
  page has loaded, over the same banner photo and dark gradient
- The Adobe link and the third-party chat iframe forms were removed; forms post to
  our own endpoint with a consent checkbox
- Privacy and Terms pages get a dark band behind the white header so the menu is readable
- Office addresses use consistent punctuation

Flagged and kept as written (please confirm with the client):

- Home hero copy mentions "wealth management" and "50 years"
- Reza's profile says "Houston, Texas"
- Date ranges "2014 - 2024" / "10 years" in profiles
