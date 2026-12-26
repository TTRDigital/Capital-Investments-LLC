const LINK = /\[([^\]]+)\]\(([^)\s]*)\)/;

/** Text without the content markup (bold, accent, italic, links, line breaks), for schema and attributes. */
export const plain = (s: string): string => s.replace(/\*\*|\*|_(?=\S)|(?<=\S)_|\[([^\]]+)\]\([^)]*\)/g, (m, label) => (label ? plain(label) : "")).replace(/\n/g, " ");

/**
 * A title that is itself pressed to open an answer or a page, where a link would take the press away: a title typed as
 * "[Property Management](/services/property-management/)" gives its words and, apart from them, the link's address.
 */
export function pressTitle(title = ""): { label: string; href?: string } {
  const link = title.match(LINK);
  return link ? { label: plain(title), href: link[2] || undefined } : { label: title };
}
