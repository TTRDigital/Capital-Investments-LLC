import { defineArrayMember, defineField, defineType } from "sanity";
import { sectionTypes } from "./objects";

const seoField = defineField({ name: "seo", title: "SEO", type: "seo" });
const orderField = defineField({ name: "order", title: "Order", type: "number" });

/* ---------- Settings ---------- */

export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site settings",
  type: "document",
  groups: [
    { name: "company", title: "Company", default: true },
    { name: "offices", title: "Offices" },
    { name: "menu", title: "Menu & footer" },
    { name: "forms", title: "Forms" },
  ],
  fields: [
    defineField({ name: "name", title: "Company name", type: "string", group: "company" }),
    defineField({ name: "legalName", title: "Legal name", type: "string", group: "company" }),
    defineField({ name: "tagline", type: "string", group: "company" }),
    defineField({ name: "phone", title: "Main phone", type: "string", group: "company" }),
    defineField({ name: "email", title: "Main email", type: "string", group: "company" }),
    defineField({ name: "logo", title: "Header logo (light)", type: "altImage", group: "company" }),
    defineField({ name: "footerLogo", title: "Footer logo (dark)", type: "altImage", group: "company" }),
    defineField({
      name: "social",
      title: "Social profiles",
      type: "array",
      group: "company",
      of: [
        defineArrayMember({
          type: "object",
          name: "socialLink",
          fields: [
            defineField({ name: "network", type: "string", options: { list: ["linkedin", "facebook", "instagram"] } }),
            defineField({ name: "href", title: "Profile URL", type: "url" }),
          ],
          preview: { select: { title: "network", subtitle: "href" } },
        }),
      ],
    }),
    defineField({ name: "offices", type: "array", group: "offices", of: [defineArrayMember({ type: "office" })] }),
    defineField({ name: "contactOffices", title: "Offices in the footer and “Let’s Chat” popup (keys)", type: "array", group: "offices", of: [defineArrayMember({ type: "string" })] }),
    defineField({ name: "menu", title: "Main menu", type: "array", group: "menu", of: [defineArrayMember({ type: "menuItem" })] }),
    defineField({ name: "footerQuickLinks", title: "Footer: Quick Links", type: "array", group: "menu", of: [defineArrayMember({ type: "link" })] }),
    defineField({ name: "footerServiceLinks", title: "Footer: Services", type: "array", group: "menu", of: [defineArrayMember({ type: "link" })] }),
    defineField({ name: "credit", title: "Footer credit", type: "link", group: "menu" }),
    defineField({ name: "consultationHeading", title: "Footer form: heading (be contacted)", type: "string", group: "forms" }),
    defineField({ name: "consultationText", title: "Footer form: short text", type: "text", rows: 3, group: "forms" }),
    defineField({ name: "consentText", title: "Consent checkbox text (all forms)", type: "text", rows: 6, group: "forms" }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});

/* ---------- Pages ---------- */

export const page = defineType({
  name: "page",
  title: "Page",
  type: "document",
  groups: [
    { name: "content", title: "Content", default: true },
    { name: "seo", title: "SEO" },
  ],
  fields: [
    defineField({ name: "title", title: "Page name", type: "string", group: "content", description: "Used in /cms, breadcrumbs and the HTML sitemap.", validation: (r) => r.required() }),
    defineField({
      name: "path",
      title: "URL",
      type: "string",
      group: "content",
      description: "With slashes, e.g. /services/property-management/ (/ for the home page). Changing it changes the page address: add a 301 redirect in public/.htaccess for the old one.",
      validation: (r) => r.required().regex(/^\/([a-z0-9-]+\/)*$/, { name: "path" }),
    }),
    defineField({ name: "group", type: "string", group: "content", options: { list: ["company", "services", "locations", "legal", "forms"] }, initialValue: "company" }),
    { ...orderField, group: "content" },
    defineField({ name: "sections", type: "array", group: "content", of: sectionTypes.map((t) => defineArrayMember({ type: t })) }),
    { ...seoField, group: "seo" },
  ],
  orderings: [{ title: "Site order", name: "order", by: [{ field: "order", direction: "asc" }] }],
  preview: { select: { title: "title", subtitle: "path" } },
});

/* ---------- Team ---------- */

