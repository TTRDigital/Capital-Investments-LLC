/** Text without the content markup (bold, accent, italic, links, line breaks), for schema and attributes. */
export const plain = (s: string) => s.replace(/\*\*|\*|_(?=\S)|(?<=\S)_|\[([^\]]+)\]\([^)]*\)/g, (m, label) => label ?? "").replace(/\n/g, " ");