export const teamMember = defineType({
  name: "teamMember",
  title: "Team member",
  type: "document",
  fields: [
    defineField({ name: "name", type: "string", validation: (r) => r.required() }),
    defineField({ name: "slug", title: "URL slug", type: "slug", options: { source: "name" }, validation: (r) => r.required(), description: "The page is /team/<slug>/. Keep the old slug unless you add a redirect." }),
    defineField({ name: "role", title: "Job title", type: "string" }),
    orderField,
    defineField({ name: "photo", type: "altImage" }),
    defineField({
      name: "bio",
      type: "array",
      of: [defineArrayMember({ type: "text", rows: 4 })],
      description: "One box per paragraph. **bold**, [link text](mailto:name@capitalinvestmentllc.com), “## ” for a sub-heading.",
    }),
    defineField({ name: "wpId", title: "Old WordPress ID", type: "number", readOnly: true, hidden: true }),
    seoField,
  ],
  orderings: [{ title: "Order", name: "order", by: [{ field: "order", direction: "asc" }] }],
  preview: { select: { title: "name", subtitle: "role", media: "photo" } },
});

/* ---------- Blog ---------- */

export const post = defineType({
  name: "post",
  title: "Blog post",
  type: "document",
  fields: [
    defineField({ name: "title", type: "string", validation: (r) => r.required() }),
    defineField({ name: "slug", title: "URL slug", type: "slug", options: { source: "title" }, validation: (r) => r.required(), description: "The post is /blog/<slug>/." }),
    defineField({ name: "date", title: "Publish date", type: "date", validation: (r) => r.required() }),
    defineField({ name: "author", type: "reference", to: [{ type: "teamMember" }], description: "Optional: links the post to a team member's profile." }),
    defineField({ name: "excerpt", title: "Short summary", type: "text", rows: 3, description: "Shown on the blog page and used as the search description if SEO is empty." }),
    defineField({ name: "image", title: "Cover photo", type: "altImage" }),
    defineField({
      name: "body",
      title: "Text",
      type: "array",
      of: [defineArrayMember({ type: "text", rows: 5 })],
      description: "One box per paragraph. **bold**, [link text](/services/), “## ” for a sub-heading, “- ” for a bullet.",
    }),
    seoField,
  ],
  orderings: [{ title: "Newest first", name: "dateDesc", by: [{ field: "date", direction: "desc" }] }],
  preview: { select: { title: "title", subtitle: "date", media: "image" } },
});

/**
 * Photo and word swaps for one page (TTR-6226; lib/photo-swaps.ts): the photos the client replaced and the body words they changed from Edit my website,
 * on a page whose content is built into the code. Only those change; the page's headings, layout and SEO never come from here. Written by the editing
 * bar (TTR OS) as a draft that Kia approves. The first draft of each page is seeded with the photos it shows today (seededAt).
 */
export const photoSwaps = defineType({
  name: "photoSwaps",
  title: "Photo swaps",
  type: "document",
  fields: [
    defineField({ name: "path", title: "Page address", type: "string", readOnly: true, validation: (r) => r.required() }),
    defineField({
      name: "swaps", title: "Photos", type: "array",
      of: [defineArrayMember({ type: "object", name: "photoSwap", fields: [
        defineField({ name: "from", title: "Built-in photo", type: "string", readOnly: true }),
        defineField({ name: "image", title: "Photo shown instead", type: "altImage" }),
      ], preview: { select: { title: "from", media: "image" } } })],
    }),
    defineField({
      // body words the client changed (lib/photo-swaps.ts): never a heading, title, question, answer, button, link or SEO field
      name: "textSwaps", title: "Words", type: "array",
      of: [defineArrayMember({ type: "object", name: "textSwap", fields: [
        defineField({ name: "from", title: "Built-in words", type: "text", readOnly: true }),
        defineField({ name: "text", title: "Words shown instead", type: "text", validation: (r) => r.max(4000) }),
      ], preview: { select: { title: "text", subtitle: "from" } } })],
    }),
    defineField({ name: "seededAt", title: "Seeded", type: "datetime", readOnly: true, hidden: true }),
  ],
  preview: { select: { title: "path" }, prepare: ({ title }) => ({ title: `Photo and word swaps: ${title}` }) },
});

export const documentTypes = [siteSettings, page, teamMember, post, photoSwaps];
export const singletonTypes = new Set(["siteSettings"]);
